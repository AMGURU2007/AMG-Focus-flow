/**
 * Pure grid math for Canva-style Widget Studio V2:
 * snap, bounds clamping, px <-> ratio conversions, and per-size cell grids.
 */
import { getWidgetSizeSpec } from './widgetSizeSpecs';

export const DEFAULT_ELEMENT_CELLS = {
  showTimer: { col: 0, row: 0 },
  showVoiceMic: { col: 4, row: 0 },
  showRing: { col: 0, row: 1 },
  showTasks: { col: 2, row: 1 },
  showSmiley: { col: 4, row: 2 },
  showStickyNote: { col: 0, row: 3 },
  showWishes: { col: 0, row: 4 },
};

export function getGridMetrics(sizeId, canvasW, canvasH) {
  const spec = getWidgetSizeSpec(sizeId);
  const w = Math.max(120, Number(canvasW) || spec.dims.width);
  const h = Math.max(60, Number(canvasH) || spec.previewHeight);
  const pad = Math.max(4, Math.min(12, spec.padding || 8));
  const innerW = Math.max(60, w - pad * 2);
  const innerH = Math.max(36, h - pad * 2);
  return {
    size: spec.id,
    cols: spec.cols,
    rows: spec.rows,
    pad,
    canvasW: w,
    canvasH: h,
    innerW,
    innerH,
    cellW: innerW / spec.cols,
    cellH: innerH / spec.rows,
  };
}

export function clampCell(col, row, cols, rows) {
  const c = Math.max(0, Math.min(cols - 1, Math.round(col)));
  const r = Math.max(0, Math.min(rows - 1, Math.round(row)));
  const inBounds = col >= 0 && col <= cols - 1 && row >= 0 && row <= rows - 1;
  return { col: c, row: r, inBounds };
}

export function cellToPx(col, row, metrics) {
  const clamped = clampCell(col, row, metrics.cols, metrics.rows);
  return {
    x: metrics.pad + clamped.col * metrics.cellW,
    y: metrics.pad + clamped.row * metrics.cellH,
  };
}

export function pxToCell(x, y, metrics) {
  const rawCol = (x - metrics.pad) / Math.max(1, metrics.cellW);
  const rawRow = (y - metrics.pad) / Math.max(1, metrics.cellH);
  return {
    rawCol,
    rawRow,
    col: Math.round(rawCol),
    row: Math.round(rawRow),
  };
}

export function pxToRatio(x, y, canvasW, canvasH) {
  const w = Math.max(1, Number(canvasW) || 1);
  const h = Math.max(1, Number(canvasH) || 1);
  return {
    x: Math.max(0, Math.min(1, Number((x / w).toFixed(4)))),
    y: Math.max(0, Math.min(1, Number((y / h).toFixed(4)))),
  };
}

export function ratioToPx(rx, ry, canvasW, canvasH) {
  const w = Math.max(1, Number(canvasW) || 1);
  const h = Math.max(1, Number(canvasH) || 1);
  return {
    x: (Number(rx) || 0) * w,
    y: (Number(ry) || 0) * h,
  };
}

export function evaluateDragPoint(rawX, rawY, metrics, itemW = 56, itemH = 26) {
  const cx = rawX + itemW / 2;
  const cy = rawY + itemH / 2;
  const inBounds =
    rawX >= 0 &&
    rawY >= 0 &&
    rawX + Math.min(itemW, metrics.canvasW * 0.45) <= metrics.canvasW &&
    rawY + Math.min(itemH, metrics.canvasH * 0.45) <= metrics.canvasH;

  const shouldRemove =
    cx < -10 || cx > metrics.canvasW + 10 || cy < -10 || cy > metrics.canvasH + 10;

  const { col, row } = pxToCell(rawX, rawY, metrics);
  const snapped = clampCell(col, row, metrics.cols, metrics.rows);
  const snappedPx = cellToPx(snapped.col, snapped.row, metrics);
  const maxX = Math.max(metrics.pad, metrics.canvasW - metrics.pad - Math.min(itemW, metrics.innerW * 0.7));
  const maxY = Math.max(metrics.pad, metrics.canvasH - metrics.pad - Math.min(itemH, metrics.innerH * 0.6));
  const clampedX = Math.max(metrics.pad, Math.min(maxX, snappedPx.x));
  const clampedY = Math.max(metrics.pad, Math.min(maxY, snappedPx.y));
  const ratio = pxToRatio(clampedX, clampedY, metrics.canvasW, metrics.canvasH);

  return {
    col: snapped.col,
    row: snapped.row,
    x: clampedX,
    y: clampedY,
    rx: ratio.x,
    ry: ratio.y,
    inBounds,
    shouldRemove,
  };
}

export function buildDefaultLayoutV2(sizeId = '4x3') {
  const spec = getWidgetSizeSpec(sizeId);
  const cells = {};
  Object.keys(DEFAULT_ELEMENT_CELLS).forEach((k) => {
    const def = DEFAULT_ELEMENT_CELLS[k];
    const c = clampCell(def.col, def.row, spec.cols, spec.rows);
    cells[k] = { col: c.col, row: c.row };
  });
  return { version: 2, sizeId: spec.id, cells };
}

export function parseLayoutV2(rawJson, fallbackSizeId = '4x3') {
  const base = buildDefaultLayoutV2(fallbackSizeId);
  if (!rawJson) return base;
  try {
    const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    if (!parsed || typeof parsed !== 'object') return base;
    const spec = getWidgetSizeSpec(parsed.sizeId || fallbackSizeId);
    const mergedCells = { ...base.cells };
    if (parsed.cells && typeof parsed.cells === 'object') {
      Object.keys(parsed.cells).forEach((k) => {
        const entry = parsed.cells[k];
        if (entry && Number.isFinite(Number(entry.col)) && Number.isFinite(Number(entry.row))) {
          const c = clampCell(Number(entry.col), Number(entry.row), spec.cols, spec.rows);
          mergedCells[k] = { col: c.col, row: c.row };
        }
      });
    }
    return { version: 2, sizeId: spec.id, cells: mergedCells };
  } catch {
    return base;
  }
}
