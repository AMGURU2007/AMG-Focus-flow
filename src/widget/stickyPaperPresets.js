/**
 * Shared v4.0 Sticky Note Formats & High-Contrast Paper Palettes
 * Designed for razor-sharp readability OUTSIDE the app on light AND dark/moon wallpapers.
 */

export const STICKY_PAPER_STYLES = [
  { id: 'executive', label: 'Executive Banded', short: 'Executive', icon: 'albums-outline' },
  { id: 'index_card', label: 'Taped Index Card', short: 'Index', icon: 'reader-outline' },
  { id: 'polaroid', label: 'Polaroid Frame', short: 'Polaroid', icon: 'image-outline' },
  { id: 'dark_slate', label: 'Dark Slate Night', short: 'Dark Slate', icon: 'moon-outline' },
  { id: 'pushpin', label: 'Corkboard Pushpin', short: 'Pushpin', icon: 'pin-outline' },
  // Legacy aliases kept for older saved notes
  { id: 'curled', label: 'Curled Classic', short: 'Curled', icon: 'document-outline' },
  { id: 'paperclip', label: 'Paperclip Note', short: 'Clip', icon: 'attach-outline' },
  { id: 'lined', label: 'Lined Notepad', short: 'Lined', icon: 'reorder-four-outline' },
];

export const STICKY_PAPER_COLORS = [
  { key: 'yellow', name: 'Butter Cream', hex: '#FEF3C7', band: '#D97706', ink: '#451A03', fold: '#F59E0B', edge: '#FDE68A' },
  { key: 'sky', name: 'Ice Sky', hex: '#E0F2FE', band: '#0284C7', ink: '#0C4A6E', fold: '#38BDF8', edge: '#BAE6FD' },
  { key: 'mint', name: 'Fresh Mint', hex: '#DCFCE7', band: '#059669', ink: '#064E3B', fold: '#34D399', edge: '#BBF7D0' },
  { key: 'pink', name: 'Blush Rose', hex: '#FCE7F3', band: '#DB2777', ink: '#831843', fold: '#F472B6', edge: '#FBCFE8' },
  { key: 'lavender', name: 'Soft Lilac', hex: '#EDE9FE', band: '#7C3AED', ink: '#3B0764', fold: '#A855F7', edge: '#DDD6FE' },
  { key: 'ivory', name: 'Warm Ivory', hex: '#FFFDF7', band: '#FF5A36', ink: '#1E293B', fold: '#FDBA74', edge: '#F1EFEA' },
];

export const STICKY_FONT_SIZES = [
  { id: 'small', label: 'Small', scale: 0.92 },
  { id: 'medium', label: 'Medium', scale: 1.0 },
  { id: 'large', label: 'Large', scale: 1.15 },
];

export const STICKY_FONT_STYLES = [
  { id: 'clean', label: 'Clean' },
  { id: 'handwritten', label: 'Handwritten' },
];

const LEGACY_HEX_MAP = {
  '#FEF08A': STICKY_PAPER_COLORS[0],
  '#BAE6FD': STICKY_PAPER_COLORS[1],
  '#BBF7D0': STICKY_PAPER_COLORS[2],
  '#FBCFE8': STICKY_PAPER_COLORS[3],
  '#E9D5FF': STICKY_PAPER_COLORS[4],
  '#E7D3B3': STICKY_PAPER_COLORS[5],
};

export function getPaperColorMeta(hex) {
  const clean = String(hex || '').trim().slice(0, 7).toUpperCase();
  return (
    STICKY_PAPER_COLORS.find((c) => c.hex.toUpperCase() === clean) ||
    LEGACY_HEX_MAP[clean] ||
    STICKY_PAPER_COLORS[0]
  );
}

export function getPaperFontScale(fontSize = 'medium') {
  const normalized = fontSize === 'compact' ? 'small' : fontSize;
  return STICKY_FONT_SIZES.find((s) => s.id === normalized)?.scale || 1.0;
}
