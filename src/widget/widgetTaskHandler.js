import React from 'react';
import {
  completeWidgetItem,
  deleteWidgetNoteMapping,
  getActiveTimer,
  getAllSettings,
  getAllTasks,
  getAllWorkLogs,
  getExamsWithTopics,
  getReminders,
  getStickyNoteIdForWidget,
  getStickyNotes,
  getTracks,
  getWidgetNoteMap,
  initDatabase,
  missWidgetItem,
  setSetting,
  setWidgetNoteMapping,
  startTimer,
  stopTimer,
  updateStickyNote,
} from '../db/database';
import {
  buildWidgetActiveFeed,
  computeDashboardAnalytics,
  formatDateYYYYMMDD,
  formatTimeHHMM,
} from '../services/taskWindowEngine';
import {
  computeSevenDayGrowthSeries,
  cycleSmileyWidgetInteraction,
  getSmileyWidgetState,
} from '../services/widgetBlocksService';
import { getDailyWish } from '../utils/wishesEngine';
import { buildTheme } from '../theme/tokens';
import { FocusDashboardWidget } from './FocusDashboardWidget';
import { StickyNoteWidget } from './StickyNoteWidget';
import {
  FOCUS_WIDGET_FALLBACK_DIMS,
  FOCUS_WIDGET_NAMES,
  buildWidgetSnapshot,
  pickPinnedStickyNote,
  refreshAllPinnedWidgetsFromDb,
} from './widgetBridge';

const ALL_FOCUS_PROVIDERS = new Set([...FOCUS_WIDGET_NAMES, 'FocusDashboardWidget']);

async function loadFreshDashboardSnapshot() {
  await initDatabase();
  const [settings, tracks, tasks, reminders, workLogs, activeTimer, stickyNotes, smileyState, exams] =
    await Promise.all([
      getAllSettings(),
      getTracks(false),
      getAllTasks(),
      getReminders(),
      getAllWorkLogs(),
      getActiveTimer(),
      getStickyNotes(),
      getSmileyWidgetState(),
      getExamsWithTopics(),
    ]);

  const now = new Date();
  const todayStr = formatDateYYYYMMDD(now);
  const currentTimeStr = formatTimeHHMM(now);
  const widgetFeedItems = buildWidgetActiveFeed(tasks, reminders, todayStr, currentTimeStr);
  const analytics = computeDashboardAnalytics(workLogs, tracks, settings, now, tasks);
  const growthData = computeSevenDayGrowthSeries(workLogs, tasks, now);

  const trackMap = {};
  tracks.forEach((t) => {
    trackMap[Number(t.id)] = t;
  });

  const activeTrack =
    (activeTimer && trackMap[Number(activeTimer.track_id)]) ||
    (settings.widget_primary_track && trackMap[Number(settings.widget_primary_track)]) ||
    tracks[0] ||
    null;

  const elapsedSeconds = activeTimer
    ? Math.max(0, Math.floor((Date.now() - Number(activeTimer.start_ts)) / 1000))
    : 0;

  const baseMode = settings.theme_mode === 'dark' ? 'dark' : 'light';
  const theme = buildTheme(baseMode, settings.color_theme || 'coral', {
    customAccentHex: settings.custom_accent_hex,
  });

  let widgetConfig = {};
  try {
    widgetConfig = JSON.parse(settings.widget_config_json || '{}');
  } catch {
    widgetConfig = {};
  }

  const smileyMood = ['happy', 'heart', 'sad'].includes(settings.smiley_mood)
    ? settings.smiley_mood
    : smileyState?.mood || 'happy';

  return {
    settings,
    tracks,
    activeTimer,
    activeTrack,
    snapshot: buildWidgetSnapshot({
      activeTimer,
      activeTrack,
      monthlyProgress: analytics.monthlyPrimaryProgress,
      widgetFeedItems,
      todayLeisureMinutes: Math.max(0, Number(settings.leisure_today_minutes || 0)),
      leisureCapMinutes: Math.max(5, Number(settings.leisure_cap_min || 45)),
      focusModeEnabled: settings.focus_mode_enabled === 'true',
      elapsedSeconds,
      isDark: theme.isDark,
      accentColor: theme.accent,
      templateId: settings.widget_template_id || 'classic',
      widgetShape: settings.widget_shape || 'card_4x3',
      surfaceStyle: settings.widget_surface_style || 'minimal_ivory',
      widgetConfig,
      streakDays: analytics.streakDays || 0,
      pinnedStickyNote: pickPinnedStickyNote(stickyNotes),
      growthData,
      smileyState,
      companionId: settings.companion_id || 'study_book',
      smileyMood,
      primaryExam: exams[0] || null,
      bgPhotoUri: settings.widget_bg_photo_uri || '',
      bgOverlayMode: settings.widget_bg_overlay_mode || 'dark',
      bgOverlayOpacity: Number(settings.widget_bg_overlay_opacity || 0.52),
      showWishes: settings.show_wishes !== 'false',
      audienceMode: settings.audience_mode || 'hybrid',
      dailyWish: getDailyWish(now, {
        country: settings.user_country || 'India',
        state: settings.user_state || 'Tamil Nadu',
        birthdayMMDD: settings.user_birthday_mmdd || '',
        anniversaryMMDD: settings.user_anniversary_mmdd || '',
        userName: settings.user_name || '',
      }),
    }),
  };
}

async function resolveStickyNoteForWidgetId(widgetId) {
  await initDatabase();
  const [settings, notes, existingMap] = await Promise.all([
    getAllSettings(),
    getStickyNotes(),
    getWidgetNoteMap(),
  ]);

  let targetNote = null;
  if (widgetId != null) {
    const mappedId = await getStickyNoteIdForWidget(widgetId);
    if (mappedId != null) {
      targetNote = notes.find((n) => Number(n.id) === Number(mappedId)) || null;
    }

    if (!targetNote) {
      const pendingId = Number(settings.pending_pin_sticky_note_id || 0);
      if (pendingId > 0) {
        const pendingMatch = notes.find((n) => Number(n.id) === pendingId) || null;
        if (pendingMatch) {
          targetNote = pendingMatch;
          await setSetting('pending_pin_sticky_note_id', '');
        }
      }
    }

    if (!targetNote && notes.length > 0) {
      const usedNoteIds = new Set(existingMap.map((m) => Number(m.sticky_note_id)));
      targetNote =
        notes.find((n) => !usedNoteIds.has(Number(n.id))) ||
        pickPinnedStickyNote(notes);
    }

    if (targetNote) {
      await setWidgetNoteMapping(widgetId, targetNote.id);
    }
  } else {
    targetNote = pickPinnedStickyNote(notes);
  }

  const isDark = settings.theme_mode === 'dark';
  let stickyStyle = null;
  try {
    stickyStyle = JSON.parse(settings.sticky_widget_style_json || '{}');
  } catch {
    stickyStyle = null;
  }

  return { note: targetNote, isDark, stickyStyle };
}

export async function widgetTaskHandler(props) {
  const { widgetInfo, widgetAction, clickAction, clickActionData, renderWidget } = props;
  const widgetName = widgetInfo?.widgetName;
  const widgetId = widgetInfo?.widgetId;
  const rawW = Number(widgetInfo?.width) || 0;
  const rawH = Number(widgetInfo?.height) || 0;

  if (widgetAction === 'WIDGET_DELETED') {
    if (widgetName === 'StickyNoteWidget' && widgetId != null) {
      try {
        await initDatabase();
        await deleteWidgetNoteMapping(widgetId);
      } catch {
        // non-fatal
      }
    }
    return;
  }

  const isSupportedAction =
    widgetAction === 'WIDGET_ADDED' ||
    widgetAction === 'WIDGET_UPDATE' ||
    widgetAction === 'WIDGET_RESIZED' ||
    widgetAction === 'WIDGET_CLICK';

  if (!isSupportedAction) {
    return;
  }

  try {
    if (ALL_FOCUS_PROVIDERS.has(widgetName)) {
      const fb = FOCUS_WIDGET_FALLBACK_DIMS[widgetName] || { width: 320, height: 235 };
      const widgetWidth = rawW > 0 ? rawW : fb.width;
      const widgetHeight = rawH > 0 ? rawH : fb.height;

      let state = await loadFreshDashboardSnapshot();

      if (widgetAction === 'WIDGET_CLICK') {
        if (clickAction === 'TOGGLE_TIMER') {
          if (state.activeTimer) {
            await stopTimer(state.activeTimer.id, state.activeTimer.note || '');
          } else if (state.activeTrack?.id) {
            await startTimer(state.activeTrack.id, '');
            await cycleSmileyWidgetInteraction(true, 'heart');
          }
          state = await loadFreshDashboardSnapshot();
          refreshAllPinnedWidgetsFromDb().catch(() => {});
        } else if (clickAction === 'COMPLETE_TASK' && clickActionData?.taskId != null) {
          // Right-Side ✓ Button: marks is_completed = 1, removes from widget, sets smiley_mood = 'heart' ❤️
          await completeWidgetItem(clickActionData.taskId);
          await cycleSmileyWidgetInteraction(true, 'heart');
          state = await loadFreshDashboardSnapshot();
          refreshAllPinnedWidgetsFromDb().catch(() => {});
        } else if (clickAction === 'MISS_TASK' && clickActionData?.taskId != null) {
          // Left-Side ✕ Button: marks status = 'ABSENT', removes from active list, sets smiley_mood = 'sad' 😢
          await missWidgetItem(clickActionData.taskId);
          await cycleSmileyWidgetInteraction(false, 'sad');
          state = await loadFreshDashboardSnapshot();
          refreshAllPinnedWidgetsFromDb().catch(() => {});
        } else if (clickAction === 'TAP_SMILEY') {
          const currentMood = state.settings.smiley_mood || 'happy';
          const nextMood = currentMood === 'heart' ? 'happy' : 'heart';
          await cycleSmileyWidgetInteraction(nextMood === 'heart', nextMood);
          state = await loadFreshDashboardSnapshot();
          refreshAllPinnedWidgetsFromDb().catch(() => {});
        } else if (clickAction === 'TOGGLE_FOCUS_MODE') {
          const next = state.settings.focus_mode_enabled === 'true' ? 'false' : 'true';
          await setSetting('focus_mode_enabled', next);
          state = await loadFreshDashboardSnapshot();
        }
      }

      renderWidget(
        <FocusDashboardWidget
          snapshot={state.snapshot}
          widgetWidth={widgetWidth}
          widgetHeight={widgetHeight}
        />
      );
      return;
    }

    if (widgetName === 'StickyNoteWidget') {
      let stickyState = await resolveStickyNoteForWidgetId(widgetId);

      if (widgetAction === 'WIDGET_CLICK') {
        if (clickAction === 'TOGGLE_STICKY_DONE' && clickActionData?.noteId) {
          const noteId = Number(clickActionData.noteId);
          const notes = await getStickyNotes();
          const target = notes.find((n) => Number(n.id) === noteId);
          if (target) {
            await updateStickyNote(noteId, {
              is_done: Number(target.is_done) === 1 ? 0 : 1,
            });
          }
          stickyState = await resolveStickyNoteForWidgetId(widgetId);
        } else if (
          clickAction === 'TOGGLE_STICKY_LINE' &&
          clickActionData?.noteId !== undefined &&
          clickActionData?.lineIndex !== undefined
        ) {
          const noteId = Number(clickActionData.noteId);
          const targetIdx = Number(clickActionData.lineIndex);
          const notes = await getStickyNotes();
          const target = notes.find((n) => Number(n.id) === noteId);
          if (target) {
            const lines = String(target.content || '')
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean);
            if (targetIdx >= 0 && targetIdx < lines.length) {
              const currentLine = lines[targetIdx];
              if (/^\[[xX]\]\s*/.test(currentLine)) {
                lines[targetIdx] = currentLine.replace(/^\[[xX]\]\s*/, '');
              } else if (/^✓\s*/.test(currentLine)) {
                lines[targetIdx] = currentLine.replace(/^✓\s*/, '');
              } else if (/^\[\s\]\s*/.test(currentLine)) {
                lines[targetIdx] = currentLine.replace(/^\[\s\]\s*/, '[x] ');
              } else {
                lines[targetIdx] = `[x] ${currentLine}`;
              }
              await updateStickyNote(noteId, { content: lines.join('\n') });
            }
          }
          stickyState = await resolveStickyNoteForWidgetId(widgetId);
        }
      }

      renderWidget(
        <StickyNoteWidget
          note={stickyState.note}
          isDark={stickyState.isDark}
          stickyStyle={stickyState.stickyStyle}
          widgetWidth={rawW}
          widgetHeight={rawH}
        />
      );
    }
  } catch (err) {
    console.warn('Widget task handler error:', err?.message);
  }
}
