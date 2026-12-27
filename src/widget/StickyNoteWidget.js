import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { getPaperColorMeta, getPaperFontScale } from './stickyPaperPresets';

const ALPHA_MAP = {
  solid: 'FF',
  frosted: 'E6',
  glass: 'C4',
};

const ROUNDNESS_MAP = {
  sharp: 10,
  rounded: 18,
  pill: 26,
};

function withAlpha(hex = '#FEF08A', transparency = 'frosted') {
  const clean = String(hex || '#FEF08A').trim();
  const base6 = /^#[0-9A-Fa-f]{6}/.test(clean) ? clean.slice(0, 7) : '#FEF08A';
  const alpha = ALPHA_MAP[transparency] || ALPHA_MAP.frosted;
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
  return `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24">
    <ellipse cx="12.5" cy="19.5" rx="4.5" ry="1.8" fill="rgba(0,0,0,0.22)" />
    <path d="M11 11 L13 11 L12.3 19.5 L11.7 19.5 Z" fill="#64748B" />
    <circle cx="12" cy="8.5" r="5.5" fill="#EF4444" />
    <circle cx="10.2" cy="6.8" r="1.8" fill="rgba(255,255,255,0.55)" />
  </svg>`;
}

function buildPaperclipSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24">
    <path d="M8.5 14.5 L14.5 8.5 C16.2 6.8 18.8 6.8 20.5 8.5 C22.2 10.2 22.2 12.8 20.5 14.5 L11.5 23.5 C8.8 26.2 4.5 26.2 1.8 23.5" stroke="none" fill="none" />
    <path d="M15.5 6.5 L8.8 13.2 C7.6 14.4 7.6 16.4 8.8 17.6 C10 18.8 12 18.8 13.2 17.6 L19.2 11.6 C21 9.8 21 6.8 19.2 5 C17.4 3.2 14.4 3.2 12.6 5 L6 11.6" stroke="#64748B" stroke-width="2.1" stroke-linecap="round" fill="none" />
  </svg>`;
}

function buildCurledCornerSvg(foldHex = '#EAB308') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22">
    <polygon points="0,22 22,0 22,22" fill="rgba(0,0,0,0.16)" />
    <polygon points="0,22 0,4 18,22" fill="${foldHex}" />
  </svg>`;
}

function buildTornEdgeSvg(colorHex = '#FEF08A') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="8" viewBox="0 0 180 8" preserveAspectRatio="none">
    <polygon points="0,8 0,3 10,0 20,5 30,1 42,6 54,1 66,5 78,0 90,6 102,1 114,5 126,0 138,6 150,2 162,5 172,1 180,4 180,8" fill="${colorHex}" />
  </svg>`;
}

function buildLinedRuleSvg(inkHex = '#422006') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="1" viewBox="0 0 180 1" preserveAspectRatio="none">
    <line x1="0" y1="0.5" x2="180" y2="0.5" stroke="${inkHex}" stroke-opacity="0.16" stroke-width="1" />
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
  const paperStyle = note?.paper_style || styleCfg.paperStyle || 'curled';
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
  const transparency = styleCfg.transparency || 'solid';
  const roundness =
    paperStyle === 'torn'
      ? 6
      : paperStyle === 'rounded'
        ? 24
        : ROUNDNESS_MAP[styleCfg.roundness] || ROUNDNESS_MAP.rounded;

  const w = Number(widgetWidth) || 0;
  const h = Number(widgetHeight) || 0;
  const isSmall =
    sizePreset === 'small_2x2' && w < 230
      ? true
      : sizePreset === 'medium_3x2' || sizePreset === 'large_4x2'
        ? false
        : (w > 0 && w < 210) || (h > 0 && h < 180);

  if (!note) {
    const emptyBase = styleCfg.color || (isDark ? '#1E2128' : '#FEF08A');
    const colorMeta = getPaperColorMeta(emptyBase);
    const emptyBg = withAlpha(emptyBase, transparency);
    const emptyInk = colorMeta.ink || (isDark ? '#E2E8F0' : '#422006');
    return (
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'amgfocusflow://quick/sticky' }}
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: emptyBg,
          borderRadius: roundness,
          padding: isSmall ? 10 : 14,
          justifyContent: 'center',
          alignItems: 'center',
          borderWidth: 1,
          borderColor: 'rgba(15, 23, 42, 0.12)',
        }}
      >
        <SvgWidget svg={buildPushpinSvg()} style={{ width: 20, height: 20 }} />
        <TextWidget
          text="STICKY NOTE"
          style={{
            fontSize: Math.round(9.5 * sizeScale),
            fontWeight: 'bold',
            color: emptyInk,
            marginTop: 4,
            marginBottom: 4,
          }}
        />
        <TextWidget
          text="Tap to write & pin a note"
          maxLines={2}
          style={{
            fontSize: Math.round(11 * sizeScale),
            fontWeight: weight,
            fontFamily,
            color: emptyInk,
            textAlign: 'center',
          }}
        />
      </FlexWidget>
    );
  }

  const baseColor = note.color || styleCfg.color || '#FEF08A';
  const colorMeta = getPaperColorMeta(baseColor);
  const bg = withAlpha(baseColor, transparency);
  const ink = colorMeta.ink;
  const foldColor = colorMeta.fold;
  const isDone = Number(note.is_done) === 1;
  const rawLines = String(note.content || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  /* ==================== Top Paper Decoration ==================== */
  const renderTopDecoration = () => {
    if (paperStyle === 'torn') {
      return (
        <FlexWidget style={{ width: 'match_parent', marginBottom: 2 }}>
          <SvgWidget svg={buildTornEdgeSvg(colorMeta.edge)} style={{ width: 'match_parent', height: 6 }} />
        </FlexWidget>
      );
    }
    if (paperStyle === 'pushpin') {
      return (
        <FlexWidget style={{ width: 'match_parent', alignItems: 'center', marginBottom: -2 }}>
          <SvgWidget svg={buildPushpinSvg()} style={{ width: 18, height: 18 }} />
        </FlexWidget>
      );
    }
    return null;
  };

  /* ==================== Small Mode (~2x2) ==================== */
  if (isSmall) {
    const titleLine = rawLines[0] || 'Sticky Note';
    const previewLines = rawLines.length > 1 ? rawLines.slice(1, 3) : [];

    return (
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'amgfocusflow://quick/sticky' }}
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: bg,
          borderRadius: roundness,
          padding: 10,
          flexDirection: 'column',
          justifyContent: 'space-between',
          borderWidth: 1,
          borderColor: 'rgba(15, 23, 42, 0.12)',
        }}
      >
        {renderTopDecoration()}

        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 4,
          }}
        >
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            {paperStyle === 'paperclip' ? (
              <SvgWidget svg={buildPaperclipSvg()} style={{ width: 14, height: 14 }} />
            ) : null}
            <TextWidget
              text={paperStyle === 'lined' ? 'NOTEPAD' : 'NOTE'}
              style={{ fontSize: 8, fontWeight: 'bold', color: ink, marginLeft: paperStyle === 'paperclip' ? 3 : 0 }}
            />
          </FlexWidget>
          <FlexWidget
            clickAction="TOGGLE_STICKY_DONE"
            clickActionData={{ noteId: note.id }}
            style={{
              width: 16,
              height: 16,
              borderRadius: 4,
              borderWidth: 1.5,
              borderColor: ink,
              backgroundColor: isDone ? ink : 'rgba(0, 0, 0, 0)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isDone ? <TextWidget text="✓" style={{ fontSize: 9, color: baseColor }} /> : null}
          </FlexWidget>
        </FlexWidget>

        <FlexWidget style={{ flex: 1, width: 'match_parent', justifyContent: 'flex-start' }}>
          <TextWidget
            text={parseChecklistLine(titleLine).text || titleLine}
            maxLines={previewLines.length > 0 ? 1 : 3}
            style={{
              fontSize: Math.round(11.5 * sizeScale),
              fontWeight: 'bold',
              fontFamily,
              color: ink,
              marginBottom: 2,
            }}
          />
          {paperStyle === 'lined' ? (
            <SvgWidget svg={buildLinedRuleSvg(ink)} style={{ width: 'match_parent', height: 1 }} />
          ) : null}
          {previewLines.map((ln, idx) => {
            const parsed = parseChecklistLine(ln);
            return (
              <FlexWidget key={`sm-ln-${idx}`} style={{ width: 'match_parent', marginTop: 1 }}>
                <TextWidget
                  text={parsed.checked ? `✓ ${parsed.text}` : `• ${parsed.text}`}
                  maxLines={1}
                  style={{
                    fontSize: Math.round(9.5 * sizeScale),
                    fontWeight: weight,
                    fontFamily,
                    color: ink,
                  }}
                />
                {paperStyle === 'lined' ? (
                  <SvgWidget svg={buildLinedRuleSvg(ink)} style={{ width: 'match_parent', height: 1 }} />
                ) : null}
              </FlexWidget>
            );
          })}
        </FlexWidget>

        {paperStyle === 'curled' ? (
          <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'flex-end', marginBottom: -10, marginRight: -10 }}>
            <SvgWidget svg={buildCurledCornerSvg(foldColor)} style={{ width: 18, height: 18 }} />
          </FlexWidget>
        ) : null}
      </FlexWidget>
    );
  }

  /* ==================== Medium / Large Mode (~3x2 / 4x2) ==================== */
  const checklistLines = rawLines.length > 0 ? rawLines.slice(0, 6) : ['Empty sticky note'];

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: bg,
        borderRadius: roundness,
        padding: 12,
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderWidth: 1,
        borderColor: 'rgba(15, 23, 42, 0.12)',
      }}
    >
      {renderTopDecoration()}

      {/* Top Strip: Badge / Paperclip + Master Done Toggle */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 6,
        }}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
          {paperStyle === 'paperclip' ? (
            <SvgWidget svg={buildPaperclipSvg()} style={{ width: 16, height: 16 }} />
          ) : null}
          <TextWidget
            text={paperStyle === 'lined' ? 'LINED NOTEPAD' : 'STICKY NOTE'}
            style={{
              fontSize: 9.5,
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
            borderWidth: 1.5,
            borderColor: ink,
            backgroundColor: isDone ? ink : 'rgba(0, 0, 0, 0)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {isDone ? <TextWidget text="✓" style={{ fontSize: 10, color: baseColor }} /> : null}
        </FlexWidget>
      </FlexWidget>

      {/* Interactive Checklist Body */}
      <FlexWidget
        style={{
          flex: 1,
          width: 'match_parent',
          flexDirection: 'column',
          justifyContent: 'flex-start',
        }}
      >
        {checklistLines.map((line, i) => {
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
                  paddingVertical: 2,
                }}
              >
                <FlexWidget
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 4,
                    borderWidth: 1.3,
                    borderColor: ink,
                    backgroundColor: parsed.checked ? ink : 'rgba(0, 0, 0, 0)',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginRight: 7,
                  }}
                >
                  {parsed.checked ? (
                    <TextWidget text="✓" style={{ fontSize: 8.5, color: baseColor }} />
                  ) : null}
                </FlexWidget>
                <TextWidget
                  text={parsed.text || line}
                  maxLines={rawLines.length === 1 ? 4 : 1}
                  style={{
                    fontSize: Math.round((rawLines.length === 1 ? 12 : 11) * sizeScale),
                    fontWeight: weight,
                    fontFamily,
                    color: ink,
                    flex: 1,
                  }}
                />
              </FlexWidget>
              {paperStyle === 'lined' ? (
                <SvgWidget svg={buildLinedRuleSvg(ink)} style={{ width: 'match_parent', height: 1 }} />
              ) : null}
            </FlexWidget>
          );
        })}
      </FlexWidget>

      {/* Footer: Status + Quick + Edit Action + Optional Curled Corner */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: 4,
        }}
      >
        <TextWidget
          text={isDone ? 'Completed' : 'AMG Focus Flow'}
          style={{ fontSize: 8.5, fontWeight: 'bold', color: ink }}
        />
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: 'amgfocusflow://quick/sticky' }}
            style={{
              backgroundColor: ink,
              borderRadius: 999,
              paddingHorizontal: 9,
              paddingVertical: 3,
              marginRight: paperStyle === 'curled' ? 6 : 0,
            }}
          >
            <TextWidget text="+ Edit" style={{ fontSize: 8.5, fontWeight: 'bold', color: baseColor }} />
          </FlexWidget>
          {paperStyle === 'curled' ? (
            <SvgWidget svg={buildCurledCornerSvg(foldColor)} style={{ width: 20, height: 20 }} />
          ) : null}
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
