import test from "node:test";
import assert from "node:assert/strict";

import { createWatchLayout } from "../shared/watch-layout.js";

function assertInsideCircle(box, scrollY, radiusLimit = 222, label = "widget") {
  const vy = box.y - scrollY;
  const corners = [
    [box.x, vy],
    [box.x + box.w, vy],
    [box.x, vy + box.h],
    [box.x + box.w, vy + box.h],
  ];
  for (const [cx, cy] of corners) {
    const distance = Math.hypot(cx - 240, cy - 240);
    assert.ok(
      distance <= radiusLimit,
      `${label} corner (${cx}, ${cy}) is ${distance.toFixed(1)}px from center (limit ${radiusLimit}px)`,
    );
  }
}

function assertInsideSquare(box, scrollY, width, height, padX = 20, topPad = 50, bottomPad = 50, label = "widget") {
  const vy = box.y - scrollY;
  assert.ok(box.x >= padX, `${label} x=${box.x} < ${padX}`);
  assert.ok(box.x + box.w <= width - padX, `${label} right=${box.x + box.w} > ${width - padX}`);
  assert.ok(vy >= topPad, `${label} top=${vy} < ${topPad}`);
  assert.ok(vy + box.h <= height - bottomPad, `${label} bottom=${vy + box.h} > ${height - bottomPad}`);
}

test("round 480x480 layout keeps every page section inside the circular safe area without page bleed", () => {
  const layout = createWatchLayout({ width: 480, height: 480, isSquare: false });

  for (const [name, box] of [
    ["rangeButton", layout.rangeButton],
    ["refreshButton", layout.refreshButton],
    ["modeGroup", layout.modeGroup],
    ["metricLabel", layout.metricLabel],
    ["metricValue", layout.metricValue],
    ["metricCaption", layout.metricCaption],
    ["emptyMetricLabel", layout.emptyMetricLabel],
    ["emptyMetricValue", layout.emptyMetricValue],
    ["emptyMetricCaption", layout.emptyMetricCaption],
    ["limitsStatus", layout.limitsStatus],
  ]) {
    assertInsideCircle(box, 0, 222, name);
    assert.ok(box.y + box.h < 420, `${name} extends too close to bottom of page 1`);
  }

  assert.ok(layout.chartTitle.y >= 480, "chartTitle must not bleed into page 1");
  assert.ok(layout.chartTitle.w >= 260, "chartTitle must be wide enough for TOKEN TREND without ellipsis");

  for (const [name, box] of [
    ["chartTitle", layout.chartTitle],
    ["chartScale", layout.chartScale],
    ["chartCanvas", layout.chartCanvas],
    ["chartStart", layout.chartStart],
    ["chartEnd", layout.chartEnd],
  ]) {
    assertInsideCircle(box, 480, 222, name);
    assert.ok(box.y >= 480 && box.y + box.h <= 900, `${name} must stay cleanly on page 2`);
  }

  layout.chartLegend.forEach((item, index) => {
    assertInsideCircle(
      { x: item.dotX, y: item.labelY, w: item.labelX + item.labelW - item.dotX, h: item.labelH },
      480,
      222,
      `chartLegend[${index}]`,
    );
  });

  assert.ok(layout.rowsTitle.y >= 960, "rowsTitle must not bleed into page 2");
  assertInsideCircle(layout.rowsTitle, 960, 222, "rowsTitle");
});

test("square 390x450 layout keeps every page section inside safe margins", () => {
  const layout = createWatchLayout({ width: 390, height: 450, isSquare: true });

  for (const [name, box] of [
    ["rangeButton", layout.rangeButton],
    ["refreshButton", layout.refreshButton],
    ["modeGroup", layout.modeGroup],
    ["metricLabel", layout.metricLabel],
    ["metricValue", layout.metricValue],
    ["metricCaption", layout.metricCaption],
    ["limitsStatus", layout.limitsStatus],
  ]) {
    assertInsideSquare(box, 0, 390, 450, 20, 52, 50, name);
  }

  assert.ok(layout.chartTitle.y >= 450, "chartTitle must not bleed into page 1");
  for (const [name, box] of [
    ["chartTitle", layout.chartTitle],
    ["chartScale", layout.chartScale],
    ["chartCanvas", layout.chartCanvas],
    ["chartStart", layout.chartStart],
    ["chartEnd", layout.chartEnd],
  ]) {
    assertInsideSquare(box, 450, 390, 450, 20, 50, 50, name);
  }

  layout.chartLegend.forEach((item, index) => {
    assertInsideSquare(
      { x: item.dotX, y: item.labelY, w: item.labelX + item.labelW - item.dotX, h: item.labelH },
      450,
      390,
      450,
      20,
      50,
      50,
      `chartLegend[${index}]`,
    );
  });

  assert.ok(layout.rowsTitle.y >= 900, "rowsTitle must not bleed into page 2");
  assertInsideSquare(layout.rowsTitle, 900, 390, 450, 20, 50, 50, "rowsTitle");
});
