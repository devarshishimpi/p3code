#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const ALLOWED_DIRECTIVE_PATTERNS = [
  /^\/\/\s*@ts-(check|nocheck|ignore|expect-error)/i,
  /^\/\/\s*(eslint|oxlint)-(disable|enable)/i,
  /^\/\*\s*(eslint|oxlint)-(disable|enable)[\s\S]*?\*\//i,
  /^\/\*\s*global\s+[\s\S]*?\*\//i,
  /^\/\*\s*(istanbul|c8)\s+ignore[\s\S]*?\*\//i,
  /^\/\*!\s*[\s\S]*?\*\//,
  /^\/\*[\s\S]*?(copyright|license|spdx-license-identifier)[\s\S]*?\*\//i,
];

const CONSTRAINT_PATTERNS = [
  /do not remove/i,
  /do not change/i,
  /do not modify/i,
  /talk to .* before changing/i,
  /\bIMPORTANT\b/,
  /\bMUST KEEP\b/,
  /\bMUST KILL\b/,
];

const CODE_EXTENSIONS = new Set([
  ".js",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".jsx",
  ".astro",
]);

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  ".astro",
  "build",
  ".agents",
  ".claude",
]);

function extractComments(source) {
  const comments = [];
  let i = 0;
  const len = source.length;
  let line = 1;
  let col = 1;

  let state = "default";
  let templateDepth = 0;
  let lastNonWhitespace = "";

  while (i < len) {
    const ch = source[i];
    const nextCh = i + 1 < len ? source[i + 1] : "";

    if (ch === "\n") {
      line++;
      col = 1;
    } else {
      col++;
    }

    if (state === "default") {
      if (ch === "'" ) {
        state = "single_quote";
        i++;
        continue;
      }
      if (ch === '"') {
        state = "double_quote";
        i++;
        continue;
      }
      if (ch === "`") {
        state = "template";
        templateDepth = 1;
        i++;
        continue;
      }
      if (ch === "/" && nextCh === "/") {
        const startLine = line;
        const startCol = col - 1;
        const startIndex = i;
        i += 2;
        while (i < len && source[i] !== "\n") {
          i++;
        }
        const raw = source.slice(startIndex, i);
        comments.push({
          raw,
          text: raw.slice(2).trim(),
          type: "line",
          line: startLine,
          col: startCol,
        });
        continue;
      }
      if (ch === "/" && nextCh === "*") {
        const startLine = line;
        const startCol = col - 1;
        const startIndex = i;
        i += 2;
        while (i < len && !(source[i] === "*" && i + 1 < len && source[i + 1] === "/")) {
          if (source[i] === "\n") {
            line++;
            col = 0;
          }
          i++;
        }
        if (i < len) {
          i += 2;
        }
        const raw = source.slice(startIndex, i);
        comments.push({
          raw,
          text: raw.slice(2, raw.length - 2).trim(),
          type: "block",
          line: startLine,
          col: startCol,
        });
        continue;
      }
      if (ch === "/") {
        const isRegexStart = /[=(:[!&|?{};,^~+*\-%<>]\s*$/.test(lastNonWhitespace) ||
          /(return|yield|await|typeof|delete|throw|void|case)\s*$/.test(lastNonWhitespace);
        if (isRegexStart) {
          state = "regex";
          i++;
          continue;
        }
      }
      if (!/\s/.test(ch)) {
        lastNonWhitespace = (lastNonWhitespace + ch).slice(-30);
      }
      i++;
    } else if (state === "single_quote") {
      if (ch === "\\") {
        i += 2;
      } else if (ch === "'") {
        state = "default";
        i++;
      } else {
        i++;
      }
    } else if (state === "double_quote") {
      if (ch === "\\") {
        i += 2;
      } else if (ch === '"') {
        state = "default";
        i++;
      } else {
        i++;
      }
    } else if (state === "template") {
      if (ch === "\\") {
        i += 2;
      } else if (ch === "`") {
        state = "default";
        i++;
      } else {
        i++;
      }
    } else if (state === "regex") {
      if (ch === "\\") {
        i += 2;
      } else if (ch === "[") {
        i++;
        while (i < len && source[i] !== "]") {
          if (source[i] === "\\") i += 2;
          else i++;
        }
        if (i < len) i++;
      } else if (ch === "/") {
        state = "default";
        i++;
      } else {
        i++;
      }
    }
  }

  return comments;
}

function isAllowed(comment) {
  for (const pattern of ALLOWED_DIRECTIVE_PATTERNS) {
    if (pattern.test(comment.raw.trim())) {
      return true;
    }
  }
  return false;
}

function isConstraint(comment) {
  for (const pattern of CONSTRAINT_PATTERNS) {
    if (pattern.test(comment.raw)) {
      return true;
    }
  }
  return false;
}

function getAllFiles(dir, collected = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      getAllFiles(fullPath, collected);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name);
      if (CODE_EXTENSIONS.has(ext)) {
        collected.push(fullPath);
      }
    }
  }
  return collected;
}

function getDiffFiles(baseBranch = "main") {
  try {
    const output = execSync(`git diff ${baseBranch} --name-only`, { encoding: "utf8" });
    const untracked = execSync("git ls-files --others --exclude-standard", { encoding: "utf8" });
    const allNames = new Set([
      ...output.split(/\r?\n/).filter(Boolean),
      ...untracked.split(/\r?\n/).filter(Boolean),
    ]);
    return Array.from(allNames)
      .map((rel) => path.resolve(rel))
      .filter((file) => fs.existsSync(file) && CODE_EXTENSIONS.has(path.extname(file)));
  } catch (err) {
    console.warn(`Warning: Could not diff against base branch "${baseBranch}". Falling back to all files.`);
    return getAllFiles(process.cwd());
  }
}

function parseArgs() {
  const args = process.argv.slice(2);
  let mode = "diff";
  let baseBranch = "main";
  let warnOnly = false;
  let jsonOutput = false;
  const files = [];

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--all") {
      mode = "all";
    } else if (arg === "--warn") {
      warnOnly = true;
    } else if (arg === "--json") {
      jsonOutput = true;
    } else if (arg === "--base") {
      baseBranch = args[++i] || "main";
    } else if (arg === "-h" || arg === "--help") {
      console.log(`
Usage: node scripts/lint-no-comments.mjs [options] [files...]

Lint rule enforcing "no-comments":
Disallows superfluous comments in code, flagging trivial comments for removal
and constraint comments for encoding into types, tests, runtime assertions, or CI lints.

Options:
  --all            Check all codebase source files (default is git diff)
  --base <branch>  Base branch to diff against (default: main)
  --warn           Emit warnings instead of non-zero exit code
  --json           Output findings as JSON
  -h, --help       Show this help message
`);
      process.exit(0);
    } else if (!arg.startsWith("-")) {
      files.push(path.resolve(arg));
      mode = "explicit";
    }
  }

  return { mode, baseBranch, warnOnly, jsonOutput, files };
}

function main() {
  const { mode, baseBranch, warnOnly, jsonOutput, files } = parseArgs();
  const rootDir = process.cwd();

  let targetFiles;
  if (mode === "explicit") {
    targetFiles = files.filter((f) => fs.existsSync(f) && CODE_EXTENSIONS.has(path.extname(f)));
  } else if (mode === "all") {
    targetFiles = getAllFiles(rootDir);
  } else {
    targetFiles = getDiffFiles(baseBranch);
  }

  const findings = [];

  for (const filePath of targetFiles) {
    let content;
    try {
      content = fs.readFileSync(filePath, "utf8");
    } catch {
      continue;
    }

    const comments = extractComments(content);
    for (const comment of comments) {
      if (isAllowed(comment)) {
        continue;
      }
      const constraint = isConstraint(comment);
      findings.push({
        file: path.relative(rootDir, filePath).replace(/\\/g, "/"),
        line: comment.line,
        col: comment.col,
        type: comment.type,
        constraint,
        text: comment.text,
        raw: comment.raw,
      });
    }
  }

  if (jsonOutput) {
    console.log(JSON.stringify({ filesScanned: targetFiles.length, violations: findings }, null, 2));
    if (findings.length > 0 && !warnOnly) {
      process.exit(1);
    }
    return;
  }

  console.log(`\n🔍 [no-comments] Checked ${targetFiles.length} file(s) (${mode} mode)...`);

  if (findings.length === 0) {
    console.log("✅ No disallowed comments found. Code is clean and self-documenting.\n");
    process.exit(0);
  }

  console.log(`\n⚠️  Found ${findings.length} disallowed comment(s):\n`);

  for (const item of findings) {
    const loc = `${item.file}:${item.line}:${item.col}`;
    if (item.constraint) {
      console.log(`  🛑 [CONSTRAINT] ${loc}`);
      console.log(`     Comment: "${item.text}"`);
      console.log(`     Action:  Per no-comments policy, encode this constraint into a type, test, runtime assertion, or CI lint, then delete.\n`);
    } else {
      console.log(`  ❌ [UNWANTED COMMENT] ${loc}`);
      console.log(`     Comment: "${item.text}"`);
      console.log(`     Action:  Remove comment; refactor code to be self-documenting.\n`);
    }
  }

  if (warnOnly) {
    console.log(`Finished with ${findings.length} warning(s) (--warn mode).\n`);
    process.exit(0);
  } else {
    console.error(`💥 Failed with ${findings.length} comment violation(s).\n`);
    process.exit(1);
  }
}

main();
