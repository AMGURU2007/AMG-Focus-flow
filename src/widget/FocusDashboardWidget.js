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

const STICKY_INK = {
  '#FEF08A': '#422006',
  '#BBF7D0': '#064E3B',
  '#FBCFE8': '#831843',
  '#BAE6FD': '#0C4A6E',
  '#E9D5FF': '#4C1D95',
  '#E7D3B3': '#451A03',
};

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

function buildProgressRingSvg({ ratio = 0, accent = '#FF5A36', trackBg = '#DCE2EC', size = 64, stroke = 6 }) {
  const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - clamped);
  const cleanAcc = String(accent || '#FF5A36').slice(0, 7);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${cx}" cy="${cy}" r="${r}" stroke="${trackBg}" stroke-width="${stroke}" fill="none" />
    <circle cx="${cx}" cy="${cy}" r="${r}" stroke="${cleanAcc}" stroke-width="${stroke}" stroke-linecap="round"
      stroke-dasharray="${circ.toFixed(2)} ${circ.toFixed(2)}"
      stroke-dashoffset="${dashOffset.toFixed(2)}"
      transform="rotate(-90 ${cx} ${cy})" fill="none" />
  </svg>`;
}

/**
 * Wraps the rendered widget card inside an `<OverlapWidget>` when `surfaceStyle === 'custom_photo'`
 * so the user's local gallery photo sits underneath the crisp 20%–85% Dark/Light legibility overlay
 * with a `1px` hairline border.
 */
function TexturedWidgetSurface({
  photoUri = '',
  usePhoto = false,
  widgetWidth = 320,
  widgetHeight = 230,
  borderRadius = 26,
  palette,
  padding = 12,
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

function FloatingAddPill({ accent, label = '+ Add', compact = false }) {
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
        paddingHorizontal: compact ? 10 : 13,
        paddingVertical: compact ? 4 : 6,
      }}
    >
      <TextWidget
        text={label}
        maxLines={1}
        style={{ fontSize: compact ? 9.5 : 10.5, fontWeight: 'bold', color: '#FFFFFF' }}
      />
    </FlexWidget>
  );
}

function FooterUtilityBar({ accent, recessedBg, borderCol, textMuted, showAddBtn = true, compact = false }) {
  return (
    <FlexWidget
      style={{
        width: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: compact ? 4 : 6,
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'amgfocusflow://screen/Stats' }}
          style={{
            backgroundColor: recessedBg,
            borderRadius: 999,
            paddingHorizontal: compact ? 8 : 10,
            paddingVertical: compact ? 3 : 5,
            borderWidth: 1,
            borderColor: borderCol,
            marginRight: 6,
          }}
        >
          <TextWidget
            text="Weekly Insights"
            maxLines={1}
            style={{ fontSize: compact ? 8.5 : 9.5, fontWeight: 'bold', color: textMuted }}
          />
        </FlexWidget>

        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'amgfocusflow://screen/WidgetStudio' }}
          style={{
            backgroundColor: recessedBg,
            borderRadius: 999,
            paddingHorizontal: compact ? 8 : 10,
            paddingVertical: compact ? 3 : 5,
            borderWidth: 1,
            borderColor: borderCol,
          }}
        >
          <TextWidget
            text="Customize"
            maxLines={1}
            style={{ fontSize: compact ? 8.5 : 9.5, fontWeight: 'bold', color: textMuted }}
          />
        </FlexWidget>
      </FlexWidget>

      {showAddBtn ? <FloatingAddPill accent={accent} compact={compact} /> : null}
    </FlexWidget>
  );
}

function ActionableFeedRow({ task, recessedBg, borderCol, textMain, textMuted, isLast, compact = false }) {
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
        backgroundColor: recessedBg,
        borderRadius: compact ? 9 : 11,
        paddingVertical: compact ? 3 : 4,
        paddingHorizontal: compact ? 5 : 6,
        marginBottom: isLast ? 0 : compact ? 3 : 4,
        borderWidth: 1,
        borderColor: borderCol,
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
          backgroundColor: '#EF444426',
          borderWidth: 1,
          borderColor: '#EF4444',
          alignItems: 'center',
          justifyContent: 'center',
          marginRight: compact ? 5 : 6,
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
          fontSize: compact ? 9.5 : 10.5,
          fontWeight: 'bold',
          color: textMain || textMuted,
          flex: 1,
          marginRight: compact ? 5 : 6,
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
  mood,
  cardBg,
  borderCol,
  textMuted,
  compact = false,
}) {
  const caption = mood === 'heart' ? '❤️ Yay!' : mood === 'sad' ? '😢 Missed' : '😊 Ready';
  const captionColor = mood === 'heart' ? '#E11D48' : mood === 'sad' ? '#0284C7' : textMuted;
  const imgPx = compact ? 38 : 44;

  return (
    <FlexWidget
      clickAction="TAP_SMILEY"
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: cardBg,
        borderRadius: compact ? 14 : 16,
        paddingVertical: compact ? 4 : 6,
        paddingHorizontal: compact ? 6 : 8,
        borderWidth: 1,
        borderColor: borderCol,
      }}
    >
      {customIconUri && /^file:\/\//i.test(customIconUri) ? (
        <ImageWidget
          image={customIconUri}
          imageWidth={imgPx}
          imageHeight={imgPx}
          radius={10}
          resizeMode="cover"
        />
      ) : companionImg ? (
        <ImageWidget
          image={companionImg}
          imageWidth={imgPx}
          imageHeight={imgPx}
          resizeMode="contain"
        />
      ) : (
        <SvgWidget
          svg={smileySvg}
          style={{ width: imgPx, height: imgPx }}
        />
      )}
      <TextWidget
        text={caption}
        maxLines={1}
        style={{ fontSize: 8.5, fontWeight: 'bold', color: captionColor, marginTop: 1 }}
      />
    </FlexWidget>
  );
}

function ExamCountdownWidgetBlock({ exam, accent, cardBg, recessedBg, borderCol, textMain, textMuted }) {
  if (!exam) return null;
  const daysText =
    exam.daysLeft < 0
      ? 'Done'
      : exam.daysLeft === 0
        ? 'TODAY'
        : `${exam.daysLeft}d left`;
  const pct = Math.max(4, Math.min(100, Number(exam.readinessPct) || 0));

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'amgfocusflow://screen/Tasks' }}
      style={{
        flex: 1,
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: cardBg,
        borderRadius: 14,
        paddingVertical: 6,
        paddingHorizontal: 9,
        borderWidth: 1,
        borderColor: borderCol,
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
        <TextWidget
          text={`🎓 ${exam.title}`}
          maxLines={1}
          style={{ fontSize: 9, fontWeight: 'bold', color: textMain, flex: 1, marginRight: 4 }}
        />
        <TextWidget
          text={`${daysText} · ${exam.readinessPct}%`}
          maxLines={1}
          style={{ fontSize: 8.5, fontWeight: 'bold', color: accent }}
        />
      </FlexWidget>
      <FlexWidget
        style={{
          width: 'match_parent',
          height: 5,
          borderRadius: 3,
          backgroundColor: recessedBg,
          flexDirection: 'row',
          overflow: 'hidden',
        }}
      >
        <FlexWidget
          style={{
            width: `${pct}%`,
            height: 5,
            borderRadius: 3,
            backgroundColor: '#10B981',
          }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}

function LiveGraphBlock({ graphInfo, graphSvg, cardBg, borderCol, textMuted, accent, compact = false }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'amgfocusflow://screen/Stats' }}
      style={{
        flex: 1,
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: cardBg,
        borderRadius: compact ? 14 : 16,
        paddingVertical: compact ? 5 : 7,
        paddingHorizontal: compact ? 8 : 10,
        borderWidth: 1,
        borderColor: borderCol,
      }}
    >
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 2,
        }}
      >
        <TextWidget
          text={graphInfo.title}
          maxLines={1}
          style={{ fontSize: 8.5, fontWeight: 'bold', color: textMuted }}
        />
        <TextWidget
          text={`${graphInfo.primaryValue} (${graphInfo.deltaLabel})`}
          maxLines={1}
          style={{ fontSize: 8.5, fontWeight: 'bold', color: accent }}
        />
      </FlexWidget>
      <SvgWidget
        svg={graphSvg}
        style={{ width: compact ? 104 : 124, height: compact ? 28 : 34 }}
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
  const opacity = Number.isFinite(Number(cfg.opacity)) ? Number(cfg.opacity) : 0.86;
  const cornerRadius = Math.max(16, Math.min(36, Number(cfg.cornerRadius) || 26));

  const bgPhotoUri = String(snap.bgPhotoUri || '');
  const bgOverlayMode = snap.bgOverlayMode === 'light' ? 'light' : 'dark';
  const bgOverlayOpacity = Number(snap.bgOverlayOpacity) || 0.52;
  const useCustomPhoto = surfaceStyle === 'custom_photo' && Boolean(bgPhotoUri);

  const isDark = Boolean(snap.isDark);
  const accent = (cfg.customAccent || snap.accentColor || '#FF5A36').slice(0, 7);
  const trackColor = (cfg.customAccent || snap.activeTrackColor || accent).slice(0, 7);
  const palette = resolveModularWidgetPalette({
    surfaceStyle: useCustomPhoto ? 'custom_photo' : surfaceStyle,
    isDark,
    opacity,
    accentColor: accent,
    photoOverlayMode: bgOverlayMode,
    photoOverlayOpacity: bgOverlayOpacity,
  });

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
    accent,
    eyeDir: isRunning ? 'up' : smileyState.eyeDir || 'right',
    size: 46,
  });

  const renderAttractiveEmptyBox = (compact = false) => (
    <FlexWidget
      style={{
        width: 'match_parent',
        backgroundColor: palette.cardBg,
        borderRadius: compact ? 11 : 14,
        paddingVertical: compact ? 6 : 9,
        paddingHorizontal: compact ? 7 : 10,
        borderWidth: 1,
        borderColor: palette.border,
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      <TextWidget
        text="Fresh day — ready to shine!"
        maxLines={1}
        style={{
          fontSize: compact ? 9.5 : 10.5,
          fontWeight: 'bold',
          color: palette.textMain,
          marginBottom: 2,
        }}
      />
      <TextWidget
        text="Plan your Top 3 or start a focus sprint"
        maxLines={1}
        style={{
          fontSize: compact ? 8 : 9,
          color: palette.textMuted,
          marginBottom: compact ? 4 : 6,
        }}
      />
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'amgfocusflow://quick/menu' }}
          style={{
            backgroundColor: accent,
            borderRadius: 999,
            paddingHorizontal: compact ? 8 : 10,
            paddingVertical: compact ? 3 : 4,
            marginRight: 6,
          }}
        >
          <TextWidget
            text="+ Add Task"
            maxLines={1}
            style={{ fontSize: compact ? 8.5 : 9, fontWeight: 'bold', color: '#FFFFFF' }}
          />
        </FlexWidget>
        <FlexWidget
          clickAction="TOGGLE_TIMER"
          style={{
            backgroundColor: palette.recessedBg,
            borderRadius: 999,
            paddingHorizontal: compact ? 8 : 10,
            paddingVertical: compact ? 3 : 4,
            borderWidth: 1,
            borderColor: palette.border,
          }}
        >
          <TextWidget
            text={isRunning ? '❚❚ Active' : '▶ Start 25m'}
            maxLines={1}
            style={{ fontSize: compact ? 8.5 : 9, fontWeight: 'bold', color: palette.textMain }}
          />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );

  const activeGraphInfo = snap.growthData || {
    mode: 'focus',
    title: '7D FOCUS GROWTH',
    primaryValue: `${loggedHours}h`,
    deltaLabel: '+12%',
    isPositive: true,
    values: [14, 22, 18, 28, 32, 26, 38],
  };

  const graphSvg = buildLiveGraphSvg({
    values: activeGraphInfo.values,
    accent,
    trackColor: palette.ringTrack,
    width: 124,
    height: 34,
  });

  const w = Number(widgetWidth) || 0;
  const h = Number(widgetHeight) || 0;
  const hasLiveSize = w > 0 && h > 0;
  const effW = w > 0 ? w : 320;
  const effH = h > 0 ? h : 230;

  /* ==================== TIER 1: Tiny Square (w < 130 && h < 110, ~1x1) ==================== */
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
            backgroundColor: accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <TextWidget text={isRunning ? '❚❚' : '▶'} style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }} />
        </FlexWidget>
        <FloatingAddPill accent={accent} label={isRunning ? compactMin : '+ Add'} compact />
      </TexturedWidgetSurface>
    );
  }

  /* ==================== TIER 2: Compact One UI Pill (h < 110 && w >= 130, ~2x1 or 4x1) ==================== */
  if ((hasLiveSize && h < 110 && w >= 130) || (!hasLiveSize && widgetShape === 'pill_oneui')) {
    return (
      <TexturedWidgetSurface
        usePhoto={useCustomPhoto}
        photoUri={bgPhotoUri}
        widgetWidth={effW}
        widgetHeight={effH}
        borderRadius={999}
        palette={palette}
        padding={8}
        flexDirection="row"
        alignItems="center"
      >
        <FlexWidget style={{ flex: 1, flexDirection: 'column', marginLeft: 5, marginRight: 6 }}>
          <TextWidget
            text={tasks[0] ? `${tasks[0].badge || '⚡'} ${tasks[0].title}` : trackName}
            maxLines={1}
            style={{ fontSize: 9, fontWeight: 'bold', color: accent }}
          />
          <TextWidget
            text={isRunning || Number(snap.elapsedSeconds) > 0 ? hm : `${loggedHours}h`}
            maxLines={1}
            style={{ fontSize: 16.5, fontWeight: 'bold', color: palette.textMain }}
          />
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginRight: 4 }}>
          <FlexWidget clickAction="TAP_SMILEY" style={{ marginRight: 6 }}>
            <SvgWidget svg={smileySvg} style={{ width: 30, height: 30 }} />
          </FlexWidget>

          <FlexWidget
            clickAction="TOGGLE_TIMER"
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: accent,
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: showAddBtn ? 6 : 0,
            }}
          >
            <TextWidget text={isRunning ? '❚❚' : '▶'} style={{ fontSize: 10, fontWeight: 'bold', color: '#FFFFFF' }} />
          </FlexWidget>

          {showAddBtn ? <FloatingAddPill accent={accent} label="+ Add" compact /> : null}
        </FlexWidget>
      </TexturedWidgetSurface>
    );
  }

  /* ==================== TIER 3: Medium 4x2 Modular Card (110 <= h < 190) ==================== */
  if ((hasLiveSize && h >= 110 && h < 190) || (!hasLiveSize && widgetShape === 'compact_4x2')) {
    const medTasks = tasks.slice(0, 2);
    const medRingSvg = buildProgressRingSvg({
      ratio,
      accent: trackColor,
      trackBg: palette.ringTrack,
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
        padding={10}
      >
        <FlexWidget style={{ width: 'match_parent', flex: 1, flexDirection: 'row', alignItems: 'center' }}>
          <FlexWidget style={{ flex: 1.45, flexDirection: 'column', justifyContent: 'space-between', marginRight: 8 }}>
            <FlexWidget
              style={{
                width: 'match_parent',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 4,
              }}
            >
              <FlexWidget style={{ flex: 1, marginRight: 6 }}>
                <TextWidget text={trackName} maxLines={1} style={{ fontSize: 9.5, fontWeight: 'bold', color: accent }} />
                {showTimer ? (
                  <TextWidget text={timerStr} maxLines={1} style={{ fontSize: 12, fontWeight: 'bold', color: palette.textMain }} />
                ) : null}
              </FlexWidget>
              <FlexWidget
                clickAction="TOGGLE_TIMER"
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  backgroundColor: accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <TextWidget text={isRunning ? '❚❚' : '▶'} style={{ fontSize: 10, color: '#FFFFFF', fontWeight: 'bold' }} />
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
                    recessedBg={palette.recessedBg}
                    borderCol={palette.border}
                    textMain={palette.textMain}
                    textMuted={palette.textMuted}
                    isLast={idx === medTasks.length - 1}
                    compact
                  />
                ))
              )}
            </FlexWidget>
          </FlexWidget>

          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            {showSmiley ? (
              <FlexWidget style={{ marginRight: showRing ? 6 : 0 }}>
                <SmileyCompanionTile
                  smileySvg={smileySvg}
                  companionImg={companionImg}
                  customIconUri={customIconUri}
                  mood={smileyMood}
                  cardBg={palette.cardBg}
                  borderCol={palette.border}
                  textMuted={palette.textMuted}
                  compact
                />
              </FlexWidget>
            ) : null}

            {showRing ? (
              <FlexWidget
                style={{
                  width: 60,
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: palette.cardBg,
                  borderRadius: 14,
                  paddingVertical: 5,
                  paddingHorizontal: 4,
                  borderWidth: 1,
                  borderColor: palette.border,
                }}
              >
                <SvgWidget svg={medRingSvg} style={{ width: 38, height: 38 }} />
                <TextWidget
                  text={`${loggedHours}/${targetHours}h`}
                  maxLines={1}
                  style={{ fontSize: 8.5, fontWeight: 'bold', color: palette.textMain, marginTop: 2 }}
                />
              </FlexWidget>
            ) : null}
          </FlexWidget>
        </FlexWidget>

        <FooterUtilityBar
          accent={accent}
          recessedBg={palette.recessedBg}
          borderCol={palette.border}
          textMuted={palette.textMuted}
          showAddBtn={showAddBtn}
          compact
        />
      </TexturedWidgetSurface>
    );
  }

  /* ==================== TIER 4: Full 4x3 Modular Dashboard (h >= 190) ==================== */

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
        padding={12}
      >
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 6,
          }}
        >
          <TextWidget
            text={`TASKS · ROUTINES · REMINDERS · 🔥 ${streakDays}d`}
            maxLines={1}
            style={{ fontSize: 10, fontWeight: 'bold', color: accent, flex: 1, marginRight: 6 }}
          />
          <FlexWidget clickAction="TAP_SMILEY">
            <SvgWidget svg={smileySvg} style={{ width: 30, height: 30 }} />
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
                recessedBg={palette.recessedBg}
                borderCol={palette.border}
                textMain={palette.textMain}
                textMuted={palette.textMuted}
                isLast={idx === listTasks.length - 1}
              />
            ))
          )}
        </FlexWidget>

        <FooterUtilityBar
          accent={accent}
          recessedBg={palette.recessedBg}
          borderCol={palette.border}
          textMuted={palette.textMuted}
          showAddBtn={showAddBtn}
        />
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
        padding={13}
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
          <FlexWidget style={{ flex: 1, flexDirection: 'column', marginRight: 10 }}>
            <TextWidget text={trackName} maxLines={1} style={{ fontSize: 10.5, fontWeight: 'bold', color: accent }} />
            <TextWidget text={hms} style={{ fontSize: 27, fontWeight: 'bold', color: palette.textMain }} />
            <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <FlexWidget
                style={{
                  backgroundColor: palette.recessedBg,
                  borderRadius: 999,
                  paddingHorizontal: 9,
                  paddingVertical: 3,
                  marginRight: 6,
                }}
              >
                <TextWidget text={`${loggedHours} / ${targetHours}h`} style={{ fontSize: 9.5, fontWeight: 'bold', color: palette.textMain }} />
              </FlexWidget>
              {showStreak ? (
                <FlexWidget
                  style={{
                    backgroundColor: palette.recessedBg,
                    borderRadius: 999,
                    paddingHorizontal: 9,
                    paddingVertical: 3,
                  }}
                >
                  <TextWidget text={`🔥 ${streakDays}d`} style={{ fontSize: 9.5, fontWeight: 'bold', color: accent }} />
                </FlexWidget>
              ) : null}
            </FlexWidget>
          </FlexWidget>

          <FlexWidget style={{ marginRight: 8 }}>
            <SmileyCompanionTile
              smileySvg={smileySvg}
              mood={smileyMood}
              cardBg={palette.cardBg}
              borderCol={palette.border}
              textMuted={palette.textMuted}
            />
          </FlexWidget>

          <FlexWidget
            clickAction="TOGGLE_TIMER"
            style={{
              width: 50,
              height: 50,
              borderRadius: 25,
              backgroundColor: accent,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <TextWidget text={isRunning ? '❚❚' : '▶'} style={{ fontSize: 16, fontWeight: 'bold', color: '#FFFFFF' }} />
          </FlexWidget>
        </FlexWidget>

        <FooterUtilityBar
          accent={accent}
          recessedBg={palette.recessedBg}
          borderCol={palette.border}
          textMuted={palette.textMuted}
          showAddBtn={showAddBtn}
        />
      </TexturedWidgetSurface>
    );
  }

  if (templateId === 'split_note') {
    const splitTasks = tasks.slice(0, 2);
    const note = snap.pinnedStickyNote;
    const noteBg = note?.color || '#FEF08A';
    const noteInk = STICKY_INK[noteBg] || '#422006';

    return (
      <TexturedWidgetSurface
        usePhoto={useCustomPhoto}
        photoUri={bgPhotoUri}
        widgetWidth={effW}
        widgetHeight={effH}
        borderRadius={cornerRadius}
        palette={palette}
        padding={12}
      >
        <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'row' }}>
          <FlexWidget style={{ flex: 1.2, flexDirection: 'column', justifyContent: 'space-between', marginRight: 8 }}>
            <FlexWidget
              style={{
                width: 'match_parent',
                backgroundColor: palette.cardBg,
                borderRadius: 14,
                padding: 7,
                borderWidth: 1,
                borderColor: palette.border,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
                <TextWidget text={trackName} maxLines={1} style={{ fontSize: 8.5, fontWeight: 'bold', color: palette.textMuted }} />
                <TextWidget text={hms} style={{ fontSize: 14, fontWeight: 'bold', color: palette.textMain }} />
              </FlexWidget>
              <FlexWidget clickAction="TAP_SMILEY" style={{ marginRight: 5 }}>
                <SvgWidget svg={smileySvg} style={{ width: 24, height: 24 }} />
              </FlexWidget>
              <FlexWidget
                clickAction="TOGGLE_TIMER"
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 13,
                  backgroundColor: accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <TextWidget text={isRunning ? '❚❚' : '▶'} style={{ fontSize: 9.5, color: '#FFFFFF', fontWeight: 'bold' }} />
              </FlexWidget>
            </FlexWidget>

            <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'column', justifyContent: 'center', marginTop: 5 }}>
              {splitTasks.length === 0 ? (
                <FlexWidget style={{ backgroundColor: palette.recessedBg, borderRadius: 10, padding: 8, alignItems: 'center' }}>
                  <TextWidget text="No active tasks" style={{ fontSize: 9.5, color: palette.textMuted }} />
                </FlexWidget>
              ) : (
                splitTasks.map((t, idx) => (
                  <ActionableFeedRow
                    key={`sp-${t.id || idx}`}
                    task={t}
                    recessedBg={palette.recessedBg}
                    borderCol={palette.border}
                    textMain={palette.textMain}
                    textMuted={palette.textMuted}
                    isLast={idx === splitTasks.length - 1}
                    compact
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
              backgroundColor: noteBg,
              borderRadius: 14,
              padding: 9,
              borderWidth: 1,
              borderColor: '#0F172A1A',
              flexDirection: 'column',
              justifyContent: 'flex-start',
            }}
          >
            <TextWidget text="📌 PINNED NOTE" style={{ fontSize: 8, fontWeight: 'bold', color: noteInk, marginBottom: 4 }} />
            <TextWidget
              text={note?.content || 'Tap to stick a quick note'}
              maxLines={4}
              style={{ fontSize: 10.5, fontWeight: 'bold', color: noteInk }}
            />
          </FlexWidget>
        </FlexWidget>

        <FooterUtilityBar
          accent={accent}
          recessedBg={palette.recessedBg}
          borderCol={palette.border}
          textMuted={palette.textMuted}
          showAddBtn={showAddBtn}
        />
      </TexturedWidgetSurface>
    );
  }

  /* Template 1 (Default): Full Modular Hub */
  const classicTasks = tasks.slice(0, 2);
  const ringSvg = buildProgressRingSvg({
    ratio,
    accent: trackColor,
    trackBg: palette.ringTrack,
    size: 48,
    stroke: 5.5,
  });

  return (
    <TexturedWidgetSurface
      usePhoto={useCustomPhoto}
      photoUri={bgPhotoUri}
      widgetWidth={effW}
      widgetHeight={effH}
      borderRadius={cornerRadius}
      palette={palette}
      padding={12}
    >
      {/* Top Row */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 6 }}>
          <FlexWidget
            style={{
              width: 9,
              height: 9,
              borderRadius: 5,
              backgroundColor: trackColor,
              marginRight: 7,
            }}
          />
          <FlexWidget style={{ flexDirection: 'column', flex: 1 }}>
            <TextWidget
              text={showStreak ? `${trackName} · 🔥 ${streakDays}d` : trackName}
              maxLines={1}
              style={{ fontSize: 10.5, fontWeight: 'bold', color: palette.textMain }}
            />
            {showTimer ? (
              <TextWidget
                text={timerStr}
                maxLines={1}
                style={{ fontSize: 9.5, fontWeight: 'bold', color: isRunning ? accent : palette.textMuted }}
              />
            ) : null}
          </FlexWidget>
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
          <FlexWidget
            clickAction="TOGGLE_TIMER"
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: accent,
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: showAddBtn ? 6 : 0,
            }}
          >
            <TextWidget text={isRunning ? '❚❚' : '▶'} style={{ fontSize: 10.5, fontWeight: 'bold', color: '#FFFFFF' }} />
          </FlexWidget>

          {showAddBtn ? <FloatingAddPill accent={accent} label="+ Add" /> : null}
        </FlexWidget>
      </FlexWidget>

      {/* Middle Row: Progress Ring + Tasks/Routines/Reminders (✕ / ✓) */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          marginVertical: 5,
          flex: 1,
        }}
      >
        {showRing ? (
          <FlexWidget
            style={{
              width: 74,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: palette.cardBg,
              borderRadius: 15,
              paddingVertical: 5,
              paddingHorizontal: 4,
              borderWidth: 1,
              borderColor: palette.border,
              marginRight: 8,
            }}
          >
            <SvgWidget svg={ringSvg} style={{ width: 42, height: 42 }} />
            <TextWidget
              text={`${loggedHours}/${targetHours}h`}
              maxLines={1}
              style={{ fontSize: 9, fontWeight: 'bold', color: palette.textMain, marginTop: 2 }}
            />
          </FlexWidget>
        ) : null}

        {showTasks ? (
          <FlexWidget style={{ flex: 1, flexDirection: 'column', justifyContent: 'center' }}>
            {classicTasks.length === 0 ? (
              renderAttractiveEmptyBox(true)
            ) : (
              classicTasks.map((task, idx) => (
                <ActionableFeedRow
                  key={`wt-${task.id || idx}`}
                  task={task}
                  recessedBg={palette.recessedBg}
                  borderCol={palette.border}
                  textMain={palette.textMain}
                  textMuted={palette.textMuted}
                  isLast={idx === classicTasks.length - 1}
                  compact
                />
              ))
            )}
          </FlexWidget>
        ) : null}
      </FlexWidget>

      {/* Bottom Row: Reactive Smiley + Exam Readiness (if exam exists & enabled) OR 7D Focus Growth + Customize */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {showSmiley ? (
          <FlexWidget style={{ marginRight: 7 }}>
            <SmileyCompanionTile
              smileySvg={smileySvg}
              companionImg={companionImg}
              customIconUri={customIconUri}
              mood={smileyMood}
              cardBg={palette.cardBg}
              borderCol={palette.border}
              textMuted={palette.textMuted}
              compact
            />
          </FlexWidget>
        ) : null}

        {showExam && primaryExam ? (
          <ExamCountdownWidgetBlock
            exam={primaryExam}
            accent={accent}
            cardBg={palette.cardBg}
            recessedBg={palette.recessedBg}
            borderCol={palette.border}
            textMain={palette.textMain}
            textMuted={palette.textMuted}
          />
        ) : showGraph ? (
          <LiveGraphBlock
            graphInfo={activeGraphInfo}
            graphSvg={graphSvg}
            cardBg={palette.cardBg}
            borderCol={palette.border}
            textMuted={palette.textMuted}
            accent={accent}
            compact
          />
        ) : (
          <FlexWidget style={{ flex: 1 }} />
        )}

        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'amgfocusflow://screen/WidgetStudio' }}
          style={{
            marginLeft: 6,
            backgroundColor: palette.recessedBg,
            borderRadius: 12,
            paddingHorizontal: 8,
            paddingVertical: 6,
            borderWidth: 1,
            borderColor: palette.border,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <TextWidget text="⚙" style={{ fontSize: 12, fontWeight: 'bold', color: palette.textMuted }} />
        </FlexWidget>
      </FlexWidget>

      {cfg.showTicker !== false && cfg.tickerText ? (
        <FlexWidget
          style={{
            width: 'match_parent',
            marginTop: 5,
            backgroundColor: palette.recessedBg,
            borderRadius: 999,
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderWidth: 1,
            borderColor: palette.border,
          }}
        >
          <TextWidget
            text={`✨ ${String(cfg.tickerText)}`}
            maxLines={1}
            style={{ fontSize: 8.5, fontWeight: 'bold', color: accent }}
          />
        </FlexWidget>
      ) : null}
    </TexturedWidgetSurface>
  );
}
