/**
 * Shared Realistic Paper Sticky Note Presets
 * Used across StickyNoteWidget (Android home screen), StickyNotesScreen,
 * QuickAddModalScreen, WidgetStudioScreen, and StickyNotesBoard.
 */

export const STICKY_PAPER_STYLES = [
  { id: 'curled', label: 'Classic Curled Corner', short: 'Curled', icon: 'document-outline' },
  { id: 'pushpin', label: 'Pushpin Note', short: 'Pushpin', icon: 'pin-outline' },
  { id: 'paperclip', label: 'Paperclip Note', short: 'Paperclip', icon: 'attach-outline' },
  { id: 'torn', label: 'Torn Paper', short: 'Torn', icon: 'cut-outline' },
  { id: 'rounded', label: 'Rounded Card', short: 'Rounded', icon: 'square-outline' },
  { id: 'lined', label: 'Lined Notepad', short: 'Lined', icon: 'reorder-four-outline' },
];

export const STICKY_PAPER_COLORS = [
  { key: 'yellow', name: 'Sunny Yellow', hex: '#FEF08A', ink: '#422006', fold: '#EAB308', edge: '#FDE047' },
  { key: 'sky', name: 'Sky Blue', hex: '#BAE6FD', ink: '#0C4A6E', fold: '#38BDF8', edge: '#7DD3FC' },
  { key: 'mint', name: 'Mint Green', hex: '#BBF7D0', ink: '#064E3B', fold: '#34D399', edge: '#86EFAC' },
  { key: 'pink', name: 'Soft Pink', hex: '#FBCFE8', ink: '#831843', fold: '#F472B6', edge: '#F9A8D4' },
  { key: 'lavender', name: 'Lavender', hex: '#E9D5FF', ink: '#4C1D95', fold: '#A855F7', edge: '#D8B4FE' },
  { key: 'kraft', name: 'Kraft Beige', hex: '#E7D3B3', ink: '#451A03', fold: '#C2A278', edge: '#D6BFA0' },
];

export const STICKY_FONT_SIZES = [
  { id: 'small', label: 'Small', scale: 0.9 },
  { id: 'medium', label: 'Medium', scale: 1.0 },
  { id: 'large', label: 'Large', scale: 1.16 },
];

export const STICKY_FONT_STYLES = [
  { id: 'clean', label: 'Clean' },
  { id: 'handwritten', label: 'Handwritten' },
];

export function getPaperColorMeta(hex) {
  const clean = String(hex || '').trim().slice(0, 7).toUpperCase();
  return (
    STICKY_PAPER_COLORS.find((c) => c.hex.toUpperCase() === clean) ||
    STICKY_PAPER_COLORS[0]
  );
}

export function getPaperFontScale(fontSize = 'medium') {
  const normalized = fontSize === 'compact' ? 'small' : fontSize;
  return (
    STICKY_FONT_SIZES.find((s) => s.id === normalized)?.scale || 1.0
  );
}
