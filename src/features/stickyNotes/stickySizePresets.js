/**
 * Canonical Sticky Note size presets & corner-shape presets.
 * Shared by StickyStylePopup, StickyNotesBoard, StickyNotesScreen,
 * StudioV2Screen, and StickyNoteWidget.
 */
export const STICKY_SIZE_PRESETS = [
  { id: 'small_2x2', label: 'Small 2×2', short: '2×2', cells: [2, 2], width: 190, height: 124, fontSize: 'small' },
  { id: 'medium_3x2', label: 'Medium 3×2', short: '3×2', cells: [3, 2], width: 260, height: 158, fontSize: 'medium' },
  { id: 'large_4x2', label: 'Large 4×2', short: '4×2', cells: [4, 2], width: 320, height: 196, fontSize: 'large' },
];

export const STICKY_SHAPE_PRESETS = [
  { id: 'rounded', label: 'Rounded', radius: 18 },
  { id: 'crisp', label: 'Crisp Card', radius: 10 },
  { id: 'pill', label: 'Soft Curve', radius: 24 },
];

export function getStickySizePreset(id = 'small_2x2') {
  const key = String(id || 'small_2x2').toLowerCase();
  return STICKY_SIZE_PRESETS.find((s) => s.id === key) || STICKY_SIZE_PRESETS[0];
}

export function getStickyShapeRadius(roundness = 'rounded', fallback = 18) {
  const key = String(roundness || 'rounded').toLowerCase();
  const match = STICKY_SHAPE_PRESETS.find((s) => s.id === key);
  return match ? match.radius : fallback;
}
