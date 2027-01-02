import React from 'react';
import {
  FlexWidget,
  ImageWidget,
  OverlapWidget,
  SvgWidget,
  TextWidget,
} from 'react-native-android-widget';
import { getCompanionImageAsset } from '../assets/companionAssets';
import {
  buildLiveGraphSvg,
  buildSmileyCompanionSvg,
  resolveModularWidgetPalette,
} from '../services/widgetBlocksService';
import { getPaperColorMeta } from './stickyPaperPresets';
import {
  DAILY_WIDGET_QUOTES,
  DEFAULT_WIDGET_BLOCK_ORDER,
  WIDGET_ICON_SHAPES,
} from './widgetBridge';
import {
  WIDGET_SIZE_SPECS,
  computeSafeCornerPadding,
} from '../features/widgetStudio/widgetSizeSpecs';
import { resolveWidgetOverrideGlyph } from '../features/widgetStudio/IconSymbolPicker';

function formatTimerHMS(totalSec = 0) {
  const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = String(Math.floor(sec / 3600)).padStart(2, '0');
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function formatTimerHM(totalSec = 0) {
  const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatTimerCompactMin(totalSec = 0) {
  const totalMin = Math.max(0, Math.floor(Number(totalSec || 0) / 60));
  if (totalMin < 60) return `${totalMin}m`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m > 0 ? `${h}h${m}m` : `${h}h`;
}

function buildProgressRingSvg({
  ratio = 0,
  accent = '#FF5A36',
  trackBg = '#DCE2EC',
  textColor = '#0F172A',
  size = 56,
  stroke = 6,
}) {
  const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
  const pct = Math.round(clamped * 100);
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - clamped);
  const cleanAcc = String(accent || '#FF5A36').slice(0, 7);
  const cleanTrack = String(trackBg || '#DCE2EC');
  const cleanInk = String(textColor || '#0F172A').slice(0, 7);
  const labelSize = Math.round(size * 0.25);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${cx}" cy="${cy}" r="${r}" stroke="${cleanTrack}" stroke-width="${stroke}" fill="none" />
    <circle cx="${cx}" cy="${cy}" r="${r}" stroke="${cleanAcc}" stroke-width="${stroke}" stroke-linecap="round"
      stroke-dasharray="${circ.toFixed(2)} ${circ.toFixed(2)}"
      stroke-dashoffset="${dashOffset.toFixed(2)}"
      transform="rotate(-90 ${cx} ${cy})" fill="none" />
    <text x="${cx}" y="${(cy + labelSize * 0.35).toFixed(1)}" text-anchor="middle"
      font-family="sans-serif" font-size="${labelSize}" font-weight="bold" fill="${cleanInk}">${pct}%</text>
  </svg>`;
}

function resolveIconRadius(shape = 'squircle', sizePx = 44) {
  if (shape === 'circle') return Math.round(sizePx / 2);
  const found = WIDGET_ICON_SHAPES.find((s) => s.id === shape);
  return found ? found.radius : 13;
}

function mergeProColors(basePalette, proColors = {}, fallbackAccent = '#FF5A36') {
  const p = proColors && typeof proColors === 'object' ? proColors : {};
  const pick = (k, fb) => (p[k] && String(p[k]).startsWith('#') ? String(p[k]) : fb);
  const accent = pick('accent', fallbackAccent).slice(0, 7);
  return {
    bg: pick('bg', basePalette.bg),
    cardBg: pick('cardBg', basePalette.cardBg),
    recessedBg: pick('cardBg', basePalette.recessedBg),
    accent,
    textMain: pick('textMain', basePalette.textMain),
    textMuted: pick('textMuted', basePalette.textMuted),
    ringFill: pick('ringFill', accent),
    ringTrack: pick('ringTrack', basePalette.ringTrack),
    graphBar: pick('graphBar', accent),
    border: pick('border', basePalette.border),
    tickerBg: pick('tickerBg', basePalette.recessedBg),
    tickerText: pick('tickerText', accent),
  };
}

function resolveTickerLine(cfg = {}, snapshot = {}) {
  const wishGlyph = resolveWidgetOverrideGlyph(cfg?.iconOverrides?.showWishes);
  const withPrefix = (line) => (wishGlyph && !line.startsWith(wishGlyph) ? `${wishGlyph} ${line}` : line);

  if (snapshot.showWishes !== false && cfg.showWishes !== false) {
    const wishText = snapshot?.dailyWish?.text || snapshot?.dailyWish?.shortText;
    if (wishText && (cfg.tickerMode === 'daily_wish' || snapshot?.dailyWish?.isOccasion)) {
      return withPrefix(String(wishText).trim());
    }
  }
  const mode = cfg.tickerMode || 'single';
  if (mode === 'daily_quote') {
    const dayIdx = Math.floor(Date.now() / 86400000) % DAILY_WIDGET_QUOTES.length;
    return withPrefix(DAILY_WIDGET_QUOTES[dayIdx]);
  }
  if (snapshot.showWishes !== false && cfg.showWishes !== false && snapshot?.dailyWish?.text) {
    return withPrefix(String(snapshot.dailyWish.text).trim());
  }
  const custom = String(cfg.tickerText || '').trim();
  return withPrefix(custom || DAILY_WIDGET_QUOTES[0]);
}

/* ==================== Crisp One UI–Style Vector Icons ==================== */
function buildMicIconSvg(color = '#FFFFFF', size = 14) {
  const c = String(color || '#FFFFFF').slice(0, 7);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/></svg>`;
}

function buildPlusIconSvg(color = '#FFFFFF', size = 13) {
  const c = String(color || '#FFFFFF').slice(0, 7);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`;
}

function buildGearIconSvg(color = '#64748B', size = 13) {
  const c = String(color || '#64748B').slice(0, 7);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1Z"/></svg>`;
}

function buildPlayPauseSvg(isRunning = false, color = '#FFFFFF', size = 12) {
  const c = String(color || '#FFFFFF').slice(0, 7);
  if (isRunning) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${c}"><rect x="6" y="4" width="4.5" height="16" rx="1.5"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.5"/></svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${c}"><path d="M7 4.8v14.4a1 1 0 0 0 1.5.86l11.2-7.2a1 1 0 0 0 0-1.72L8.5 3.94A1 1 0 0 0 7 4.8z"/></svg>`;
}

function VoiceMicButton({
  size = 24,
  iconSize = 13,
  bgColor,
  iconColor = '#FFFFFF',
  borderColor = null,
  marginRight = 0,
  override = null,
}) {
  const customGlyph = resolveWidgetOverrideGlyph(override);
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'amgfocusflow://quick/voice' }}
      accessibilityLabel="Quick voice capture"
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size / 2),
        backgroundColor: bgColor,
        ...(borderColor ? { borderWidth: 1, borderColor } : {}),
        alignItems: 'center',
        justifyContent: 'center',
        marginRight,
      }}
    >
      {customGlyph ? (
        <TextWidget
          text={customGlyph}
          maxLines={1}
          style={{ fontSize: Math.max(10, iconSize - 1), fontWeight: 'bold', color: iconColor }}
        />
      ) : (
        <SvgWidget svg={buildMicIconSvg(iconColor, iconSize)} style={{ width: iconSize, height: iconSize }} />
      )}
    </FlexWidget>
  );
}

function TexturedWidgetSurface({
  photoUri = '',
  usePhoto = false,
  widgetWidth = 320,
  widgetHeight = 230,
  borderRadius = 24,
  palette,
  padding = 8,
  flexDirection = 'column',
  alignItems = undefined,
  justifyContent = 'space-between',
  children,
}) {
  const cardNode = (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: palette.bg,
        borderRadius,
        padding,
        borderWidth: 1,
        borderColor: palette.border,
        flexDirection,
        ...(alignItems ? { alignItems } : {}),
        justifyContent,
      }}
    >
      {children}
    </FlexWidget>
  );

  if (!usePhoto || !photoUri) {
    return cardNode;
  }

  const safeW = Math.max(120, Math.round(Number(widgetWidth) || 320));
  const safeH = Math.max(64, Math.round(Number(widgetHeight) || 230));

  return (
    <OverlapWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        overflow: 'hidden',
      }}
    >
      <ImageWidget
        image={photoUri}
        imageWidth={safeW}
        imageHeight={safeH}
        radius={borderRadius}
        resizeMode="cover"
        style={{
          width: 'match_parent',
          height: 'match_parent',
        }}
      />
      {cardNode}
    </OverlapWidget>
  );
}

function FloatingAddPill({ accent, label = '+ Add', compact = false, fontScale = 1 }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'amgfocusflow://quick/menu' }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: accent,
        borderRadius: 999,
        paddingHorizontal: compact ? 8 : 11,
        paddingVertical: compact ? 4 : 5,
      }}
    >
      <TextWidget
        text={label}
        maxLines={1}
        style={{
          fontSize: Math.round((compact ? 9.5 : 10) * fontScale * 10) / 10,
          fontWeight: 'bold',
          color: '#FFFFFF',
        }}
      />
    </FlexWidget>
  );
}

function FooterUtilityBar({ palette, showAddBtn = true, showVoiceMic = true, compact = false, fontScale = 1 }) {
  return (
    <FlexWidget
      style={{
        width: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: compact ? 3 : 5,
        flexShrink: 0,
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'amgfocusflow://screen/Stats' }}
          style={{
            backgroundColor: palette.recessedBg,
            borderRadius: 999,
            paddingHorizontal: compact ? 8 : 9,
            paddingVertical: compact ? 3 : 4,
            borderWidth: 1,
            borderColor: palette.border,
            marginRight: 5,
          }}
        >
          <TextWidget
            text="Insights"
            maxLines={1}
            style={{ fontSize: 8.5 * fontScale, fontWeight: 'bold', color: palette.textMuted }}
          />
        </FlexWidget>

        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'amgfocusflow://screen/WidgetStudio' }}
          style={{
            backgroundColor: palette.recessedBg,
            borderRadius: 999,
            paddingHorizontal: compact ? 8 : 9,
            paddingVertical: compact ? 3 : 4,
            borderWidth: 1,
            borderColor: palette.border,
          }}
        >
          <TextWidget
            text="Customize"
            maxLines={1}
            style={{ fontSize: 8.5 * fontScale, fontWeight: 'bold', color: palette.textMuted }}
          />
        </FlexWidget>
      </FlexWidget>

      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
        {showVoiceMic ? (
          <VoiceMicButton
            size={compact ? 22 : 24}
            iconSize={compact ? 12 : 13}
            bgColor={palette.recessedBg}
            iconColor={palette.accent}
            borderColor={palette.border}
            marginRight={showAddBtn ? 5 : 0}
          />
        ) : null}
        {showAddBtn ? <FloatingAddPill accent={palette.accent} compact={compact} fontScale={fontScale} /> : null}
      </FlexWidget>
    </FlexWidget>
  );
}

function ActionableFeedRow({ task, palette, isLast, compact = false, fontScale = 1, iconOverride = null }) {
  const customBadge = resolveWidgetOverrideGlyph(iconOverride);
  const badge = customBadge || task.badge || '⚡';
  const timeTag = task.dueTime ? `${task.dueTime} ` : '';
  const displayLine = `${badge} ${timeTag}${String(task.title || 'Task')}`;
  const btnSize = compact ? 18 : 20;

  return (
    <FlexWidget
      style={{
        width: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: palette.recessedBg,
        borderRadius: compact ? 9 : 11,
        paddingVertical: compact ? 3 : 4,
        paddingHorizontal: compact ? 5 : 6,
        marginBottom: isLast ? 0 : 4,
        borderWidth: 1,
        borderColor: palette.border,
      }}
    >
      <FlexWidget
        clickAction="MISS_TASK"
        clickActionData={{ taskId: String(task.id) }}
        accessibilityLabel="Mark task not done"
        style={{
          width: btnSize,
          height: btnSize,
          borderRadius: Math.round(btnSize / 2),
          backgroundColor: '#EF444424',
          borderWidth: 1,
          borderColor: '#EF4444',
          alignItems: 'center',
          justifyContent: 'center',
          marginRight: 5,
        }}
      >
        <TextWidget
          text="✕"
          style={{ fontSize: compact ? 8.5 : 9.5, fontWeight: 'bold', color: '#EF4444' }}
        />
      </FlexWidget>

      <TextWidget
        text={displayLine}
        maxLines={1}
        style={{
          fontSize: (compact ? 9.5 : 10.5) * fontScale,
          fontWeight: 'bold',
          color: palette.textMain,
          flex: 1,
          marginRight: 5,
        }}
      />

      <FlexWidget
        clickAction="COMPLETE_TASK"
        clickActionData={{ taskId: String(task.id) }}
        accessibilityLabel="Mark task completed"
        style={{
          width: btnSize,
          height: btnSize,
          borderRadius: Math.round(btnSize / 2),
          backgroundColor: '#10B981',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <TextWidget
          text="✓"
          style={{ fontSize: compact ? 9 : 10, fontWeight: 'bold', color: '#FFFFFF' }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}

function SmileyCompanionTile({
  smileySvg,
  companionImg = null,
  customIconUri = '',
  iconShape = 'squircle',
  iconSizeDp = 42,
  iconBorderRing = true,
  showIconCaption = true,
  customCaption = '',
  mood,
  palette,
  compact = false,
  fontScale = 1,
}) {
  const defaultCaption = mood === 'heart' ? '❤️ Yay!' : mood === 'sad' ? '😢 Missed' : '😊 Ready';
  const caption = String(customCaption || '').trim() || defaultCaption;
  const captionColor = mood === 'heart' ? '#E11D48' : mood === 'sad' ? '#0284C7' : palette.textMuted;
  const imgPx = Math.max(28, Math.min(54, Number(iconSizeDp) || (compact ? 38 : 44)));
  const rad = resolveIconRadius(iconShape, imgPx);
  const useFileIcon = Boolean(customIconUri && /^file:\/\//i.test(customIconUri));

  return (
    <FlexWidget
      clickAction="TAP_SMILEY"
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: palette.cardBg,
        borderRadius: 14,
        paddingVertical: 5,
        paddingHorizontal: 7,
        borderWidth: 1,
        borderColor: palette.border,
      }}
    >
      <FlexWidget
        style={{
          width: imgPx + (iconBorderRing ? 4 : 0),
          height: imgPx + (iconBorderRing ? 4 : 0),
          borderRadius: rad === Math.round(imgPx / 2) ? Math.round((imgPx + 4) / 2) : rad + 2,
          borderWidth: iconBorderRing ? 1.5 : 0,
          borderColor: palette.accent,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {useFileIcon ? (
          <ImageWidget
            image={customIconUri}
            imageWidth={imgPx}
            imageHeight={imgPx}
            radius={rad}
            resizeMode="cover"
          />
        ) : companionImg ? (
          <ImageWidget
            image={companionImg}
            imageWidth={imgPx}
            imageHeight={imgPx}
            radius={rad}
            resizeMode="contain"
          />
        ) : (
          <SvgWidget svg={smileySvg} style={{ width: imgPx, height: imgPx }} />
        )}
      </FlexWidget>
      {showIconCaption ? (
        <TextWidget
          text={caption}
          maxLines={1}
          style={{ fontSize: 8.5 * fontScale, fontWeight: 'bold', color: captionColor, marginTop: 2 }}
        />
      ) : null}
    </FlexWidget>
  );
}

function ExamCountdownWidgetBlock({ exam, palette, fontScale = 1 }) {
  if (!exam) return null;
  const daysText =
    exam.daysLeft < 0 ? 'Done' : exam.daysLeft === 0 ? 'TODAY' : `${exam.daysLeft}d left`;
  const pct = Math.max(4, Math.min(100, Number(exam.readinessPct) || 0));

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'amgfocusflow://screen/Tasks' }}
      style={{
        flex: 1,
        flexDirection: 'column',
        justifyContent: 'center',
        backgroundColor: palette.cardBg,
        borderRadius: 14,
        paddingVertical: 7,
        paddingHorizontal: 9,
        borderWidth: 1,
        borderColor: palette.border,
      }}
    >
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 5,
        }}
      >
        <TextWidget
          text={`🎓 ${exam.title}`}
          maxLines={1}
          style={{ fontSize: 9.5 * fontScale, fontWeight: 'bold', color: palette.textMain, flex: 1, marginRight: 4 }}
        />
        <TextWidget
          text={`${daysText} · ${exam.readinessPct}%`}
          maxLines={1}
          style={{ fontSize: 8.5 * fontScale, fontWeight: 'bold', color: palette.accent }}
        />
      </FlexWidget>
      <FlexWidget
        style={{
          width: 'match_parent',
          height: 6,
          borderRadius: 3,
          backgroundColor: palette.ringTrack,
          flexDirection: 'row',
          overflow: 'hidden',
        }}
      >
        <FlexWidget
          style={{
            width: `${pct}%`,
            height: 6,
            borderRadius: 3,
            backgroundColor: '#10B981',
          }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}

function LiveGraphBlock({ graphInfo, graphSvg, palette, fontScale = 1, graphWidth = 152, graphHeight = 32 }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'amgfocusflow://screen/Stats' }}
      style={{
        flex: 1,
        flexDirection: 'column',
        justifyContent: 'center',
        backgroundColor: palette.cardBg,
        borderRadius: 14,
        paddingVertical: 6,
        paddingHorizontal: 9,
        borderWidth: 1,
        borderColor: palette.border,
      }}
    >
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 3,
        }}
      >
        <TextWidget
          text={graphInfo.title}
          maxLines={1}
          style={{ fontSize: 8.5 * fontScale, fontWeight: 'bold', color: palette.textMuted, flex: 1, marginRight: 4 }}
        />
        <TextWidget
          text={`${graphInfo.primaryValue} (${graphInfo.deltaLabel})`}
          maxLines={1}
          style={{ fontSize: 8.5 * fontScale, fontWeight: 'bold', color: palette.accent }}
        />
      </FlexWidget>
      <SvgWidget
        svg={graphSvg}
        style={{ width: graphWidth, height: graphHeight }}
      />
    </FlexWidget>
  );
}

export function FocusDashboardWidget({ snapshot, widgetWidth = 0, widgetHeight = 0 }) {
  const snap = snapshot || {};
  const templateId = snap.templateId || 'classic';
  const widgetShape = snap.widgetShape || 'card_4x3';
  const surfaceStyle = snap.surfaceStyle || 'minimal_ivory';
  const cfg = snap.widgetConfig || {};
  const iconOverrides = cfg.iconOverrides && typeof cfg.iconOverrides === 'object' ? cfg.iconOverrides : {};

  const showTimer = cfg.showTimer !== false;
  const showRing = cfg.showRing !== false;
  const showTasks = cfg.showTasks !== false;
  const showSmiley = cfg.showSmiley !== false;
  const showGraph = cfg.showGraph !== false;
  const showExam = cfg.showExam !== false;
  const showStreak = cfg.showStreak !== false;
  const showAddBtn = cfg.showAddBtn !== false && cfg.showStickyBtn !== false;
  const showVoiceMic = cfg.showVoiceMic !== false;
  const showTicker = cfg.showTicker !== false;
  const showWishesLine = cfg.showWishes !== false && snap.showWishes !== false;
  const tickerMode = cfg.tickerMode || 'single';
  const opacity = Number.isFinite(Number(cfg.opacity)) ? Number(cfg.opacity) : 0.92;
  const cornerRadius = Math.max(14, Math.min(36, Number(cfg.cornerRadius) || 24));
  const innerPad = Math.max(6, Math.min(14, Number(cfg.innerPaddingDp) || 8));
  const fontScale = Math.max(0.85, Math.min(1.18, (Number(cfg.fontScalePct) || 100) / 100));

  const iconShape = cfg.iconShape || 'squircle';
  const iconSizeDp = Math.max(30, Math.min(54, Number(cfg.iconSizeDp) || 40));
  const iconBorderRing = cfg.iconBorderRing !== false;
  const showIconCaption = cfg.showIconCaption !== false;
  const iconCaption = String(cfg.iconCaption || '');
  const swapMiddleLR = Boolean(cfg.swapMiddleLR);
  const swapBottomLR = Boolean(cfg.swapBottomLR);

  const blockOrder = (() => {
    const raw = Array.isArray(cfg.blockOrder) ? cfg.blockOrder : DEFAULT_WIDGET_BLOCK_ORDER;
    const valid = raw.filter((k) => DEFAULT_WIDGET_BLOCK_ORDER.includes(k));
    for (const k of DEFAULT_WIDGET_BLOCK_ORDER) {
      if (!valid.includes(k)) valid.push(k);
    }
    return valid;
  })();

  const bgPhotoUri = String(snap.bgPhotoUri || '');
  const bgOverlayMode = snap.bgOverlayMode === 'light' ? 'light' : 'dark';
  const bgOverlayOpacity = Number(snap.bgOverlayOpacity) || 0.52;
  const useCustomPhoto = surfaceStyle === 'custom_photo' && Boolean(bgPhotoUri);

  const isDark = Boolean(snap.isDark);
  const rawAccent = (cfg.proColors?.accent || cfg.customAccent || snap.accentColor || '#FF5A36').slice(0, 7);
  const basePalette = resolveModularWidgetPalette({
    surfaceStyle: useCustomPhoto ? 'custom_photo' : surfaceStyle,
    isDark,
    opacity,
    accentColor: rawAccent,
    photoOverlayMode: bgOverlayMode,
    photoOverlayOpacity: bgOverlayOpacity,
  });
  const palette = mergeProColors(basePalette, cfg.proColors, rawAccent);
  const trackColor = (cfg.proColors?.ringFill || palette.accent || rawAccent).slice(0, 7);

  const isRunning = Boolean(snap.isRunning);
  const trackName = String(snap.activeTrackName || 'Focus Timer').toUpperCase();
  const hms = formatTimerHMS(snap.elapsedSeconds);
  const hm = formatTimerHM(snap.elapsedSeconds);
  const compactMin = formatTimerCompactMin(snap.elapsedSeconds);
  const timerGlyph = resolveWidgetOverrideGlyph(iconOverrides.showTimer);
  const timerStr = `${timerGlyph ? `${timerGlyph} ` : ''}${hms} · ${isRunning ? 'Active' : 'Ready'}`;
  const loggedHours = snap.monthlyLoggedHours || '0.0';
  const targetHours = snap.monthlyTargetHours || 80;
  const ratio = Math.max(0, Math.min(1, Number(snap.monthlyRatio) || 0));
  const streakDays = Math.max(0, Number(snap.streakDays) || 0);
  const tasks = Array.isArray(snap.topTasks) ? snap.topTasks : [];
  const primaryExam = snap.primaryExam || null;

  const smileyState = snap.smileyState || { mood: 'happy', eyeDir: 'right', heartUntilTs: 0 };
  const smileyMood = ['happy', 'heart', 'sad'].includes(snap.smileyMood)
    ? snap.smileyMood
    : smileyState.mood || 'happy';

  const customIconUri = String(cfg.customWidgetIconUri || '').trim();
  const companionImg = customIconUri
    ? null
    : getCompanionImageAsset(snap.companionId || 'study_book', isRunning ? 'focus' : 'idle', smileyMood);

  const smileySvg = buildSmileyCompanionSvg({
    companionId: snap.companionId || 'study_book',
    mood: smileyMood,
    state: isRunning ? 'focus' : 'idle',
    accent: palette.accent,
    eyeDir: isRunning ? 'up' : smileyState.eyeDir || 'right',
    size: iconSizeDp,
  });

  const activeGraphInfo = snap.growthData || {
    mode: 'focus',
    title: '7D FOCUS GROWTH',
    primaryValue: `${loggedHours}h`,
    deltaLabel: '+12%',
    isPositive: true,
    values: [14, 22, 18, 28, 32, 26, 38],
  };

  const w = Number(widgetWidth) || 0;
  const h = Number(widgetHeight) || 0;
  const hasLiveSize = w > 0 && h > 0;
  const effW = w > 0 ? w : 320;
  const effH = h > 0 ? h : 230;
  const adaptiveGraphW = Math.max(118, Math.min(198, Math.round(effW - 118)));

  const graphSvg = buildLiveGraphSvg({
    values: activeGraphInfo.values,
    accent: palette.graphBar,
    trackColor: palette.ringTrack,
    width: adaptiveGraphW,
    height: 30,
  });

  const renderAttractiveEmptyBox = (compact = false) => (
    <FlexWidget
      style={{
        width: 'match_parent',
        backgroundColor: palette.cardBg,
        borderRadius: compact ? 11 : 14,
        paddingVertical: compact ? 6 : 8,
        paddingHorizontal: compact ? 7 : 9,
        borderWidth: 1,
        borderColor: palette.border,
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      <TextWidget
        text="Fresh day — ready to shine!"
        maxLines={1}
        style={{ fontSize: (compact ? 9.5 : 10.5) * fontScale, fontWeight: 'bold', color: palette.textMain, marginBottom: 2 }}
      />
      <TextWidget
        text="Plan Top 3 or start a sprint"
        maxLines={1}
        style={{ fontSize: 8.5 * fontScale, color: palette.textMuted, marginBottom: 5 }}
      />
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'amgfocusflow://quick/menu' }}
          style={{
            backgroundColor: palette.accent,
            borderRadius: 999,
            paddingHorizontal: 8,
            paddingVertical: 3,
            marginRight: 5,
          }}
        >
          <TextWidget text="+ Add" maxLines={1} style={{ fontSize: 8.5 * fontScale, fontWeight: 'bold', color: '#FFFFFF' }} />
        </FlexWidget>
        <FlexWidget
          clickAction="TOGGLE_TIMER"
          style={{
            backgroundColor: palette.recessedBg,
            borderRadius: 999,
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderWidth: 1,
            borderColor: palette.border,
          }}
        >
          <TextWidget
            text={isRunning ? '❚❚ Active' : '▶ Start'}
            maxLines={1}
            style={{ fontSize: 8.5 * fontScale, fontWeight: 'bold', color: palette.textMain }}
          />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );

  /* ==================== TIER 1: Tiny Square (~1x1) ==================== */
  if (hasLiveSize && w < 130 && h < 110) {
    return (
      <TexturedWidgetSurface
        usePhoto={useCustomPhoto}
        photoUri={bgPhotoUri}
        widgetWidth={effW}
        widgetHeight={effH}
        borderRadius={cornerRadius}
        palette={palette}
        padding={7}
        alignItems="center"
      >
        <FlexWidget
          clickAction="TOGGLE_TIMER"
          style={{
            width: 34,
            height: 34,
            borderRadius: 17,
            backgroundColor: palette.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <SvgWidget svg={buildPlayPauseSvg(isRunning, '#FFFFFF', 14)} style={{ width: 14, height: 14 }} />
        </FlexWidget>
        <FloatingAddPill accent={palette.accent} label={isRunning ? compactMin : '+ Add'} compact fontScale={fontScale} />
      </TexturedWidgetSurface>
    );
  }

  /* ==================== TIER 2: Compact One UI Pill (~2x1 or 4x1) ==================== */
  if ((hasLiveSize && h < 110 && w >= 130) || (!hasLiveSize && widgetShape === 'pill_oneui')) {
    const spec2x1 = WIDGET_SIZE_SPECS['2x1'];
    const pillBtn = spec2x1.actionBtnDp;
    const pillIcon = spec2x1.iconDp;
    const pillTaskText = tasks[0] ? String(tasks[0].title || 'Task') : trackName;
    const pillStatus =
      isRunning || Number(snap.elapsedSeconds) > 0 ? `${hm} · Active` : `${loggedHours}h · Ready`;
    return (
      <TexturedWidgetSurface
        usePhoto={useCustomPhoto}
        photoUri={bgPhotoUri}
        widgetWidth={effW}
        widgetHeight={effH}
        borderRadius={spec2x1.cornerRadius}
        palette={palette}
        padding={spec2x1.padding}
        flexDirection="row"
        alignItems="center"
      >
        <FlexWidget style={{ flex: 1, flexDirection: 'column', marginLeft: 6, marginRight: 6 }}>
          <TextWidget
            text={pillTaskText}
            maxLines={1}
            style={{ fontSize: 10 * fontScale, fontWeight: 'bold', color: palette.textMain }}
          />
          <TextWidget
            text={pillStatus}
            maxLines={1}
            style={{ fontSize: 8.5 * fontScale, fontWeight: 'bold', color: palette.accent }}
          />
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginRight: 2, flexShrink: 0 }}>
          {showVoiceMic ? (
            <VoiceMicButton
              size={pillBtn}
              iconSize={pillIcon}
              bgColor={palette.cardBg}
              iconColor={palette.accent}
              borderColor={palette.border}
              marginRight={4}
              override={iconOverrides.showVoiceMic}
            />
          ) : null}

          <FlexWidget
            clickAction="TOGGLE_TIMER"
            style={{
              width: pillBtn,
              height: pillBtn,
              borderRadius: Math.round(pillBtn / 2),
              backgroundColor: palette.accent,
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: showAddBtn ? 4 : 0,
            }}
          >
            <SvgWidget
              svg={buildPlayPauseSvg(isRunning, '#FFFFFF', pillIcon)}
              style={{ width: pillIcon, height: pillIcon }}
            />
          </FlexWidget>

          {showAddBtn ? (
            <FlexWidget
              clickAction="OPEN_URI"
              clickActionData={{ uri: 'amgfocusflow://quick/menu' }}
              accessibilityLabel="Quick add"
              style={{
                width: pillBtn,
                height: pillBtn,
                borderRadius: Math.round(pillBtn / 2),
                backgroundColor: palette.cardBg,
                borderWidth: 1,
                borderColor: palette.border,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SvgWidget
                svg={buildPlusIconSvg(palette.textMain, pillIcon)}
                style={{ width: pillIcon, height: pillIcon }}
              />
            </FlexWidget>
          ) : null}
        </FlexWidget>
      </TexturedWidgetSurface>
    );
  }

  /* ==================== TIER 3: Medium 4x2 Modular Card ==================== */
  if ((hasLiveSize && h >= 110 && h < 190) || (!hasLiveSize && widgetShape === 'compact_4x2')) {
    const spec4x2 = WIDGET_SIZE_SPECS['4x2'];
    const medTasks = tasks.slice(0, 1);
    const medWishText = resolveTickerLine(cfg, snap);
    const medRadius = Math.max(14, Math.min(30, Number(cfg.cornerRadius) || spec4x2.cornerRadius));
    const safeCornerPad = computeSafeCornerPadding(medRadius, spec4x2.padding);
    const wishSpec = spec4x2.wishBanner;
    const medBtn = spec4x2.actionBtnDp;
    const medIcon = spec4x2.iconDp;
    const medRingSvg = buildProgressRingSvg({
      ratio,
      accent: trackColor,
      trackBg: palette.ringTrack,
      textColor: palette.textMain,
      size: spec4x2.ringDp,
      stroke: 4.5,
    });

    return (
      <TexturedWidgetSurface
        usePhoto={useCustomPhoto}
        photoUri={bgPhotoUri}
        widgetWidth={effW}
        widgetHeight={effH}
        borderRadius={medRadius}
        palette={palette}
        padding={safeCornerPad}
        justifyContent="space-between"
      >
        {/* Top Row: Track/Timer + Tasks + Smiley/Ring */}
        <FlexWidget style={{ width: 'match_parent', flex: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
          <FlexWidget style={{ flex: 1.5, flexDirection: 'column', justifyContent: 'center', marginRight: 6 }}>
            <FlexWidget
              style={{
                width: 'match_parent',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 4,
              }}
            >
              <FlexWidget style={{ flex: 1, marginRight: 5 }}>
                <TextWidget text={trackName} maxLines={1} style={{ fontSize: 9.5 * fontScale, fontWeight: 'bold', color: palette.accent }} />
                {showTimer ? (
                  <TextWidget text={timerStr} maxLines={1} style={{ fontSize: 11 * fontScale, fontWeight: 'bold', color: palette.textMain }} />
                ) : null}
              </FlexWidget>
              <FlexWidget
                clickAction="TOGGLE_TIMER"
                style={{
                  width: medBtn,
                  height: medBtn,
                  borderRadius: Math.round(medBtn / 2),
                  backgroundColor: palette.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <SvgWidget
                  svg={buildPlayPauseSvg(isRunning, '#FFFFFF', Math.max(12, medIcon - 6))}
                  style={{ width: Math.max(12, medIcon - 6), height: Math.max(12, medIcon - 6) }}
                />
              </FlexWidget>
            </FlexWidget>

            <FlexWidget style={{ width: 'match_parent', justifyContent: 'center' }}>
              {medTasks.length === 0 ? (
                renderAttractiveEmptyBox(true)
              ) : (
                medTasks.map((t, idx) => (
                  <ActionableFeedRow
                    key={`md-${t.id || idx}`}
                    task={t}
                    palette={palette}
                    isLast
                    compact
                    fontScale={fontScale}
                  />
                ))
              )}
            </FlexWidget>
          </FlexWidget>

          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
            {showSmiley ? (
              <FlexWidget style={{ marginRight: showRing ? 5 : 0 }}>
                <SmileyCompanionTile
                  smileySvg={smileySvg}
                  companionImg={companionImg}
                  customIconUri={customIconUri}
                  iconShape={iconShape}
                  iconSizeDp={Math.min(spec4x2.smileyDp, iconSizeDp)}
                  iconBorderRing={iconBorderRing}
                  showIconCaption={false}
                  customCaption={iconCaption}
                  mood={smileyMood}
                  palette={palette}
                  compact
                  fontScale={fontScale}
                />
              </FlexWidget>
            ) : null}

            {showRing ? (
              <FlexWidget
                style={{
                  width: 50,
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: palette.cardBg,
                  borderRadius: 12,
                  paddingVertical: 4,
                  paddingHorizontal: 2,
                  borderWidth: 1,
                  borderColor: palette.border,
                }}
              >
                <SvgWidget svg={medRingSvg} style={{ width: spec4x2.ringDp, height: spec4x2.ringDp }} />
                <TextWidget
                  text={`${loggedHours}h`}
                  maxLines={1}
                  style={{ fontSize: 8 * fontScale, fontWeight: 'bold', color: palette.textMain, marginTop: 1 }}
                />
              </FlexWidget>
            ) : null}
          </FlexWidget>
        </FlexWidget>

        {/* Dedicated Corner-Curve-Safe Motivation / Daily Wish Slot (NEVER clipped or pushed out) */}
        {(showTicker || showWishesLine) ? (
          <FlexWidget
            style={{
              width: 'match_parent',
              minHeight: wishSpec.minHeight,
              flexShrink: wishSpec.flexShrink,
              backgroundColor: palette.tickerBg,
              borderRadius: wishSpec.borderRadius,
              paddingHorizontal: wishSpec.padH,
              paddingVertical: wishSpec.padV,
              marginHorizontal: wishSpec.insetH,
              borderWidth: 1,
              borderColor: palette.border,
              justifyContent: 'center',
              marginBottom: 4,
            }}
          >
            <TextWidget
              text={medWishText}
              maxLines={wishSpec.maxLines}
              style={{
                fontSize: 8.5 * fontScale,
                fontWeight: 'bold',
                color: palette.tickerText,
              }}
            />
          </FlexWidget>
        ) : null}

        <FooterUtilityBar
          palette={palette}
          showAddBtn={showAddBtn}
          showVoiceMic={showVoiceMic}
          compact
          fontScale={fontScale}
        />
      </TexturedWidgetSurface>
    );
  }

  /* ==================== TIER 4: Full 4x3 Modular Dashboard ==================== */

  if (templateId === 'checklist') {
    const listTasks = tasks.slice(0, 4);
    return (
      <TexturedWidgetSurface
        usePhoto={useCustomPhoto}
        photoUri={bgPhotoUri}
        widgetWidth={effW}
        widgetHeight={effH}
        borderRadius={cornerRadius}
        palette={palette}
        padding={innerPad + 2}
      >
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 5,
          }}
        >
          <TextWidget
            text={`TASKS · ROUTINES · REMINDERS · 🔥 ${streakDays}d`}
            maxLines={1}
            style={{ fontSize: 9.5 * fontScale, fontWeight: 'bold', color: palette.accent, flex: 1, marginRight: 6 }}
          />
          <FlexWidget clickAction="TAP_SMILEY">
            <SvgWidget svg={smileySvg} style={{ width: 28, height: 28 }} />
          </FlexWidget>
        </FlexWidget>

        <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'column', justifyContent: 'center' }}>
          {listTasks.length === 0 ? (
            renderAttractiveEmptyBox(false)
          ) : (
            listTasks.map((t, idx) => (
              <ActionableFeedRow
                key={`cl-${t.id || idx}`}
                task={t}
                palette={palette}
                isLast={idx === listTasks.length - 1}
                fontScale={fontScale}
              />
            ))
          )}
        </FlexWidget>

        <FooterUtilityBar palette={palette} showAddBtn={showAddBtn} showVoiceMic={showVoiceMic} fontScale={fontScale} />
      </TexturedWidgetSurface>
    );
  }

  if (templateId === 'deep_focus') {
    return (
      <TexturedWidgetSurface
        usePhoto={useCustomPhoto}
        photoUri={bgPhotoUri}
        widgetWidth={effW}
        widgetHeight={effH}
        borderRadius={cornerRadius}
        palette={palette}
        padding={innerPad + 3}
      >
        <FlexWidget
          style={{
            flex: 1,
            width: 'match_parent',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <FlexWidget style={{ flex: 1, flexDirection: 'column', marginRight: 8 }}>
            <TextWidget text={trackName} maxLines={1} style={{ fontSize: 10 * fontScale, fontWeight: 'bold', color: palette.accent }} />
            <TextWidget text={hms} style={{ fontSize: 26 * fontScale, fontWeight: 'bold', color: palette.textMain }} />
            <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <FlexWidget
                style={{
                  backgroundColor: palette.recessedBg,
                  borderRadius: 999,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  marginRight: 5,
                }}
              >
                <TextWidget text={`${loggedHours} / ${targetHours}h`} style={{ fontSize: 9 * fontScale, fontWeight: 'bold', color: palette.textMain }} />
              </FlexWidget>
              {showStreak ? (
                <FlexWidget
                  style={{
                    backgroundColor: palette.recessedBg,
                    borderRadius: 999,
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                  }}
                >
                  <TextWidget text={`🔥 ${streakDays}d`} style={{ fontSize: 9 * fontScale, fontWeight: 'bold', color: palette.accent }} />
                </FlexWidget>
              ) : null}
            </FlexWidget>
          </FlexWidget>

          <FlexWidget style={{ marginRight: 7 }}>
            <SmileyCompanionTile
              smileySvg={smileySvg}
              companionImg={companionImg}
              customIconUri={customIconUri}
              iconShape={iconShape}
              iconSizeDp={iconSizeDp}
              iconBorderRing={iconBorderRing}
              showIconCaption={showIconCaption}
              customCaption={iconCaption}
              mood={smileyMood}
              palette={palette}
              fontScale={fontScale}
            />
          </FlexWidget>

          <FlexWidget
            clickAction="TOGGLE_TIMER"
            style={{
              width: 46,
              height: 46,
              borderRadius: 23,
              backgroundColor: palette.accent,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <SvgWidget svg={buildPlayPauseSvg(isRunning, '#FFFFFF', 18)} style={{ width: 18, height: 18 }} />
          </FlexWidget>
        </FlexWidget>

        <FooterUtilityBar palette={palette} showAddBtn={showAddBtn} showVoiceMic={showVoiceMic} fontScale={fontScale} />
      </TexturedWidgetSurface>
    );
  }

  if (templateId === 'split_note') {
    const splitTasks = tasks.slice(0, 2);
    const note = snap.pinnedStickyNote;
    const noteMeta = getPaperColorMeta(note?.color);

    return (
      <TexturedWidgetSurface
        usePhoto={useCustomPhoto}
        photoUri={bgPhotoUri}
        widgetWidth={effW}
        widgetHeight={effH}
        borderRadius={cornerRadius}
        palette={palette}
        padding={innerPad + 2}
      >
        <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'row' }}>
          <FlexWidget style={{ flex: 1.22, flexDirection: 'column', justifyContent: 'space-between', marginRight: 7 }}>
            <FlexWidget
              style={{
                width: 'match_parent',
                backgroundColor: palette.cardBg,
                borderRadius: 13,
                padding: 7,
                borderWidth: 1,
                borderColor: palette.border,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
                <TextWidget text={trackName} maxLines={1} style={{ fontSize: 8.5 * fontScale, fontWeight: 'bold', color: palette.textMuted }} />
                <TextWidget text={hms} style={{ fontSize: 13.5 * fontScale, fontWeight: 'bold', color: palette.textMain }} />
              </FlexWidget>
              <FlexWidget
                clickAction="TOGGLE_TIMER"
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 13,
                  backgroundColor: palette.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <SvgWidget svg={buildPlayPauseSvg(isRunning, '#FFFFFF', 11)} style={{ width: 11, height: 11 }} />
              </FlexWidget>
            </FlexWidget>

            <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'column', justifyContent: 'center', marginTop: 5 }}>
              {splitTasks.length === 0 ? (
                renderAttractiveEmptyBox(true)
              ) : (
                splitTasks.map((t, idx) => (
                  <ActionableFeedRow
                    key={`sp-${t.id || idx}`}
                    task={t}
                    palette={palette}
                    isLast={idx === splitTasks.length - 1}
                    compact
                    fontScale={fontScale}
                  />
                ))
              )}
            </FlexWidget>
          </FlexWidget>

          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: 'amgfocusflow://quick/sticky' }}
            style={{
              flex: 0.9,
              backgroundColor: noteMeta.hex,
              borderRadius: 13,
              borderWidth: 1,
              borderColor: `${noteMeta.band}66`,
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <FlexWidget
              style={{
                width: 'match_parent',
                backgroundColor: noteMeta.band,
                paddingHorizontal: 8,
                paddingVertical: 4,
              }}
            >
              <TextWidget text="PINNED NOTE" maxLines={1} style={{ fontSize: 7.5, fontWeight: 'bold', color: '#FFFFFF' }} />
            </FlexWidget>
            <FlexWidget style={{ flex: 1, padding: 8 }}>
              <TextWidget
                text={note?.content || 'Tap to stick a quick note'}
                maxLines={5}
                style={{ fontSize: 10 * fontScale, fontWeight: 'bold', color: noteMeta.ink }}
              />
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>

        <FooterUtilityBar palette={palette} showAddBtn={showAddBtn} showVoiceMic={showVoiceMic} fontScale={fontScale} />
      </TexturedWidgetSurface>
    );
  }

  /* Template 1 (Default v4.0): Rearrangeable, Gap-Free, Zero-Clip Modular Hub */
  const classicTasks = tasks.slice(0, 2);
  const ringSvg = buildProgressRingSvg({
    ratio,
    accent: trackColor,
    trackBg: palette.ringTrack,
    textColor: palette.textMain,
    size: 48,
    stroke: 5.5,
  });

  const spec4x3 = WIDGET_SIZE_SPECS['4x3'];
  const tickerText = resolveTickerLine(cfg, snap);
  const safePad4x3 = computeSafeCornerPadding(cornerRadius, Math.max(innerPad, spec4x3.padding));

  const headerSlot = (
    <FlexWidget
      key="slot-header"
      style={{
        width: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 5,
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 6 }}>
        <FlexWidget
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: palette.accent,
            marginRight: 6,
          }}
        />
        <FlexWidget style={{ flexDirection: 'column', flex: 1 }}>
          <TextWidget
            text={showStreak ? `${trackName} · 🔥 ${streakDays}d` : trackName}
            maxLines={1}
            style={{ fontSize: 10 * fontScale, fontWeight: 'bold', color: palette.textMain }}
          />
          {showTimer ? (
            <TextWidget
              text={timerStr}
              maxLines={1}
              style={{ fontSize: 9 * fontScale, fontWeight: 'bold', color: isRunning ? palette.accent : palette.textMuted }}
            />
          ) : null}
        </FlexWidget>
      </FlexWidget>

      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'amgfocusflow://screen/WidgetStudio' }}
          accessibilityLabel="Customize widget"
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            backgroundColor: palette.cardBg,
            borderWidth: 1,
            borderColor: palette.border,
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: 4,
          }}
        >
          <SvgWidget svg={buildGearIconSvg(palette.textMuted, 12)} style={{ width: 12, height: 12 }} />
        </FlexWidget>

        {showVoiceMic ? (
          <VoiceMicButton
            size={24}
            iconSize={12}
            bgColor={palette.cardBg}
            iconColor={palette.accent}
            borderColor={palette.border}
            marginRight={4}
            override={iconOverrides.showVoiceMic}
          />
        ) : null}

        <FlexWidget
          clickAction="TOGGLE_TIMER"
          style={{
            width: 26,
            height: 26,
            borderRadius: 13,
            backgroundColor: palette.accent,
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: showAddBtn ? 4 : 0,
          }}
        >
          <SvgWidget svg={buildPlayPauseSvg(isRunning, '#FFFFFF', 10)} style={{ width: 10, height: 10 }} />
        </FlexWidget>

        {showAddBtn ? <FloatingAddPill accent={palette.accent} label="+ Add" compact fontScale={fontScale} /> : null}
      </FlexWidget>
    </FlexWidget>
  );

  const ringCard = showRing ? (
    <FlexWidget
      key="mid-ring"
      style={{
        width: 72,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: palette.cardBg,
        borderRadius: 14,
        paddingVertical: 5,
        paddingHorizontal: 3,
        borderWidth: 1,
        borderColor: palette.border,
        marginRight: !swapMiddleLR && showTasks ? 6 : 0,
        marginLeft: swapMiddleLR && showTasks ? 6 : 0,
      }}
    >
      <SvgWidget svg={ringSvg} style={{ width: 42, height: 42 }} />
      <TextWidget
        text={`${loggedHours}/${targetHours}h`}
        maxLines={1}
        style={{ fontSize: 8.5 * fontScale, fontWeight: 'bold', color: palette.textMain, marginTop: 2 }}
      />
    </FlexWidget>
  ) : null;

  const tasksCard = showTasks ? (
    <FlexWidget
      key="mid-tasks"
      style={{ flex: 1, flexDirection: 'column', justifyContent: 'center' }}
    >
      {classicTasks.length === 0 ? (
        renderAttractiveEmptyBox(true)
      ) : (
        classicTasks.map((task, idx) => (
          <ActionableFeedRow
            key={`wt-${task.id || idx}`}
            task={task}
            palette={palette}
            isLast={idx === classicTasks.length - 1}
            compact
            fontScale={fontScale}
            iconOverride={iconOverrides.showTasks}
          />
        ))
      )}
    </FlexWidget>
  ) : null;

  const mainSlot = showRing || showTasks ? (
    <FlexWidget
      key="slot-main"
      style={{
        width: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 5,
      }}
    >
      {swapMiddleLR ? [tasksCard, ringCard] : [ringCard, tasksCard]}
    </FlexWidget>
  ) : null;

  const iconCard = showSmiley ? (
    <FlexWidget
      key="bot-icon"
      style={{
        marginRight: !swapBottomLR && (showGraph || (showExam && primaryExam)) ? 6 : 0,
        marginLeft: swapBottomLR && (showGraph || (showExam && primaryExam)) ? 6 : 0,
      }}
    >
      <SmileyCompanionTile
        smileySvg={smileySvg}
        companionImg={companionImg}
        customIconUri={customIconUri}
        iconShape={iconShape}
        iconSizeDp={Math.min(46, iconSizeDp)}
        iconBorderRing={iconBorderRing}
        showIconCaption={showIconCaption}
        customCaption={iconCaption}
        mood={smileyMood}
        palette={palette}
        compact
        fontScale={fontScale}
      />
    </FlexWidget>
  ) : null;

  const rightInsightCard =
    showExam && primaryExam ? (
      <ExamCountdownWidgetBlock key="bot-insight" exam={primaryExam} palette={palette} fontScale={fontScale} />
    ) : showGraph ? (
      <LiveGraphBlock
        key="bot-insight"
        graphInfo={activeGraphInfo}
        graphSvg={graphSvg}
        palette={palette}
        fontScale={fontScale}
        graphWidth={adaptiveGraphW}
        graphHeight={28}
      />
    ) : null;

  const footerSlot =
    iconCard || rightInsightCard ? (
      <FlexWidget
        key="slot-footer"
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          marginBottom: 5,
        }}
      >
        {swapBottomLR ? [rightInsightCard, iconCard] : [iconCard, rightInsightCard]}
      </FlexWidget>
    ) : null;

  const tickerSlot = (showTicker || showWishesLine) ? (
    <FlexWidget
      key="slot-ticker"
      style={{
        width: 'match_parent',
        minHeight: tickerMode === 'wrap' ? Math.max(28, spec4x3.wishBanner.minHeight) : spec4x3.wishBanner.minHeight,
        flexShrink: spec4x3.wishBanner.flexShrink,
        backgroundColor: palette.tickerBg,
        borderRadius: spec4x3.wishBanner.borderRadius,
        paddingHorizontal: spec4x3.wishBanner.padH,
        paddingVertical: spec4x3.wishBanner.padV,
        marginHorizontal: spec4x3.wishBanner.insetH,
        borderWidth: 1,
        borderColor: palette.border,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <TextWidget
        text={tickerText}
        maxLines={spec4x3.wishBanner.maxLines}
        style={{
          fontSize: 8.5 * fontScale,
          fontWeight: 'bold',
          color: palette.tickerText,
        }}
      />
    </FlexWidget>
  ) : null;

  const slotMap = {
    header: headerSlot,
    main: mainSlot,
    footer: footerSlot,
    ticker: tickerSlot,
  };

  return (
    <TexturedWidgetSurface
      usePhoto={useCustomPhoto}
      photoUri={bgPhotoUri}
      widgetWidth={effW}
      widgetHeight={effH}
      borderRadius={cornerRadius}
      palette={palette}
      padding={safePad4x3}
      justifyContent="space-between"
    >
      {blockOrder.map((key) => slotMap[key] || null)}
    </TexturedWidgetSurface>
  );
}
