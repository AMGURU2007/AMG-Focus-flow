import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { getPaperColorMeta, getPaperFontScale } from './stickyPaperPresets';

// Default to crisp SOLID opaque paper so moon/busy wallpapers never muddy sticky notes!
const ALPHA_MAP = {
  solid: 'FF',
  frosted: 'F2',
  glass: 'DC',
};

const ROUNDNESS_MAP = {
  sharp: 8,
  rounded: 16,
  pill: 22,
};

function withAlpha(hex = '#FEF08A', transparency = 'solid') {
  const clean = String(hex || '#FEF08A').trim();
  const base6 = /^#[0-9A-Fa-f]{6}/.test(clean) ? clean.slice(0, 7) : '#FEF08A';
  const alpha = ALPHA_MAP[transparency] || 'FF';
  return `${base6}${alpha}`;
}

function parseChecklistLine(raw = '') {
  const trimmed = String(raw || '').trim();
  if (/^\[[xX]\]\s*/.test(trimmed)) {
    return { checked: true, text: trimmed.replace(/^\[[xX]\]\s*/, '') };
  }
  if (/^✓\s*/.test(trimmed)) {
    return { checked: true, text: trimmed.replace(/^✓\s*/, '') };
  }
  if (/^\[\s\]\s*/.test(trimmed)) {
    return { checked: false, text: trimmed.replace(/^\[\s\]\s*/, '') };
  }
  return { checked: false, text: trimmed };
}

function buildPushpinSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
    <ellipse cx="14.5" cy="24" rx="6" ry="2.2" fill="rgba(15,23,42,0.28)" />
    <path d="M12.7 13 L15.3 13 L14.4 23.5 L13.6 23.5 Z" fill="#475569" />
    <circle cx="14" cy="9.5" r="7" fill="#DC2626" />
    <circle cx="14" cy="9.5" r="5.4" fill="#EF4444" />
    <ellipse cx="11.6" cy="7.2" rx="2.1" ry="1.4" fill="rgba(255,255,255,0.68)" transform="rotate(-24 11.6 7.2)" />
  </svg>`;
}

function buildMaskingTapeSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="76" height="16" viewBox="0 0 76 16">
    <rect x="2" y="1" width="72" height="14" rx="2" fill="rgba(255,255,255,0.62)" stroke="rgba(15,23,42,0.12)" stroke-width="1" />
    <line x1="8" y1="4" x2="68" y2="4" stroke="rgba(255,255,255,0.55)" stroke-width="1" />
  </svg>`;
}

function buildPaperclipSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
    <path d="M15.5 6.5 L8.8 13.2 C7.6 14.4 7.6 16.4 8.8 17.6 C10 18.8 12 18.8 13.2 17.6 L19.2 11.6 C21 9.8 21 6.8 19.2 5 C17.4 3.2 14.4 3.2 12.6 5 L6 11.6" stroke="#334155" stroke-width="2.4" stroke-linecap="round" fill="none" />
  </svg>`;
}

function buildCurledCornerSvg(foldHex = '#D97706') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
    <polygon points="0,28 28,0 28,28" fill="rgba(15,23,42,0.22)" />
    <polygon points="0,28 0,4 24,28" fill="${foldHex}" />
    <line x1="0" y1="4" x2="24" y2="28" stroke="rgba(255,255,255,0.5)" stroke-width="1.2" />
  </svg>`;
}

function buildTornEdgeSvg(colorHex = '#FEF08A') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="9" viewBox="0 0 200 9" preserveAspectRatio="none">
    <polygon points="0,9 0,3 12,0 24,5 36,1 50,6 64,1 78,5 92,0 106,6 120,1 134,5 148,0 162,6 176,1 188,5 200,2 200,9" fill="${colorHex}" />
  </svg>`;
}

function buildLinedRuleSvg(inkHex = '#422006') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="1" viewBox="0 0 200 1" preserveAspectRatio="none">
    <line x1="0" y1="0.5" x2="200" y2="0.5" stroke="${inkHex}" stroke-opacity="0.2" stroke-width="1" />
  </svg>`;
}

export function StickyNoteWidget({
  note,
  isDark = false,
  stickyStyle = null,
  widgetWidth = 0,
  widgetHeight = 0,
}) {
  const styleCfg = stickyStyle || {};
  const paperStyle = note?.paper_style || styleCfg.paperStyle || 'pushpin';
  const sizePreset = note?.size_preset || styleCfg.sizePreset || 'small_2x2';
  const presetFontMap = {
    small_2x2: 'small',
    medium_3x2: 'medium',
    large_4x2: 'large',
  };
  const fontSizeId = note?.font_size || presetFontMap[sizePreset] || styleCfg.size || 'medium';
  const fontStyleId = note?.font_style || styleCfg.fontStyle || 'handwritten';
  const sizeScale = getPaperFontScale(fontSizeId);
  const weight = fontStyleId === 'clean' ? 'normal' : 'bold';
  const fontFamily = fontStyleId === 'handwritten' ? 'serif' : 'sans-serif';
  // Enforce solid crisp paper unless user explicitly picked glass
  const transparency = styleCfg.transparency === 'glass' ? 'glass' : 'solid';
  const roundness =
    paperStyle === 'torn'
      ? 6
      : paperStyle === 'rounded'
        ? 22
        : ROUNDNESS_MAP[styleCfg.roundness] || 14;

  const baseColor = note?.color || styleCfg.color || (isDark ? '#FEF08A' : '#FEF08A');
  const colorMeta = getPaperColorMeta(baseColor);
  const bg = withAlpha(baseColor, transparency);
  const ink = colorMeta.ink || '#422006';
  const foldColor = colorMeta.fold || '#EAB308';
  const edgeShadow = colorMeta.edge || 'rgba(15, 23, 42, 0.24)';

  const w = Number(widgetWidth) || 0;
  const h = Number(widgetHeight) || 0;
  const isCompact = (w > 0 && w < 220) || (h > 0 && h < 190);

  const renderTopHeaderDecor = () => {
    if (paperStyle === 'torn') {
      return (
        <FlexWidget style={{ width: 'match_parent', marginBottom: 4 }}>
          <SvgWidget svg={buildTornEdgeSvg(edgeShadow)} style={{ width: 'match_parent', height: 7 }} />
        </FlexWidget>
      );
    }
    if (paperStyle === 'pushpin') {
      return (
        <FlexWidget style={{ width: 'match_parent', alignItems: 'center', marginTop: -4, marginBottom: 2 }}>
          <SvgWidget svg={buildPushpinSvg()} style={{ width: 24, height: 24 }} />
        </FlexWidget>
      );
    }
    return (
      <FlexWidget style={{ width: 'match_parent', alignItems: 'center', marginTop: -5, marginBottom: 3 }}>
        <SvgWidget svg={buildMaskingTapeSvg()} style={{ width: 72, height: 14 }} />
      </FlexWidget>
    );
  };

  /* Empty State — Crisp, inviting realistic paper card with pin & quick write pill */
  if (!note) {
    return (
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'amgfocusflow://quick/sticky' }}
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: bg,
          borderRadius: roundness,
          padding: 12,
          flexDirection: 'column',
          justifyContent: 'space-between',
          borderWidth: 1,
          borderColor: 'rgba(15, 23, 42, 0.14)',
        }}
      >
        {renderTopHeaderDecor()}

        <FlexWidget style={{ width: 'match_parent', flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <TextWidget
            text="STICKY NOTE"
            style={{
              fontSize: 9.5,
              fontWeight: 'bold',
              color: ink,
              marginBottom: 5,
            }}
          />
          <SvgWidget svg={buildLinedRuleSvg(ink)} style={{ width: 'match_parent', height: 1 }} />
          <TextWidget
            text="Tap to pin a quick thought, formula, or checklist"
            maxLines={3}
            style={{
              fontSize: Math.round(11.5 * sizeScale),
              fontWeight: weight,
              fontFamily,
              color: ink,
              textAlign: 'center',
              marginTop: 7,
              marginBottom: 7,
            }}
          />
          <SvgWidget svg={buildLinedRuleSvg(ink)} style={{ width: 'match_parent', height: 1 }} />
        </FlexWidget>

        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: 6,
          }}
        >
          <FlexWidget
            style={{
              backgroundColor: ink,
              borderRadius: 999,
              paddingHorizontal: 10,
              paddingVertical: 4,
            }}
          >
            <TextWidget text="+ Write Note" style={{ fontSize: 9, fontWeight: 'bold', color: baseColor }} />
          </FlexWidget>
          <SvgWidget svg={buildCurledCornerSvg(foldColor)} style={{ width: 22, height: 22 }} />
        </FlexWidget>
      </FlexWidget>
    );
  }

  const isDone = Number(note.is_done) === 1;
  const rawLines = String(note.content || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const displayLines = rawLines.length > 0 ? rawLines.slice(0, isCompact ? 4 : 6) : ['Tap + Edit to add text'];

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: bg,
        borderRadius: roundness,
        padding: isCompact ? 11 : 13,
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderWidth: 1,
        borderColor: 'rgba(15, 23, 42, 0.14)',
      }}
    >
      {renderTopHeaderDecor()}

      {/* Header Row: Tag / Paperclip + Master Done Box */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 5,
        }}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
          {paperStyle === 'paperclip' ? (
            <SvgWidget svg={buildPaperclipSvg()} style={{ width: 15, height: 15 }} />
          ) : null}
          <TextWidget
            text={paperStyle === 'lined' ? 'NOTEPAD' : 'PINNED NOTE'}
            style={{
              fontSize: 8.5,
              fontWeight: 'bold',
              color: ink,
              marginLeft: paperStyle === 'paperclip' ? 4 : 0,
            }}
          />
        </FlexWidget>
        <FlexWidget
          clickAction="TOGGLE_STICKY_DONE"
          clickActionData={{ noteId: note.id }}
          style={{
            width: 18,
            height: 18,
            borderRadius: 5,
            borderWidth: 1.6,
            borderColor: ink,
            backgroundColor: isDone ? ink : 'rgba(0, 0, 0, 0)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {isDone ? <TextWidget text="✓" style={{ fontSize: 10, color: baseColor }} /> : null}
        </FlexWidget>
      </FlexWidget>

      {/* Body with Ruled Lines & Interactive Checkboxes */}
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'amgfocusflow://quick/sticky' }}
        style={{
          flex: 1,
          width: 'match_parent',
          flexDirection: 'column',
          justifyContent: 'flex-start',
        }}
      >
        <SvgWidget svg={buildLinedRuleSvg(ink)} style={{ width: 'match_parent', height: 1 }} />
        {displayLines.map((line, i) => {
          const parsed = parseChecklistLine(line);
          return (
            <FlexWidget key={`sn-row-${i}`} style={{ width: 'match_parent', flexDirection: 'column' }}>
              <FlexWidget
                clickAction="TOGGLE_STICKY_LINE"
                clickActionData={{ noteId: note.id, lineIndex: i }}
                style={{
                  width: 'match_parent',
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: isCompact ? 2.5 : 3.5,
                }}
              >
                <FlexWidget
                  style={{
                    width: 13,
                    height: 13,
                    borderRadius: 3.5,
                    borderWidth: 1.4,
                    borderColor: ink,
                    backgroundColor: parsed.checked ? ink : 'rgba(0, 0, 0, 0)',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginRight: 6,
                  }}
                >
                  {parsed.checked ? (
                    <TextWidget text="✓" style={{ fontSize: 8, color: baseColor }} />
                  ) : null}
                </FlexWidget>
                <TextWidget
                  text={parsed.text || line}
                  maxLines={rawLines.length === 1 ? 4 : 1}
                  style={{
                    fontSize: Math.round((rawLines.length === 1 ? 12.5 : 11) * sizeScale),
                    fontWeight: weight,
                    fontFamily,
                    color: ink,
                    flex: 1,
                  }}
                />
              </FlexWidget>
              <SvgWidget svg={buildLinedRuleSvg(ink)} style={{ width: 'match_parent', height: 1 }} />
            </FlexWidget>
          );
        })}
      </FlexWidget>

      {/* Footer: Edit Pill + Bold Curled Paper Corner */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: 5,
        }}
      >
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'amgfocusflow://quick/sticky' }}
          style={{
            backgroundColor: ink,
            borderRadius: 999,
            paddingHorizontal: 9,
            paddingVertical: 3.5,
          }}
        >
          <TextWidget text="+ Edit" style={{ fontSize: 8.5, fontWeight: 'bold', color: baseColor }} />
        </FlexWidget>
        <SvgWidget svg={buildCurledCornerSvg(foldColor)} style={{ width: 22, height: 22 }} />
      </FlexWidget>
    </FlexWidget>
  );
}
