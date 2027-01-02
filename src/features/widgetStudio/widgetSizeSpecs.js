/**
 * Single source of truth for widget dimensions, icon dp, padding, corner radius,
 * grid cell counts, and photo crop targets.
 * Consumed by both FocusDashboardWidget.js and Widget Studio V2 so preview == home screen.
 */
export const WIDGET_SIZE_SPECS = {
  '2x1': {
    id: '2x1',
    label: '2×1 Pill',
    shape: 'pill_oneui',
    provider: 'FocusWidgetPill',
    dims: { width: 180, height: 72 },
    previewHeight: 82,
    aspect: [2, 1],
    targetPx: { width: 480, height: 240 },
    cols: 4,
    rows: 1,
    padding: 8,
    cornerRadius: 999,
    iconDp: 16,
    actionBtnDp: 24,
    singleLine: true,
    wishBanner: null,
  },
  '4x2': {
    id: '4x2',
    label: '4×2 Compact',
    shape: 'compact_4x2',
    provider: 'FocusWidgetCompact',
    dims: { width: 300, height: 145 },
    previewHeight: 152,
    aspect: [2, 1],
    targetPx: { width: 720, height: 360 },
    cols: 6,
    rows: 3,
    padding: 10,
    cornerRadius: 22,
    iconDp: 20,
    actionBtnDp: 26,
    smileyDp: 32,
    ringDp: 34,
    singleLine: false,
    wishBanner: {
      minHeight: 28,
      flexShrink: 0,
      maxLines: 2,
      insetH: 6,
      padH: 10,
      padV: 4,
      borderRadius: 10,
    },
  },
  '4x3': {
    id: '4x3',
    label: '4×3 Full',
    shape: 'card_4x3',
    provider: 'FocusWidgetFull',
    dims: { width: 320, height: 235 },
    previewHeight: 224,
    aspect: [4, 3],
    targetPx: { width: 720, height: 540 },
    cols: 6,
    rows: 5,
    padding: 10,
    cornerRadius: 24,
    iconDp: 20,
    actionBtnDp: 26,
    smileyDp: 42,
    ringDp: 44,
    singleLine: false,
    wishBanner: {
      minHeight: 26,
      flexShrink: 0,
      maxLines: 2,
      insetH: 4,
      padH: 10,
      padV: 4,
      borderRadius: 12,
    },
  },
  '2x2': {
    id: '2x2',
    label: '2×2 Sticky',
    shape: 'square_2x2',
    provider: 'StickyNoteWidget',
    dims: { width: 180, height: 180 },
    previewHeight: 170,
    aspect: [1, 1],
    targetPx: { width: 480, height: 480 },
    cols: 4,
    rows: 4,
    padding: 10,
    cornerRadius: 20,
    iconDp: 20,
    actionBtnDp: 24,
    singleLine: false,
    wishBanner: null,
  },
};

export const WIDGET_SIZE_LIST = [
  WIDGET_SIZE_SPECS['2x1'],
  WIDGET_SIZE_SPECS['4x2'],
  WIDGET_SIZE_SPECS['4x3'],
  WIDGET_SIZE_SPECS['2x2'],
];

export function getWidgetSizeSpec(sizeOrShapeOrProvider = '4x3') {
  const key = String(sizeOrShapeOrProvider || '4x3').toLowerCase();
  if (key === '2x1' || key === 'pill_oneui' || key === 'focuswidgetpill') {
    return WIDGET_SIZE_SPECS['2x1'];
  }
  if (key === '4x2' || key === 'compact_4x2' || key === 'focuswidgetcompact') {
    return WIDGET_SIZE_SPECS['4x2'];
  }
  if (key === '2x2' || key === 'square_2x2' || key === 'stickynotewidget') {
    return WIDGET_SIZE_SPECS['2x2'];
  }
  return WIDGET_SIZE_SPECS['4x3'];
}

export function computeSafeCornerPadding(cornerRadius = 24, basePad = 10) {
  const r = Number(cornerRadius) || 0;
  if (r >= 999) return basePad;
  return Math.max(basePad, Math.round(r * 0.44));
}
