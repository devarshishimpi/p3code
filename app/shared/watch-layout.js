export function createWatchLayout({ width = 480, height = 480, isSquare = false } = {}) {
  const safeWidth = Number.isFinite(width) && width > 0 ? width : 480;
  const safeHeight = Number.isFinite(height) && height > 0 ? height : 480;

  if (isSquare) {
    const scaleX = safeWidth / 390;
    const scaleY = safeHeight / 450;
    const sx = (value) => Math.round(value * scaleX);
    const sy = (value) => Math.round(value * scaleY);
    const sf = (value) => Math.max(14, Math.round(value * Math.min(scaleX, scaleY)));
    const contentX = sx(24);
    const contentW = safeWidth - contentX * 2;
    const halfGap = sx(12);
    const buttonW = Math.floor((contentW - halfGap) / 2);
    const page2Y = safeHeight;
    const page3Y = safeHeight * 2;
    const chartCanvasW = contentW;
    const chartCanvasH = sy(132);
    const legendColW = Math.floor((contentW - sx(16)) / 2);
    return {
      width: safeWidth,
      height: safeHeight,
      isSquare: true,
      controlRadius: 12,
      activeRadius: 10,
      topBackdropHeight: sy(164),
      rangeButton: { x: contentX, y: sy(56), w: buttonW, h: sy(44), textSize: sf(22) },
      refreshButton: { x: contentX + contentW - buttonW, y: sy(56), w: buttonW, h: sy(44), textSize: sf(18) },
      modeGroup: { x: contentX, y: sy(112), w: contentW, h: sy(46), textSize: sf(21) },
      metricLabel: { x: contentX, y: sy(180), w: contentW, h: sy(28), textSize: sf(20) },
      metricValue: { x: contentX, y: sy(212), w: contentW, h: sy(76), textSize: sf(64) },
      metricCaption: { x: contentX, y: sy(296), w: contentW, h: sy(64), textSize: sf(18) },
      emptyMetricLabel: { x: contentX, y: sy(182), w: contentW, h: sy(28), textSize: sf(20) },
      emptyMetricValue: { x: contentX, y: sy(218), w: contentW, h: sy(44), textSize: sf(30) },
      emptyMetricCaption: { x: contentX, y: sy(270), w: contentW, h: sy(78), textSize: sf(18) },
      limitsStatus: { x: contentX, y: sy(164), w: contentW, h: sy(22), textSize: sf(15) },
      chartTitle: { x: contentX, y: page2Y + sy(54), w: contentW, h: sy(30), textSize: sf(21) },
      chartScale: { x: contentX, y: page2Y + sy(88), w: contentW, h: sy(26), textSize: sf(17) },
      chartLegend: Array.from({ length: 4 }, (_, index) => {
        const col = index % 2;
        const rowIndex = Math.floor(index / 2);
        const dotX = contentX + sx(4) + col * (legendColW + sx(16));
        const y = page2Y + sy(124) + rowIndex * sy(28);
        return {
          dotX,
          dotY: y + sy(7),
          dotSize: 12,
          labelX: dotX + sx(20),
          labelY: y,
          labelW: legendColW - sx(24),
          labelH: sy(26),
          textSize: sf(18),
        };
      }),
      chartCanvas: {
        x: contentX,
        y: page2Y + sy(188),
        w: chartCanvasW,
        h: chartCanvasH,
        topPad: sy(16),
        bottomPad: sy(14),
        gridCount: 4,
        strokeWidth: 3,
      },
      chartStart: { x: contentX, y: page2Y + sy(326), w: Math.floor(contentW * 0.48), h: sy(26), textSize: sf(17) },
      chartEnd: { x: contentX + Math.ceil(contentW * 0.52), y: page2Y + sy(326), w: Math.floor(contentW * 0.48), h: sy(26), textSize: sf(17) },
      rowsTitle: { x: contentX, y: page3Y + sy(54), w: contentW, h: sy(34), textSize: sf(22) },
      rowX: contentX,
      rowWidth: contentW,
      rowStartHasChart: page3Y + sy(100),
      rowStartNoChart: sy(390),
      rowStartLimits: sy(174),
      rowStartLimitsStatus: sy(192),
      rowTitleTextSize: sf(23),
      rowValueTextSize: sf(29),
      rowDetailTextSize: sf(20),
      rowBarHeight: 10,
      rowGap: sy(18),
      limitRowPadding: sy(16),
      modelRowPadding: sy(22),
      scrollStep: sy(72),
      minContentHeightWithChart: page2Y + safeHeight,
      bottomContentPad: sy(120),
    };
  }

  const scale = Math.min(safeWidth, safeHeight) / 480;
  const s = (value) => Math.round(value * scale);
  const sf = (value) => Math.max(14, Math.round(value * scale));
  const offsetX = Math.round((safeWidth - s(480)) / 2);
  const offsetY = Math.round((safeHeight - s(480)) / 2);
  const px = (value) => offsetX + s(value);
  const py = (value) => offsetY + s(value);
  const page2Y = safeHeight;
  const page3Y = safeHeight * 2;
  const legendOffsets = [84, 252];

  return {
    width: safeWidth,
    height: safeHeight,
    isSquare: false,
    controlRadius: 12,
    activeRadius: 10,
    topBackdropHeight: py(182),
    rangeButton: { x: px(102), y: py(68), w: s(130), h: s(46), textSize: sf(22) },
    refreshButton: { x: px(248), y: py(68), w: s(130), h: s(46), textSize: sf(18) },
    modeGroup: { x: px(60), y: py(128), w: s(360), h: s(48), textSize: sf(22) },
    metricLabel: { x: px(64), y: py(196), w: s(352), h: s(30), textSize: sf(21) },
    metricValue: { x: px(48), y: py(230), w: s(384), h: s(80), textSize: sf(72) },
    metricCaption: { x: px(80), y: py(318), w: s(320), h: s(62), textSize: sf(19) },
    emptyMetricLabel: { x: px(64), y: py(198), w: s(352), h: s(30), textSize: sf(21) },
    emptyMetricValue: { x: px(64), y: py(234), w: s(352), h: s(46), textSize: sf(32) },
    emptyMetricCaption: { x: px(78), y: py(288), w: s(324), h: s(80), textSize: sf(19) },
    limitsStatus: { x: px(84), y: py(182), w: s(312), h: s(22), textSize: sf(15) },
    chartTitle: { x: px(96), y: page2Y + py(74), w: s(288), h: s(32), textSize: sf(22) },
    chartScale: { x: px(76), y: page2Y + py(108), w: s(328), h: s(28), textSize: sf(18) },
    chartLegend: Array.from({ length: 4 }, (_, index) => {
      const dotX = px(legendOffsets[index % 2]);
      const y = page2Y + py(144) + Math.floor(index / 2) * s(30);
      return {
        dotX,
        dotY: y + s(8),
        dotSize: Math.max(10, s(12)),
        labelX: dotX + s(22),
        labelY: y,
        labelW: s(136),
        labelH: s(28),
        textSize: sf(19),
      };
    }),
    chartCanvas: {
      x: px(64),
      y: page2Y + py(210),
      w: s(352),
      h: s(134),
      topPad: s(16),
      bottomPad: s(14),
      gridCount: 4,
      strokeWidth: 3,
    },
    chartStart: { x: px(80), y: page2Y + py(350), w: s(148), h: s(28), textSize: sf(18) },
    chartEnd: { x: px(252), y: page2Y + py(350), w: s(148), h: s(28), textSize: sf(18) },
    rowsTitle: { x: px(96), y: page3Y + py(74), w: s(288), h: s(34), textSize: sf(24) },
    rowX: px(84),
    rowWidth: s(312),
    rowStartHasChart: page3Y + py(122),
    rowStartNoChart: py(410),
    rowStartLimits: py(194),
    rowStartLimitsStatus: py(210),
    rowTitleTextSize: sf(24),
    rowValueTextSize: sf(30),
    rowDetailTextSize: sf(20),
    rowBarHeight: Math.max(8, s(10)),
    rowGap: s(18),
    limitRowPadding: s(16),
    modelRowPadding: s(24),
    scrollStep: s(72),
    minContentHeightWithChart: page2Y + safeHeight,
    bottomContentPad: s(140),
  };
}
