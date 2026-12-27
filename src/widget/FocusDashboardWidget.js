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

function resolveTickerLine(cfg = {}) {
  const mode = cfg.tickerMode || 'single';
  if (mode === 'daily_quote') {
    const dayIdx = Math.floor(Date.now() / 86400000) % DAILY_WIDGET_QUOTES.length;
    return DAILY_WIDGET_QUOTES[dayIdx];
  }
  const custom = String(cfg.tickerText || '').trim();
  return custom || DAILY_WIDGET_QUOTES[0];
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

function FooterUtilityBar({ palette, showAddBtn = true, compact = false, fontScale = 1 }) {
  return (
    <FlexWidget
      style={{
        width: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: compact ? 4 : 5,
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

      {showAddBtn ? <FloatingAddPill accent={palette.accent} compact={compact} fontScale={fontScale} /> : null}
    </FlexWidget>
  );
}

function ActionableFeedRow({ task, palette, isLast, compact = false, fontScale = 1 }) {
  const badge = task.badge || '⚡';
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

  const showTimer = cfg.showTimer !== false;
  const showRing = cfg.showRing !== false;
  const showTasks = cfg.showTasks !== false;
  const showSmiley = cfg.showSmiley !== false;
  const showGraph = cfg.showGraph !== false;
  const showExam = cfg.showExam !== false;
  const showStreak = cfg.showStreak !== false;
  const showAddBtn = cfg.showAddBtn !== false && cfg.showStickyBtn !== false;
  const showTicker = cfg.showTicker !== false;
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
  const timerStr = `${hms} · ${isRunning ? 'Active' : 'Ready'}`;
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
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: palette.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <TextWidget text={isRunning ? '❚❚' : '▶'} style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }} />
        </FlexWidget>
        <FloatingAddPill accent={palette.accent} label={isRunning ? compactMin : '+ Add'} compact fontScale={fontScale} />
      </TexturedWidgetSurface>
    );
  }

  /* ==================== TIER 2: Compact One UI Pill (~2x1 or 4x1) ==================== */
  if ((hasLiveSize && h < 110 && w >= 130) || (!hasLiveSize && widgetShape === 'pill_oneui')) {
    return (
      <TexturedWidgetSurface
        usePhoto={useCustomPhoto}
        photoUri={bgPhotoUri}
        widgetWidth={effW}
        widgetHeight={effH}
        borderRadius={999}
        palette={palette}
        padding={7}
        flexDirection="row"
        alignItems="center"
      >
        <FlexWidget style={{ flex: 1, flexDirection: 'column', marginLeft: 5, marginRight: 6 }}>
          <TextWidget
            text={tasks[0] ? `${tasks[0].badge || '⚡'} ${tasks[0].title}` : trackName}
            maxLines={1}
            style={{ fontSize: 9 * fontScale, fontWeight: 'bold', color: palette.accent }}
          />
          <TextWidget
            text={isRunning || Number(snap.elapsedSeconds) > 0 ? hm : `${loggedHours}h`}
            maxLines={1}
            style={{ fontSize: 16 * fontScale, fontWeight: 'bold', color: palette.textMain }}
          />
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginRight: 3 }}>
          <FlexWidget clickAction="TAP_SMILEY" style={{ marginRight: 6 }}>
            <SvgWidget svg={smileySvg} style={{ width: 28, height: 28 }} />
          </FlexWidget>

          <FlexWidget
            clickAction="TOGGLE_TIMER"
            style={{
              width: 28,
              height: 28,
              borderRadius: 14,
              backgroundColor: palette.accent,
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: showAddBtn ? 5 : 0,
            }}
          >
            <TextWidget text={isRunning ? '❚❚' : '▶'} style={{ fontSize: 10, fontWeight: 'bold', color: '#FFFFFF' }} />
          </FlexWidget>

          {showAddBtn ? <FloatingAddPill accent={palette.accent} label="+ Add" compact fontScale={fontScale} /> : null}
        </FlexWidget>
      </TexturedWidgetSurface>
    );
  }

  /* ==================== TIER 3: Medium 4x2 Modular Card ==================== */
  if ((hasLiveSize && h >= 110 && h < 190) || (!hasLiveSize && widgetShape === 'compact_4x2')) {
    const medTasks = tasks.slice(0, 2);
    const medRingSvg = buildProgressRingSvg({
      ratio,
      accent: trackColor,
      trackBg: palette.ringTrack,
      textColor: palette.textMain,
      size: 42,
      stroke: 5,
    });

    return (
      <TexturedWidgetSurface
        usePhoto={useCustomPhoto}
        photoUri={bgPhotoUri}
        widgetWidth={effW}
        widgetHeight={effH}
        borderRadius={cornerRadius}
        palette={palette}
        padding={innerPad}
      >
        <FlexWidget style={{ width: 'match_parent', flex: 1, flexDirection: 'row', alignItems: 'center' }}>
          <FlexWidget style={{ flex: 1.5, flexDirection: 'column', justifyContent: 'space-between', marginRight: 6 }}>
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
                  <TextWidget text={timerStr} maxLines={1} style={{ fontSize: 11.5 * fontScale, fontWeight: 'bold', color: palette.textMain }} />
                ) : null}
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
                <TextWidget text={isRunning ? '❚❚' : '▶'} style={{ fontSize: 9.5, color: '#FFFFFF', fontWeight: 'bold' }} />
              </FlexWidget>
            </FlexWidget>

            <FlexWidget style={{ flex: 1, width: 'match_parent', justifyContent: 'center' }}>
              {medTasks.length === 0 ? (
                renderAttractiveEmptyBox(true)
              ) : (
                medTasks.map((t, idx) => (
                  <ActionableFeedRow
                    key={`md-${t.id || idx}`}
                    task={t}
                    palette={palette}
                    isLast={idx === medTasks.length - 1}
                    compact
                    fontScale={fontScale}
                  />
                ))
              )}
            </FlexWidget>
          </FlexWidget>

          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            {showSmiley ? (
              <FlexWidget style={{ marginRight: showRing ? 5 : 0 }}>
                <SmileyCompanionTile
                  smileySvg={smileySvg}
                  companionImg={companionImg}
                  customIconUri={customIconUri}
                  iconShape={iconShape}
                  iconSizeDp={Math.min(40, iconSizeDp)}
                  iconBorderRing={iconBorderRing}
                  showIconCaption={showIconCaption}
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
                  width: 58,
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: palette.cardBg,
                  borderRadius: 14,
                  paddingVertical: 5,
                  paddingHorizontal: 3,
                  borderWidth: 1,
                  borderColor: palette.border,
                }}
              >
                <SvgWidget svg={medRingSvg} style={{ width: 38, height: 38 }} />
                <TextWidget
                  text={`${loggedHours}/${targetHours}h`}
                  maxLines={1}
                  style={{ fontSize: 8.5 * fontScale, fontWeight: 'bold', color: palette.textMain, marginTop: 2 }}
                />
              </FlexWidget>
            ) : null}
          </FlexWidget>
        </FlexWidget>

        <FooterUtilityBar palette={palette} showAddBtn={showAddBtn} compact fontScale={fontScale} />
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

        <FooterUtilityBar palette={palette} showAddBtn={showAddBtn} fontScale={fontScale} />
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
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: palette.accent,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <TextWidget text={isRunning ? '❚❚' : '▶'} style={{ fontSize: 15, fontWeight: 'bold', color: '#FFFFFF' }} />
          </FlexWidget>
        </FlexWidget>

        <FooterUtilityBar palette={palette} showAddBtn={showAddBtn} fontScale={fontScale} />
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
                <TextWidget text={isRunning ? '❚❚' : '▶'} style={{ fontSize: 9.5, color: '#FFFFFF', fontWeight: 'bold' }} />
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

        <FooterUtilityBar palette={palette} showAddBtn={showAddBtn} fontScale={fontScale} />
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

  const tickerText = resolveTickerLine(cfg);
  const tickerReservedHeight = tickerMode === 'wrap' ? 30 : 21;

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

      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'amgfocusflow://screen/WidgetStudio' }}
          accessibilityLabel="Customize widget"
          style={{
            width: 26,
            height: 26,
            borderRadius: 13,
            backgroundColor: palette.cardBg,
            borderWidth: 1,
            borderColor: palette.border,
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: 5,
          }}
        >
          <TextWidget text="⚙" style={{ fontSize: 11, fontWeight: 'bold', color: palette.textMuted }} />
        </FlexWidget>

        <FlexWidget
          clickAction="TOGGLE_TIMER"
          style={{
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: palette.accent,
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: showAddBtn ? 5 : 0,
          }}
        >
          <TextWidget text={isRunning ? '❚❚' : '▶'} style={{ fontSize: 10, fontWeight: 'bold', color: '#FFFFFF' }} />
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

  const tickerSlot = showTicker ? (
    <FlexWidget
      key="slot-ticker"
      style={{
        width: 'match_parent',
        height: tickerReservedHeight,
        backgroundColor: palette.tickerBg,
        borderRadius: 999,
        paddingHorizontal: 9,
        borderWidth: 1,
        borderColor: palette.border,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <TextWidget
        text={`✨ ${tickerText}`}
        maxLines={tickerMode === 'wrap' ? 2 : 1}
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
      padding={innerPad}
      justifyContent="space-between"
    >
      {blockOrder.map((key) => slotMap[key] || null)}
    </TexturedWidgetSurface>
  );
}
