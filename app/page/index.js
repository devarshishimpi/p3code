import { BasePage } from "@zeppos/zml/base-page";
import { getDeviceInfo, SCREEN_SHAPE_SQUARE } from "@zos/device";
import { resetPageBrightTime, setPageBrightTime } from "@zos/display";
import { readFileSync, writeFileSync } from "@zos/fs";
import { KEY_DOWN, KEY_EVENT_CLICK, KEY_SELECT, KEY_UP, onKey } from "@zos/interaction";
import { LocalStorage } from "@zos/storage";
import { align, createWidget, event, prop, text_style, widget } from "@zos/ui";
import { formatMoney, formatTokens, RANGE_ORDER } from "../shared/usage-view-model.js";
import { createWatchLayout } from "../shared/watch-layout.js";

const CACHE_KEY = "t3_usage_cache";
const CACHE_FILE = "t3_usage_cache.json";
let localStoreInstance = null;

function getLocalStore() {
  if (localStoreInstance === null) {
    try {
      localStoreInstance = new LocalStorage();
    } catch {
      localStoreInstance = false;
    }
  }
  return localStoreInstance || null;
}

function readLocalCache() {
  try {
    const store = getLocalStore();
    let text = null;
    if (store) {
      try { text = store.getItem(CACHE_KEY); } catch {}
    }
    if (!text) {
      try {
        text = readFileSync({ path: CACHE_FILE, options: { encoding: "utf8" } });
      } catch {}
    }
    if (!text) return null;
    const parsed = typeof text === "string" ? JSON.parse(text) : text;
    if (parsed && parsed.version === 2 && parsed.ranges) {
      return { ...parsed, stale: true };
    }
  } catch {
  }
  return null;
}

function writeLocalCache(data) {
  if (!data || data.version !== 2 || !data.ranges) return;
  try {
    const serialized = JSON.stringify(data);
    const store = getLocalStore();
    if (store) {
      try { store.setItem(CACHE_KEY, serialized); } catch {}
    }
    try {
      writeFileSync({
        path: CACHE_FILE,
        data: serialized,
        options: { encoding: "utf8" },
      });
    } catch {}
  } catch {
  }
}

const C = {
  bg: 0x000000,
  panel: 0x141416,
  panelMuted: 0x0d0d0f,
  active: 0x252529,
  border: 0x242428,
  white: 0xf4f4f5,
  muted: 0x96969d,
  blue: 0x5b82ff,
  chart: 0x8c7bea,
  grid: 0x26252c,
  other: 0x77777f,
};

const RANGE_LABELS = { "24h": "24H", "7d": "7D", "30d": "30D", "90d": "90D" };
const MODE_LABELS = { cost: "Cost", tokens: "Tokens", limits: "Limits" };
const PAGE_BRIGHT_TIME_MS = 35_000;
const USAGE_REQUEST_TIMEOUT_MS = 30_000;
let activeContainer = null;

function readDeviceLayout() {
  try {
    const info = getDeviceInfo();
    const width = Number(info?.width) || 480;
    const height = Number(info?.height) || 480;
    const isSquare = info?.screenShape === SCREEN_SHAPE_SQUARE || width !== height;
    return createWatchLayout({ width, height, isSquare });
  } catch {
    return createWatchLayout();
  }
}

function makeWidget(type, params) {
  return activeContainer ? activeContainer.createWidget(type, params) : createWidget(type, params);
}

function setChildMore(target, params) {
  target.setProperty(prop.MORE, params);
}

function makeText(x, y, w, h, value, size, color, alignH = align.LEFT, style = text_style.ELLIPSIS) {
  return makeWidget(widget.TEXT, {
    x, y, w, h, text: value, text_size: size, color,
    align_h: alignH, align_v: align.CENTER_V, text_style: style,
  });
}

function row(title, value, detail = "") {
  return { title, value, detail };
}

function providerName(providers, driver) {
  return providers.find((provider) => provider.driver === driver)?.displayName || shortProviderName(driver);
}

function providerColor(driver) {
  const name = String(driver).toLowerCase();
  if (name.includes("codex")) return 0xe6e6e6;
  if (name.includes("open")) return 0x5b9bbd;
  if (name.includes("antigravity")) return 0x8c7bd1;
  if (name.includes("claude")) return 0xd97757;
  if (name.includes("cursor")) return 0x59b58b;
  if (name.includes("grok")) return 0xe4b455;
  if (name === "pi" || name.includes(" pi ")) return 0x4d9f8a;
  if (name.includes("muse")) return 0x0866ff;
  return 0x494949;
}

function shortProviderName(provider) {
  const name = String(provider).toLowerCase();
  if (name === "__other__") return "Other";
  if (name.includes("antigravity")) return "Antigravity";
  if (name.includes("opencode")) return "OpenCode";
  if (name.includes("claude")) return "Claude";
  if (name.includes("codex")) return "Codex";
  if (name.includes("cursor")) return "Cursor";
  if (name.includes("grok")) return "Grok";
  if (name.includes("muse")) return "Muse";
  if (name === "pi" || name.includes(" pi ")) return "Pi";
  const label = String(provider);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function formatHeroMoney(value) {
  if (!Number.isFinite(value)) return "-";
  const absolute = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (absolute >= 1_000_000) return `${sign}$${(absolute / 1_000_000).toFixed(1)}M`;
  if (absolute >= 1_000) return `${sign}$${(absolute / 1_000).toFixed(1)}K`;
  if (absolute > 0 && absolute < 0.01) return `${sign}<$0.01`;
  return formatMoney(value);
}

function quotaWindowTitle(window, accountName, driver) {
  const provider = shortProviderName(driver);
  const parts = String(window.label || "Quota").split(/\s*·\s*/).filter(Boolean);
  let periodIndex = parts.findIndex((part) => /monthly|weekly|5[- ]?hour|daily|session/i.test(part));
  if (periodIndex < 0 && parts.length > 1) periodIndex = parts.length - 1;
  const period = parts.length > 1 && periodIndex >= 0 ? parts[periodIndex] : String(window.label || "Quota");
  const embeddedAccount = parts.length > 1 ? parts.filter((_, index) => index !== periodIndex).join(" · ") : "";
  const account = [embeddedAccount, accountName]
    .flatMap((name) => String(name || "").split(/\s*·\s*/))
    .map((name) => name.trim())
    .filter((name, index, names) => name && name.toLowerCase() !== provider.toLowerCase()
      && names.findIndex((candidate) => candidate.toLowerCase() === name.toLowerCase()) === index);
  return [period, ...account, provider].join(" · ");
}

function collectLimitWindows(view) {
  const windows = [];
  const seen = new Set();
  const addWindow = (window, name, driver) => {
    const key = JSON.stringify([driver, name, window.id, window.label, window.usedPercent, window.resetsAt]);
    if (seen.has(key)) return;
    seen.add(key);
    const usedPercent = Math.max(0, Math.min(100, Number(window.usedPercent) || 0));
    windows.push({
      title: quotaWindowTitle(window, name, driver),
      usedPercent,
      leftPercent: 100 - usedPercent,
      color: providerColor(driver || name),
    });
  };
  for (const provider of view?.limits.providers || []) {
    const limits = provider.usageLimits;
    if (!limits) continue;
    const name = provider.displayName || provider.driver || "Provider";
    for (const window of limits.windows || []) {
      addWindow(window, name, provider.driver);
    }
  }
  for (const source of view?.limits.sources || []) {
    for (const account of source.accounts || []) {
      const accountName = account.displayName || account.label || account.id || source.label || "Account";
      const plan = account.plan && !accountName.toLowerCase().includes(String(account.plan).toLowerCase())
        ? ` (${account.plan})`
        : "";
      const name = `${accountName}${plan}`;
      for (const window of account.usageLimits?.windows || []) {
        addWindow(window, name, account.driver);
      }
    }
  }
  return windows;
}

function buildRows(view, mode) {
  if (!view) return [];
  const t = view.totals;
  const rows = [];

  if (mode === "limits") {
    const windows = collectLimitWindows(view);
    for (const limit of windows) {
      rows.push({ ...row(limit.title, `${Math.round(limit.leftPercent)}% left`), color: limit.color, fillPercent: limit.leftPercent });
    }
    return rows.length ? rows : [row("No supported quotas", "", "Refresh to check again")];
  }

  const models = mode === "tokens" ? view.modelsByTokens : view.modelsByCost;
  for (const model of models) {
    const costUnknown = model.records > 0 && model.unpricedRecords >= model.records;
    const mixedPricing = model.unpricedRecords > 0 && !costUnknown;
    const amount = mode === "tokens" ? formatTokens(model.tokens) : costUnknown ? "Unpriced" : formatHeroMoney(model.costUsd);
    const costDetail = costUnknown ? "no known rates" : formatMoney(model.costUsd);
    const unpricedDetail = mixedPricing ? ` · ${model.unpricedRecords} unpriced records` : "";
    const detail = `${providerName(view.limits.providers, model.provider)} · ${mode === "tokens" ? costDetail : formatTokens(model.tokens) + " tokens"}${unpricedDetail}`;
    rows.push({
      ...row(model.label, amount, detail),
      color: providerColor(model.provider),
      fillPercent: mode === "tokens"
        ? (t.tokens > 0 ? (model.tokens / t.tokens) * 100 : 0)
        : (t.costUsd > 0 ? (model.costUsd / t.costUsd) * 100 : 0),
      model: true,
    });
  }
  return rows.length ? rows : [row("No model usage", "", `${t.sessions} sessions`)];
}

function updateText(target, value) {
  target.setProperty(prop.TEXT, value);
}

function setVisible(target, visible) {
  target.setProperty(prop.VISIBLE, visible);
}

Page(
  BasePage({
    state: { range: "24h", viewRange: null, mode: "cost", view: null, busy: false, refreshFailed: false, errorMessage: "", limitWindows: [], snapshot: null, snapshotRequest: null, pendingRange: null, layout: null },
    build() {
      const layout = readDeviceLayout();
      this.state.layout = layout;
      setPageBrightTime({ brightTime: PAGE_BRIGHT_TIME_MS });
      createWidget(widget.FILL_RECT, { x: 0, y: 0, w: layout.width, h: layout.height, color: C.bg });
      this.state.content = createWidget(widget.VIEW_CONTAINER, { x: 0, y: 0, w: layout.width, h: layout.height, scroll_enable: 1 });
      activeContainer = this.state.content;
      makeWidget(widget.FILL_RECT, { x: 0, y: 0, w: layout.width, h: layout.topBackdropHeight, color: C.bg });
      this.state.rangeBg = makeWidget(widget.FILL_RECT, {
        x: layout.rangeButton.x, y: layout.rangeButton.y, w: layout.rangeButton.w, h: layout.rangeButton.h,
        radius: layout.controlRadius, color: C.panel,
      });
      this.state.rangeButton = makeText(
        layout.rangeButton.x, layout.rangeButton.y, layout.rangeButton.w, layout.rangeButton.h,
        "24H", layout.rangeButton.textSize, C.white, align.CENTER_H,
      );
      this.state.rangeButton.addEventListener(event.CLICK_UP, () => this.cycleRange());
      this.state.refreshBg = makeWidget(widget.FILL_RECT, {
        x: layout.refreshButton.x, y: layout.refreshButton.y, w: layout.refreshButton.w, h: layout.refreshButton.h,
        radius: layout.controlRadius, color: C.panel,
      });
      this.state.refreshButton = makeText(
        layout.refreshButton.x, layout.refreshButton.y, layout.refreshButton.w, layout.refreshButton.h,
        "REFRESH", layout.refreshButton.textSize, C.white, align.CENTER_H,
      );
      this.state.refreshButton.addEventListener(event.CLICK_UP, () => this.refresh(this.state.range));

      this.state.modeGroup = this.makeSegmentGroup(
        layout.modeGroup.x, layout.modeGroup.y, layout.modeGroup.w, layout.modeGroup.h,
        ["cost", "tokens", "limits"], MODE_LABELS, this.state.mode, (mode) => this.selectMode(mode),
      );
      activeContainer = this.state.content;
      this.state.metricLabel = makeText(
        layout.metricLabel.x, layout.metricLabel.y, layout.metricLabel.w, layout.metricLabel.h,
        "TOTAL COST", layout.metricLabel.textSize, C.muted, align.CENTER_H,
      );
      this.state.metricValue = makeText(
        layout.metricValue.x, layout.metricValue.y, layout.metricValue.w, layout.metricValue.h,
        "-", layout.metricValue.textSize, C.white, align.CENTER_H,
      );
      this.state.metricCaption = makeText(
        layout.metricCaption.x, layout.metricCaption.y, layout.metricCaption.w, layout.metricCaption.h,
        "- sessions  ·  - tokens", layout.metricCaption.textSize, C.muted, align.CENTER_H, text_style.WRAP,
      );
      this.state.limitsStatus = makeText(
        layout.limitsStatus.x, layout.limitsStatus.y, layout.limitsStatus.w, layout.limitsStatus.h,
        "", layout.limitsStatus.textSize, C.muted, align.CENTER_H,
      );

      this.state.chartTitle = makeText(
        layout.chartTitle.x, layout.chartTitle.y, layout.chartTitle.w, layout.chartTitle.h,
        "COST TREND", layout.chartTitle.textSize, C.white, align.CENTER_H,
      );
      this.state.chartScale = makeText(
        layout.chartScale.x, layout.chartScale.y, layout.chartScale.w, layout.chartScale.h,
        "PEAK", layout.chartScale.textSize, C.muted, align.CENTER_H,
      );
      this.state.chartStart = makeText(
        layout.chartStart.x, layout.chartStart.y, layout.chartStart.w, layout.chartStart.h,
        "24H AGO", layout.chartStart.textSize, C.muted, align.LEFT,
      );
      this.state.chartEnd = makeText(
        layout.chartEnd.x, layout.chartEnd.y, layout.chartEnd.w, layout.chartEnd.h,
        "NOW", layout.chartEnd.textSize, C.muted, align.RIGHT,
      );
      this.state.chartCanvas = makeWidget(widget.CANVAS, {
        x: layout.chartCanvas.x, y: layout.chartCanvas.y, w: layout.chartCanvas.w, h: layout.chartCanvas.h,
      });
      this.state.chartLegend = layout.chartLegend.map((item) => {
        const dot = makeWidget(widget.FILL_RECT, {
          x: item.dotX, y: item.dotY, w: item.dotSize, h: item.dotSize,
          radius: Math.floor(item.dotSize / 2), color: C.other,
        });
        const label = makeText(
          item.labelX, item.labelY, item.labelW, item.labelH,
          "Other", item.textSize, C.muted,
        );
        return { dot, label, ...item };
      });

      this.state.rows = [];
      this.state.scrollPos = 0;
      this.state.contentHeight = layout.height;
      this.state.rowCards = [];
      this.state.rowsTitle = makeText(
        layout.rowsTitle.x, layout.rowsTitle.y, layout.rowsTitle.w, layout.rowsTitle.h,
        "TOP MODELS", layout.rowsTitle.textSize, C.white, align.CENTER_H,
      );
      activeContainer = null;

      updateText(this.state.rangeButton, RANGE_LABELS[this.state.range]);
      this.updateSegments(this.state.modeGroup, this.state.mode);
      this.updateMetrics();
      this.applyLayout();
      this.updateRows();
      onKey({
        callback: (key, keyEvent) => {
          if (keyEvent !== KEY_EVENT_CLICK) return false;
          if (key === KEY_SELECT) { this.refresh(this.state.range); return true; }
          if (key === KEY_UP) { this.scrollContent(-layout.scrollStep); return true; }
          if (key === KEY_DOWN) { this.scrollContent(layout.scrollStep); return true; }
          return false;
        },
      });
      const cached = readLocalCache();
      if (cached) {
        this.applyPayload(cached, this.state.range);
      } else {
        this.loadCachedSnapshot();
      }
      this.refresh(this.state.range);
    },
    makeSegmentGroup(x, y, w, h, keys, labels, selected, onSelect) {
      const layout = this.state.layout;
      const track = makeWidget(widget.FILL_RECT, { x, y, w, h, radius: layout.controlRadius, color: C.panelMuted });
      const active = makeWidget(widget.FILL_RECT, { x: x + 2, y: y + 2, w: Math.floor(w / keys.length) - 4, h: h - 4, radius: layout.activeRadius, color: C.active });
      const cells = keys.map((key, index) => {
        const cellWidth = w / keys.length;
        const text = makeText(x + index * cellWidth, y + 1, cellWidth, h - 2, labels[key], layout.modeGroup.textSize, C.muted, align.CENTER_H);
        text.addEventListener(event.CLICK_UP, () => onSelect(key));
        return { key, text };
      });
      return { x, y, w, h, keys, track, active, cells };
    },
    updateSegments(group, selected) {
      const index = group.keys.indexOf(selected);
      const cellWidth = group.w / group.keys.length;
      group.active.setProperty(prop.MORE, { x: group.x + index * cellWidth + 2, y: group.y + 2, w: cellWidth - 4, h: group.h - 4, color: C.active });
      for (const cell of group.cells) cell.text.setProperty(prop.COLOR, cell.key === selected ? C.white : C.muted);
    },
    makeRow(y) {
      const layout = this.state.layout;
      const barRadius = Math.floor(layout.rowBarHeight / 2);
      const title = makeText(layout.rowX, y, layout.rowWidth, 96, "", layout.rowTitleTextSize, C.white, align.LEFT, text_style.WRAP);
      const value = makeText(layout.rowX, y + 72, layout.rowWidth, 42, "", layout.rowValueTextSize, C.white);
      const detail = makeText(layout.rowX, y + 120, layout.rowWidth, 52, "", layout.rowDetailTextSize, C.muted, align.LEFT, text_style.WRAP);
      const track = makeWidget(widget.FILL_RECT, { x: layout.rowX, y: y + 184, w: layout.rowWidth, h: layout.rowBarHeight, radius: barRadius, color: C.grid });
      const fill = makeWidget(widget.FILL_RECT, { x: layout.rowX, y: y + 184, w: 1, h: layout.rowBarHeight, radius: barRadius, color: C.chart });
      return { title, value, detail, track, fill };
    },
    async selectMode(mode) {
      if (mode === this.state.mode) return;
      this.state.mode = mode;
      this.state.scrollPos = 0;
      this.state.content.pos_y = 0;
      this.updateSegments(this.state.modeGroup, mode);
      this.updateMetrics();
      this.applyLayout();
      this.updateRows();
      this.updateChart();
    },
    async cycleRange() {
      const index = RANGE_ORDER.indexOf(this.state.range);
      const nextRange = RANGE_ORDER[(index + 1) % RANGE_ORDER.length];
      await this.selectRange(nextRange);
    },
    async selectRange(range) {
      if (range === this.state.range) return;
      this.state.range = range;
      updateText(this.state.rangeButton, RANGE_LABELS[range]);
      if (this.state.snapshot?.ranges?.[range]) {
        this.state.pendingRange = null;
        this.applyPayload(this.state.snapshot, range);
        return;
      }
      this.state.pendingRange = range;
      this.state.scrollPos = 0;
      this.state.content.pos_y = 0;
      this.updateMetrics();
      this.applyLayout();
      this.updateRowCards();
      try {
        const payload = await this.fetchSnapshot();
        if (this.state.range !== range) return;
        this.state.pendingRange = null;
        this.applyPayload(payload, range);
      } catch (error) {
        if (this.state.range !== range) return;
        this.state.pendingRange = null;
        this.state.range = this.state.viewRange || "24h";
        updateText(this.state.rangeButton, RANGE_LABELS[this.state.range]);
        this.state.refreshFailed = true;
        this.state.errorMessage = String(error?.message || "Refresh failed");
        updateText(this.state.refreshButton, this.state.errorMessage.toLowerCase().includes("key") ? "KEY?" : "ERROR");
        this.updateMetrics();
        this.applyLayout();
        this.updateRows();
        this.updateChart();
      }
    },
    loadCachedSnapshot() {
      this.request({ method: "GET_USAGE_CACHE" }).then((payload) => {
        if (payload?.version !== 2 || !payload.ranges) return;
        if (this.state.snapshot && !this.state.snapshot.stale) return;
        this.state.snapshot = payload;
        writeLocalCache(payload);
        if (!this.state.view || this.state.view.stale) this.applyPayload(payload, this.state.range);
      }).catch(() => {});
    },
    fetchSnapshot() {
      if (this.state.snapshotRequest) return this.state.snapshotRequest;
      setPageBrightTime({ brightTime: PAGE_BRIGHT_TIME_MS });
      let timeoutId;
      const timeout = new Promise((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error("Phone request timed out. Check the Zepp app connection and retry.")), USAGE_REQUEST_TIMEOUT_MS);
      });
      const request = Promise.race([
        this.request({ method: "GET_USAGE" }),
        timeout,
      ])
        .then((payload) => {
          if (payload?.version !== 2 || !payload.ranges) throw new Error(payload?.error || "Worker returned no usage snapshot");
          this.state.snapshot = payload;
          if (payload.error) throw new Error(payload.error);
          return payload;
        })
        .finally(() => {
          clearTimeout(timeoutId);
          this.state.snapshotRequest = null;
          resetPageBrightTime();
        });
      this.state.snapshotRequest = request;
      return request;
    },
    applyPayload(snapshot, range) {
      const page = snapshot.ranges?.[range];
      if (!page) return;
      if (snapshot.stale && this.state.viewRange === range && this.state.view && !this.state.view.stale) return;
      this.state.snapshot = snapshot;
      this.state.range = range;
      this.state.viewRange = range;
      this.state.pendingRange = null;
      this.state.view = {
        ...page,
        limits: snapshot.limits || { providers: [], sources: [] },
        fetchedAt: snapshot.fetchedAt || null,
        stale: snapshot.stale === true,
      };
      if (!snapshot.stale) {
        this.state.refreshFailed = false;
        this.state.errorMessage = "";
        updateText(this.state.refreshButton, "REFRESH");
      }
      this.state.limitWindows = collectLimitWindows(this.state.view);
      updateText(this.state.rangeButton, RANGE_LABELS[range]);
      this.updateMetrics();
      this.applyLayout();
      this.updateRows();
      this.updateChart();
    },
    applyLayout() {
      const layout = this.state.layout;
      const limits = this.state.mode === "limits";
      const hasView = Boolean(this.state.view);
      const hasChart = !limits && hasView && !this.state.pendingRange;
      const showSummary = !limits || !hasView || Boolean(this.state.pendingRange);
      const showLimitsStatus = limits && hasView && !this.state.pendingRange && (this.state.view.stale || this.state.refreshFailed);
      const modeY = layout.modeGroup.y;
      const modeX = layout.modeGroup.x;
      const modeWidth = layout.modeGroup.w;
      this.state.modeGroup.x = modeX;
      this.state.modeGroup.w = modeWidth;
      this.state.modeGroup.y = modeY;
      setChildMore(this.state.modeGroup.track, { x: modeX, y: modeY, w: modeWidth, h: this.state.modeGroup.h });
      const cellWidth = this.state.modeGroup.w / this.state.modeGroup.keys.length;
      this.state.modeGroup.cells.forEach((cell, index) => {
        setChildMore(cell.text, { x: this.state.modeGroup.x + index * cellWidth, y: modeY + 1, w: cellWidth, h: this.state.modeGroup.h - 2 });
      });
      const selectedIndex = this.state.modeGroup.keys.indexOf(this.state.mode);
      setChildMore(this.state.modeGroup.active, { x: this.state.modeGroup.x + selectedIndex * cellWidth + 2, y: modeY + 2, w: cellWidth - 4, h: this.state.modeGroup.h - 4 });
      setVisible(this.state.chartTitle, hasChart);
      setVisible(this.state.chartScale, hasChart);
      setVisible(this.state.chartStart, hasChart);
      setVisible(this.state.chartEnd, hasChart);
      setVisible(this.state.chartCanvas, hasChart);
      setVisible(this.state.limitsStatus, showLimitsStatus);
      for (const item of this.state.chartLegend) {
        setVisible(item.dot, hasChart);
        setVisible(item.label, hasChart);
      }
      setVisible(this.state.rowsTitle, !limits && hasView && !this.state.pendingRange && this.state.rows.some((item) => item.model));
      for (const target of [this.state.metricLabel, this.state.metricValue, this.state.metricCaption]) setVisible(target, showSummary);
      if (limits && hasView) this.state.chartCanvas.clear({ x: 0, y: 0, w: layout.chartCanvas.w, h: layout.chartCanvas.h });
      if (!hasView) {
        setChildMore(this.state.metricLabel, { x: layout.emptyMetricLabel.x, y: layout.emptyMetricLabel.y, w: layout.emptyMetricLabel.w, h: layout.emptyMetricLabel.h, text_size: layout.emptyMetricLabel.textSize });
        setChildMore(this.state.metricValue, { x: layout.emptyMetricValue.x, y: layout.emptyMetricValue.y, w: layout.emptyMetricValue.w, h: layout.emptyMetricValue.h, text_size: layout.emptyMetricValue.textSize });
        setChildMore(this.state.metricCaption, { x: layout.emptyMetricCaption.x, y: layout.emptyMetricCaption.y, w: layout.emptyMetricCaption.w, h: layout.emptyMetricCaption.h, text_size: layout.emptyMetricCaption.textSize, text_style: text_style.WRAP });
      } else if (!limits) {
        setChildMore(this.state.metricLabel, { x: layout.metricLabel.x, y: layout.metricLabel.y, w: layout.metricLabel.w, h: layout.metricLabel.h, text_size: layout.metricLabel.textSize });
        setChildMore(this.state.metricValue, { x: layout.metricValue.x, y: layout.metricValue.y, w: layout.metricValue.w, h: layout.metricValue.h, text_size: layout.metricValue.textSize });
        setChildMore(this.state.metricCaption, { x: layout.metricCaption.x, y: layout.metricCaption.y, w: layout.metricCaption.w, h: layout.metricCaption.h, text_size: layout.metricCaption.textSize, text_style: text_style.WRAP });
      }
    },
    updateMetrics() {
      const view = this.state.view;
      updateText(this.state.rangeButton, RANGE_LABELS[this.state.range]);
      if (this.state.pendingRange) {
        updateText(this.state.metricLabel, `LOADING ${RANGE_LABELS[this.state.pendingRange]}`);
        updateText(this.state.metricValue, "Loading");
        updateText(this.state.metricCaption, "Preparing usage data");
        updateText(this.state.limitsStatus, "");
        return;
      }
      if (!view) {
        updateText(this.state.metricLabel, this.state.busy ? "LOADING USAGE" : this.state.refreshFailed ? "REFRESH FAILED" : "PHONE LINK REQUIRED");
        updateText(this.state.metricValue, this.state.busy ? "Loading" : this.state.refreshFailed ? "Check connection" : "Open phone app");
        updateText(this.state.metricCaption, this.state.busy ? "Fetching usage data" : this.state.refreshFailed
          ? (this.state.errorMessage || "Check the phone link and Worker settings, then retry").slice(0, 70)
          : "Connect the phone app to the Worker, then refresh");
        updateText(this.state.limitsStatus, "");
        return;
      }
      const freshness = view.stale ? "CACHED" : this.state.refreshFailed ? "SYNC ERR" : "";
      if (this.state.mode === "limits") {
        const limitStatus = this.state.busy
          ? (view.stale ? "SYNCING · CACHED" : "SYNCING")
          : view.stale
            ? "CACHED · OFFLINE"
            : this.state.refreshFailed
              ? "SYNC ERR · CACHED"
              : "";
        updateText(this.state.limitsStatus, limitStatus);
        return;
      }
      updateText(this.state.limitsStatus, "");
      const isCost = this.state.mode === "cost";
      const noUsage = view.totals.records === 0 && view.totals.sessions === 0 && view.totals.tokens === 0;
      updateText(this.state.metricLabel, isCost ? "TOTAL COST" : "TOKENS");
      updateText(this.state.metricValue, isCost ? formatHeroMoney(view.totals.costUsd) : formatTokens(view.totals.tokens));
      const status = this.state.busy ? (view.stale ? "SYNCING · CACHED" : "SYNCING") : freshness;
      const details = `${view.totals.sessions} sessions · ${isCost ? formatTokens(view.totals.tokens) + " tokens" : formatMoney(view.totals.costUsd)}`;
      updateText(this.state.metricCaption, noUsage
        ? `No usage in this period${freshness ? ` · ${freshness}` : ""}`
        : `${details}${status ? ` · ${status}` : ""}`);
      updateText(this.state.chartTitle, `${isCost ? "COST" : "TOKEN"} TREND`);
      updateText(this.state.chartStart, this.state.range === "24h" ? "24H AGO" : `${this.state.range.toUpperCase()} AGO`);
    },
    updateRows() {
      this.state.rows = buildRows(this.state.view, this.state.mode);
      if (this.state.rows.length > this.state.rowCards.length) {
        activeContainer = this.state.content;
        for (let index = this.state.rowCards.length; index < this.state.rows.length; index += 1) {
          this.state.rowCards.push(this.makeRow(0));
        }
        activeContainer = null;
      }
      this.state.scrollPos = 0;
      this.state.content.pos_y = 0;
      this.updateRowCards();
    },
    scrollContent(delta) {
      const max = Math.max(0, this.state.contentHeight - this.state.layout.height);
      const nativePosition = this.state.content.pos_y;
      if (typeof nativePosition === "number" && Number.isFinite(nativePosition)) this.state.scrollPos = nativePosition;
      this.state.scrollPos = Math.max(0, Math.min(max, (this.state.scrollPos || 0) + delta));
      this.state.content.pos_y = this.state.scrollPos;
    },
    updateRowCards() {
      const layout = this.state.layout;
      const limits = this.state.mode === "limits";
      const hasChart = !limits && Boolean(this.state.view) && !this.state.pendingRange;
      const hasLimitsStatus = limits && Boolean(this.state.view) && !this.state.pendingRange && (this.state.view.stale || this.state.refreshFailed);
      const modelCount = this.state.rows.filter((item) => item.model).length;
      const rowStart = limits
        ? (hasLimitsStatus ? layout.rowStartLimitsStatus : layout.rowStartLimits)
        : hasChart
          ? layout.rowStartHasChart
          : layout.rowStartNoChart;
      updateText(this.state.rowsTitle, `TOP MODELS · ${modelCount}`);
      setChildMore(this.state.rowsTitle, {
        x: layout.rowsTitle.x, y: layout.rowsTitle.y, w: layout.rowsTitle.w, h: layout.rowsTitle.h,
        text_size: layout.rowsTitle.textSize,
      });
      setVisible(this.state.rowsTitle, !limits && modelCount > 0 && !this.state.pendingRange);
      const barRadius = Math.floor(layout.rowBarHeight / 2);
      let cursorY = rowStart;
      let rowsEnd = rowStart;
      this.state.rowCards.forEach((card, index) => {
        const item = this.state.rows[index];
        const visible = Boolean(item) && !this.state.pendingRange;
        const y = visible ? cursorY : rowStart;
        const titleLength = item?.title?.length || 0;
        const wrapThreshold = layout.rowWidth < 330 ? 20 : 22;
        const longThreshold = layout.rowWidth < 330 ? 38 : 42;
        const titleHeight = limits
          ? (titleLength > longThreshold ? 76 : titleLength > wrapThreshold ? 54 : 32)
          : (titleLength > longThreshold ? 96 : titleLength > wrapThreshold ? 72 : 42);
        const valueY = limits ? y + titleHeight + 2 : y + titleHeight + 4;
        const detailY = item?.value ? valueY + 44 : y + titleHeight + 10;
        const hasDetail = Boolean(item?.detail);
        const detailHeight = (item?.detail?.length || 0) > longThreshold ? 72 : 50;
        const barY = limits ? valueY + 48 : detailY + (hasDetail ? detailHeight : 0) + 12;
        const hasFill = Number.isFinite(item?.fillPercent);
        const contentEnd = hasFill
          ? barY + layout.rowBarHeight
          : hasDetail
            ? detailY + detailHeight
            : item?.value
              ? valueY + 42
              : y + titleHeight;
        const rowHeight = contentEnd - y + (limits ? layout.limitRowPadding : layout.modelRowPadding);
        setChildMore(card.title, { x: layout.rowX, y, w: layout.rowWidth, h: titleHeight, text_size: layout.rowTitleTextSize, text_style: text_style.WRAP });
        setChildMore(card.value, { x: layout.rowX, y: valueY, w: layout.rowWidth, h: 42, text_size: layout.rowValueTextSize });
        setChildMore(card.detail, { x: layout.rowX, y: detailY, w: layout.rowWidth, h: detailHeight, text_size: layout.rowDetailTextSize, text_style: text_style.WRAP });
        setChildMore(card.track, { x: layout.rowX, y: barY, w: layout.rowWidth, h: layout.rowBarHeight, radius: barRadius, color: C.grid });
        setVisible(card.title, visible);
        setVisible(card.value, visible && Boolean(item.value));
        setVisible(card.detail, visible && hasDetail);
        setVisible(card.track, visible && hasFill);
        setVisible(card.fill, visible && hasFill);
        if (!item) return;
        updateText(card.title, item.title);
        updateText(card.value, item.value || "");
        updateText(card.detail, item.detail || "");
        if (hasFill) {
          const fillPercent = Math.max(0, Math.min(100, item.fillPercent));
          setChildMore(card.fill, {
            x: layout.rowX,
            y: barY,
            w: Math.max(1, Math.round(layout.rowWidth * fillPercent / 100)),
            h: layout.rowBarHeight,
            radius: barRadius,
            color: item.color || C.chart,
          });
        }
        if (visible) {
          rowsEnd = y + rowHeight;
          cursorY = rowsEnd + layout.rowGap;
        }
      });
      this.state.contentHeight = Math.max(
        hasChart ? layout.minContentHeightWithChart : layout.height,
        rowsEnd + layout.bottomContentPad,
      );
    },
    updateChart() {
      const view = this.state.view;
      if (!view || this.state.mode === "limits") return;
      const layout = this.state.layout;
      const chartBox = layout.chartCanvas;
      const plotW = chartBox.w - 1;
      const plotTop = chartBox.topPad;
      const plotBottom = chartBox.h - chartBox.bottomPad;
      const plotH = Math.max(1, plotBottom - plotTop);
      const chart = view.charts[this.state.mode];
      const series = chart?.series || [];
      const bucketCount = series[0]?.values.length || 24;
      const max = chart?.peak || 0;
      const scale = max > 0 ? max : 1;
      updateText(this.state.chartScale, `PEAK ${this.state.mode === "tokens" ? formatTokens(max) : formatMoney(max)}`);
      this.state.chartCanvas.clear({ x: 0, y: 0, w: chartBox.w, h: chartBox.h });
      this.state.chartCanvas.setPaint({ color: C.grid, line_width: 1 });
      const gridSteps = Math.max(2, chartBox.gridCount);
      for (let gridIndex = 0; gridIndex < gridSteps; gridIndex += 1) {
        const gy = Math.round(plotTop + (plotH * gridIndex) / (gridSteps - 1));
        this.state.chartCanvas.drawLine({ x1: 0, y1: gy, x2: plotW, y2: gy });
      }
      if (series.length === 0) {
        this.state.chartCanvas.drawLine({ x1: 0, y1: plotBottom, x2: plotW, y2: plotBottom });
      }
      this.state.chartLegend.forEach((legend, index) => {
        const item = series[index];
        const color = item?.provider === "__other__" ? C.other : providerColor(item?.provider);
        const visible = Boolean(item);
        setVisible(legend.dot, visible);
        setVisible(legend.label, visible);
        const label = visible ? shortProviderName(item.provider) : "";
        const points = (item?.values || []).map((value, pointIndex) => ({
          x: Math.round(pointIndex * plotW / Math.max(1, bucketCount - 1)),
          y: plotBottom - Math.round((value / scale) * plotH),
        }));
        setChildMore(legend.dot, {
          x: legend.dotX, y: legend.dotY, w: legend.dotSize, h: legend.dotSize,
          radius: Math.floor(legend.dotSize / 2), color,
        });
        updateText(legend.label, label);
        if (points.length < 2) return;
        this.state.chartCanvas.setPaint({ color, line_width: chartBox.strokeWidth });
        for (let pointIndex = 1; pointIndex < points.length; pointIndex += 1) {
          const start = points[pointIndex - 1];
          const end = points[pointIndex];
          this.state.chartCanvas.drawLine({ x1: start.x, y1: start.y, x2: end.x, y2: end.y });
        }
      });
    },
    async refresh() {
      if (this.state.busy) return;
      this.state.busy = true;
      updateText(this.state.refreshButton, "LOADING");
      this.updateMetrics();
      try {
        const payload = await this.fetchSnapshot();
        this.applyPayload(payload, this.state.range);
        writeLocalCache(payload);
        updateText(this.state.refreshButton, "REFRESH");
      } catch (error) {
        const errorMessage = String(error?.message || "Refresh failed");
        updateText(this.state.refreshButton, errorMessage.toLowerCase().includes("key") ? "KEY?" : "ERROR");
        this.state.refreshFailed = true;
        this.state.errorMessage = errorMessage;
        if (this.state.snapshot?.ranges?.[this.state.range]) this.applyPayload(this.state.snapshot, this.state.range);
        else this.applyLayout();
        this.updateChart();
      } finally {
        this.state.busy = false;
        this.updateMetrics();
      }
    },
  }),
);
