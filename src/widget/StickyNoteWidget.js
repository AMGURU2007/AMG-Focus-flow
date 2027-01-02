import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import {
  getStickyShapeRadius,
  getStickySizePreset,
} from '../features/stickyNotes/stickySizePresets';
import { getPaperColorMeta, getPaperFontScale } from './stickyPaperPresets';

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
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
    <ellipse cx="12.4" cy="20.8" rx="5.2" ry="1.8" fill="rgba(15,23,42,0.3)" />
    <path d="M10.9 11 L13.1 11 L12.3 20.5 L11.7 20.5 Z" fill="#475569" />
    <circle cx="12" cy="8.2" r="6" fill="#DC2626" />
    <circle cx="12" cy="8.2" r="4.6" fill="#EF4444" />
    <ellipse cx="10.2" cy="6.4" rx="1.8" ry="1.1" fill="rgba(255,255,255,0.72)" transform="rotate(-24 10.2 6.4)" />
  </svg>`;
}

function buildTapeSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="76" height="14" viewBox="0 0 76 14">
    <rect x="1" y="1" width="74" height="12" rx="2" fill="rgba(255,255,255,0.72)" stroke="rgba(15,23,42,0.14)" stroke-width="1" />
  </svg>`;
}

function buildCurledCornerSvg(foldHex = '#D97706') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22">
    <polygon points="0,22 22,0 22,22" fill="rgba(15,23,42,0.22)" />
    <polygon points="0,22 0,3 19,22" fill="${foldHex}" />
  </svg>`;
}

function buildRuleLineSvg(inkHex = '#451A03', opacity = 0.14) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="1" viewBox="0 0 220 1" preserveAspectRatio="none">
    <line x1="0" y1="0.5" x2="220" y2="0.5" stroke="${inkHex}" stroke-opacity="${opacity}" stroke-width="1" />
  </svg>`;
}

function normalizeStickyFormat(raw = 'executive') {
  const k = String(raw || 'executive').toLowerCase();
  if (['executive', 'index_card', 'polaroid', 'dark_slate', 'pushpin'].includes(k)) return k;
  if (k === 'paperclip' || k === 'lined') return 'index_card';
  if (k === 'rounded') return 'polaroid';
  if (k === 'curled' || k === 'torn') return 'pushpin';
  return 'executive';
}

export function StickyNoteWidget({
  note,
  isDark = false,
  stickyStyle = null,
  widgetWidth = 0,
  widgetHeight = 0,
}) {
  const styleCfg = stickyStyle || {};
  const format = normalizeStickyFormat(note?.paper_style || styleCfg.paperStyle || 'executive');
  const sizePreset = note?.size_preset || styleCfg.sizePreset || 'small_2x2';
  const presetMeta = getStickySizePreset(sizePreset);
  const roundness = styleCfg.roundness || 'rounded';
  const fontSizeId = note?.font_size || presetMeta.fontSize || 'medium';
  const fontStyleId = note?.font_style || styleCfg.fontStyle || 'clean';
  const scale = getPaperFontScale(fontSizeId);
  const fontFamily = fontStyleId === 'handwritten' ? 'serif' : 'sans-serif';

  const colorMeta = getPaperColorMeta(note?.color || styleCfg.color || '#FEF3C7');
  const isSlate = format === 'dark_slate';
  const bg = isSlate ? '#151923FF' : `${colorMeta.hex.slice(0, 7)}FF`;
  const bandCol = colorMeta.band || '#D97706';
  const ink = isSlate ? '#F8FAFC' : colorMeta.ink;
  const mutedInk = isSlate ? '#94A3B8' : `${colorMeta.ink}B3`;
  const borderCol = isSlate ? `${bandCol}66` : '#0F172A1E';

  const w = Number(widgetWidth) || 0;
  const h = Number(widgetHeight) || 0;
  const isCompact = (w > 0 && w < 210) || (h > 0 && h < 185);

  const isDone = Number(note?.is_done) === 1;
  const rawLines = note
    ? String(note.content || '')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
    : [];
  const parsedLines = rawLines.map(parseChecklistLine);
  const doneCount = parsedLines.filter((l) => l.checked).length;
  const maxLines =
    sizePreset === 'large_4x2' ? 6 : sizePreset === 'medium_3x2' ? 5 : isCompact ? 3 : 5;
  const visibleLines = parsedLines.slice(0, maxLines);
  const isSingleThought = rawLines.length === 1;

  const renderBodyContent = (showRules = false) => {
    if (!note || rawLines.length === 0) {
      return (
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'amgfocusflow://quick/sticky' }}
          style={{
            flex: 1,
            width: 'match_parent',
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: 4,
          }}
        >
          <TextWidget
            text="Tap to write your note"
            maxLines={2}
            style={{
              fontSize: Math.round((isCompact ? 12 : 13.5) * scale),
              fontWeight: 'bold',
              fontFamily,
              color: ink,
              textAlign: 'center',
            }}
          />
          <TextWidget
            text="One line per item for checklists"
            maxLines={1}
            style={{
              fontSize: 9.5,
              color: mutedInk,
              marginTop: 4,
              textAlign: 'center',
            }}
          />
        </FlexWidget>
      );
    }

    if (isSingleThought) {
      return (
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'amgfocusflow://quick/sticky' }}
          style={{
            flex: 1,
            width: 'match_parent',
            justifyContent: format === 'polaroid' ? 'center' : 'flex-start',
            paddingVertical: 4,
          }}
        >
          <TextWidget
            text={parsedLines[0].text || rawLines[0]}
            maxLines={isCompact ? 4 : 6}
            style={{
              fontSize: Math.round((isCompact ? 13 : 14.5) * scale),
              fontWeight: 'bold',
              fontFamily,
              color: ink,
              textAlign: format === 'polaroid' ? 'center' : 'left',
            }}
          />
        </FlexWidget>
      );
    }

    return (
      <FlexWidget
        style={{
          flex: 1,
          width: 'match_parent',
          flexDirection: 'column',
          justifyContent: 'flex-start',
          paddingTop: 2,
        }}
      >
        {visibleLines.map((ln, idx) => (
          <FlexWidget key={`sn-${idx}`} style={{ width: 'match_parent', flexDirection: 'column' }}>
            <FlexWidget
              clickAction="TOGGLE_STICKY_LINE"
              clickActionData={{ noteId: note.id, lineIndex: idx }}
              style={{
                width: 'match_parent',
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: isCompact ? 2.5 : 3.5,
              }}
            >
              <FlexWidget
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 4,
                  borderWidth: 1.6,
                  borderColor: isSlate ? bandCol : ink,
                  backgroundColor: ln.checked ? (isSlate ? bandCol : ink) : 'rgba(0,0,0,0)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 7,
                }}
              >
                {ln.checked ? (
                  <TextWidget
                    text="✓"
                    style={{ fontSize: 8.5, fontWeight: 'bold', color: isSlate ? '#0F172A' : colorMeta.hex }}
                  />
                ) : null}
              </FlexWidget>
              <TextWidget
                text={ln.text || '•'}
                maxLines={1}
                style={{
                  fontSize: Math.round((isCompact ? 11.5 : 12.5) * scale),
                  fontWeight: ln.checked ? 'normal' : 'bold',
                  fontFamily,
                  color: ln.checked ? mutedInk : ink,
                  flex: 1,
                }}
              />
            </FlexWidget>
            {showRules ? (
              <SvgWidget svg={buildRuleLineSvg(ink, isSlate ? 0.1 : 0.16)} style={{ width: 'match_parent', height: 1 }} />
            ) : null}
          </FlexWidget>
        ))}
      </FlexWidget>
    );
  };

  /* ==================== FORMAT 1: EXECUTIVE BANDED (DEFAULT) ==================== */
  if (format === 'executive') {
    return (
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: bg,
          borderRadius: getStickyShapeRadius(roundness, 18),
          flexDirection: 'column',
          borderWidth: 1,
          borderColor: borderCol,
          overflow: 'hidden',
        }}
      >
        {/* Bold High-Contrast Colored Top Band */}
        <FlexWidget
          style={{
            width: 'match_parent',
            backgroundColor: bandCol,
            paddingHorizontal: 11,
            paddingVertical: isCompact ? 6 : 8,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <TextWidget
            text={rawLines.length > 1 ? `CHECKLIST · ${doneCount}/${parsedLines.length}` : 'STICKY NOTE'}
            maxLines={1}
            style={{ fontSize: 9.5, fontWeight: 'bold', color: '#FFFFFF' }}
          />
          {note ? (
            <FlexWidget
              clickAction="TOGGLE_STICKY_DONE"
              clickActionData={{ noteId: note.id }}
              style={{
                backgroundColor: isDone ? '#FFFFFF' : '#FFFFFF33',
                borderRadius: 999,
                paddingHorizontal: 7,
                paddingVertical: 2,
              }}
            >
              <TextWidget
                text={isDone ? '✓ Done' : 'Mark'}
                style={{ fontSize: 8.5, fontWeight: 'bold', color: isDone ? bandCol : '#FFFFFF' }}
              />
            </FlexWidget>
          ) : null}
        </FlexWidget>

        {/* Crisp Spacious Body */}
        <FlexWidget
          style={{
            flex: 1,
            width: 'match_parent',
            paddingHorizontal: 11,
            paddingVertical: 7,
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          {renderBodyContent(true)}
          <FlexWidget
            style={{
              width: 'match_parent',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 4,
            }}
          >
            <TextWidget text="AMG Focus Flow" style={{ fontSize: 8.5, fontWeight: 'bold', color: mutedInk }} />
            <FlexWidget
              clickAction="OPEN_URI"
              clickActionData={{ uri: 'amgfocusflow://quick/sticky' }}
              style={{
                backgroundColor: bandCol,
                borderRadius: 999,
                paddingHorizontal: 10,
                paddingVertical: 3.5,
              }}
            >
              <TextWidget text={note ? '+ Edit' : '+ Write'} style={{ fontSize: 9, fontWeight: 'bold', color: '#FFFFFF' }} />
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    );
  }

  /* ==================== FORMAT 2: TAPED INDEX CARD ==================== */
  if (format === 'index_card') {
    return (
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: '#FFFFFF',
          borderRadius: getStickyShapeRadius(roundness, 14),
          flexDirection: 'row',
          borderWidth: 1,
          borderColor: '#0F172A1E',
          overflow: 'hidden',
        }}
      >
        <FlexWidget style={{ width: 6, height: 'match_parent', backgroundColor: bandCol }} />
        <FlexWidget
          style={{
            flex: 1,
            height: 'match_parent',
            paddingHorizontal: 10,
            paddingVertical: 7,
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <FlexWidget style={{ width: 'match_parent', alignItems: 'center', marginTop: -3, marginBottom: 2 }}>
            <SvgWidget svg={buildTapeSvg()} style={{ width: 64, height: 11 }} />
          </FlexWidget>
          {renderBodyContent(true)}
          <FlexWidget
            style={{
              width: 'match_parent',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 4,
            }}
          >
            <TextWidget text="INDEX CARD" style={{ fontSize: 8.5, fontWeight: 'bold', color: bandCol }} />
            <FlexWidget
              clickAction="OPEN_URI"
              clickActionData={{ uri: 'amgfocusflow://quick/sticky' }}
              style={{
                backgroundColor: '#0F172A',
                borderRadius: 999,
                paddingHorizontal: 9,
                paddingVertical: 3,
              }}
            >
              <TextWidget text={note ? 'Edit' : '+ Note'} style={{ fontSize: 8.5, fontWeight: 'bold', color: '#FFFFFF' }} />
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    );
  }

  /* ==================== FORMAT 3: POLAROID FRAMED ==================== */
  if (format === 'polaroid') {
    return (
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: '#FFFFFF',
          borderRadius: getStickyShapeRadius(roundness, 18),
          padding: 7,
          flexDirection: 'column',
          borderWidth: 1,
          borderColor: '#0F172A1E',
        }}
      >
        <FlexWidget
          style={{
            flex: 1,
            width: 'match_parent',
            backgroundColor: colorMeta.hex,
            borderRadius: 12,
            padding: 9,
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          {renderBodyContent(false)}
        </FlexWidget>
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 4,
            paddingTop: 5,
          }}
        >
          <TextWidget text={isDone ? '✓ Completed' : 'Pinned Card'} style={{ fontSize: 9, fontWeight: 'bold', color: '#334155' }} />
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: 'amgfocusflow://quick/sticky' }}
            style={{
              backgroundColor: bandCol,
              borderRadius: 999,
              paddingHorizontal: 9,
              paddingVertical: 3,
            }}
          >
            <TextWidget text={note ? '+ Edit' : '+ Add'} style={{ fontSize: 8.5, fontWeight: 'bold', color: '#FFFFFF' }} />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    );
  }

  /* ==================== FORMAT 4: DARK SLATE NIGHT ==================== */
  if (format === 'dark_slate') {
    return (
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: '#151923FF',
          borderRadius: getStickyShapeRadius(roundness, 20),
          padding: isCompact ? 10 : 12,
          flexDirection: 'column',
          justifyContent: 'space-between',
          borderWidth: 1.5,
          borderColor: `${bandCol}99`,
        }}
      >
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 4,
          }}
        >
          <FlexWidget
            style={{
              backgroundColor: `${bandCol}33`,
              borderRadius: 999,
              paddingHorizontal: 8,
              paddingVertical: 2.5,
              borderWidth: 1,
              borderColor: `${bandCol}77`,
            }}
          >
            <TextWidget
              text={rawLines.length > 1 ? `NOTES ${doneCount}/${parsedLines.length}` : 'NIGHT NOTE'}
              style={{ fontSize: 8.5, fontWeight: 'bold', color: colorMeta.edge }}
            />
          </FlexWidget>
          {note ? (
            <FlexWidget
              clickAction="TOGGLE_STICKY_DONE"
              clickActionData={{ noteId: note.id }}
              style={{
                width: 18,
                height: 18,
                borderRadius: 9,
                borderWidth: 1.5,
                borderColor: bandCol,
                backgroundColor: isDone ? bandCol : 'rgba(0,0,0,0)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {isDone ? <TextWidget text="✓" style={{ fontSize: 9.5, color: '#0F172A' }} /> : null}
            </FlexWidget>
          ) : null}
        </FlexWidget>

        {renderBodyContent(true)}

        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: 4,
          }}
        >
          <TextWidget text="AMG Focus Flow" style={{ fontSize: 8.5, color: '#94A3B8' }} />
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: 'amgfocusflow://quick/sticky' }}
            style={{
              backgroundColor: bandCol,
              borderRadius: 999,
              paddingHorizontal: 9,
              paddingVertical: 3,
            }}
          >
            <TextWidget text={note ? '+ Edit' : '+ Write'} style={{ fontSize: 8.5, fontWeight: 'bold', color: '#FFFFFF' }} />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    );
  }

  /* ==================== FORMAT 5: CORKBOARD PUSHPIN ==================== */
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: bg,
        borderRadius: getStickyShapeRadius(roundness, 14),
        padding: isCompact ? 10 : 12,
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderWidth: 1,
        borderColor: '#0F172A1E',
      }}
    >
      <FlexWidget style={{ width: 'match_parent', alignItems: 'center', marginTop: -4, marginBottom: 2 }}>
        <SvgWidget svg={buildPushpinSvg()} style={{ width: 22, height: 22 }} />
      </FlexWidget>
      {renderBodyContent(false)}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: 4,
        }}
      >
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'amgfocusflow://quick/sticky' }}
          style={{
            backgroundColor: ink,
            borderRadius: 999,
            paddingHorizontal: 9,
            paddingVertical: 3,
          }}
        >
          <TextWidget text={note ? '+ Edit' : '+ Write'} style={{ fontSize: 8.5, fontWeight: 'bold', color: colorMeta.hex }} />
        </FlexWidget>
        <SvgWidget svg={buildCurledCornerSvg(colorMeta.fold)} style={{ width: 20, height: 20 }} />
      </FlexWidget>
    </FlexWidget>
  );
}
