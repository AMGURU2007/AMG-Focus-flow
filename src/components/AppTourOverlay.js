import React, { useEffect, useState } from 'react';
import {
  Dimensions,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import NeuButton from './NeuButton';

const TOUR_STEPS = [
  {
    key: 'home_dashboard',
    tab: 'Home',
    targetId: 'home_header',
    icon: 'home',
    title: '1. Home Dashboard',
    body: 'Track your Active Window, Daily Time Split, 30-Day Habit Heatmap, Streak, and Schedule Mode on one locked dashboard.',
    fallbackRect: (screen, insets) => ({
      x: 16,
      y: insets.top + 10,
      width: screen.width - 32,
      height: 126,
    }),
  },
  {
    key: 'home_quick_grid',
    tab: 'Home',
    targetId: 'home_quick_actions',
    icon: 'apps',
    title: '2. Quick Actions (4×2 Grid)',
    body: 'All 8 tools sit in plain sight — Task, Yoga/25m, Themes, Widgets, Notes, Sticky, Remind, and Brain Dump. Tap "Shapes & Order" to swap positions or styles.',
    fallbackRect: (screen, insets) => ({
      x: 16,
      y: insets.top + 320,
      width: screen.width - 32,
      height: 150,
    }),
  },
  {
    key: 'theme_settings',
    tab: 'ThemeSettings',
    targetId: 'theme_settings_header',
    icon: 'color-palette',
    title: '3. Theme Settings',
    body: 'Choose from 22 realistic 3D mascots, birds, flowers, trees & heritage icons plus 14 color palettes, OLED black mode, and instant live previews.',
    fallbackRect: (screen, insets) => ({
      x: 16,
      y: insets.top + 80,
      width: screen.width - 32,
      height: 180,
    }),
  },
  {
    key: 'widget_studio',
    tab: 'WidgetStudio',
    targetId: 'studio_preview',
    icon: 'grid',
    title: '4. Widget Studio',
    body: 'Design home-screen widgets with color patterns, custom sizes, reorderable sections, running motivational text & optional custom icon images (≤500 KB).',
    fallbackRect: (screen, insets) => ({
      x: 16,
      y: insets.top + 74,
      width: screen.width - 32,
      height: 190,
    }),
  },
  {
    key: 'tasks_exam_prep',
    tab: 'Tasks',
    targetId: 'tasks_segment',
    icon: 'checkbox',
    title: '5. Tasks, Routines & Exam Prep',
    body: 'Schedule From/To times, combine Daily Routines, track Exam Countdown & 1-3-7 revisions, and launch Pomodoro & Yoga timers.',
    fallbackRect: (screen, insets) => ({
      x: 16,
      y: insets.top + 86,
      width: screen.width - 32,
      height: 60,
    }),
  },
  {
    key: 'sticky_notes',
    tab: 'StickyNotes',
    targetId: 'sticky_board_header',
    icon: 'document-text',
    title: '6. Realistic Paper Sticky Notes',
    body: 'Create crisp pushpin, tape, torn, lined & curled-corner notes and pin multiple independent notes onto your Android home screen.',
    fallbackRect: (screen, insets) => ({
      x: 16,
      y: insets.top + 76,
      width: screen.width - 32,
      height: 220,
    }),
  },
  {
    key: 'voice_notes',
    tab: 'Notes',
    targetId: 'voice_notes_header',
    icon: 'mic',
    title: '7. Voice & Thinking Notes',
    body: 'Dictate hands-free in any language or use Thinking Frameworks, saved 100% offline on your device.',
    fallbackRect: (screen, insets) => ({
      x: 16,
      y: insets.top + 76,
      width: screen.width - 32,
      height: 180,
    }),
  },
  {
    key: 'settings_alerts',
    tab: 'Settings',
    targetId: 'settings_alerts',
    icon: 'settings',
    title: '8. Permissions & Daily Alerts',
    body: 'Set your wake-up time, positive nudges, biometric lock, and tap "Replay Full App Tour" anytime to revisit this guide.',
    fallbackRect: (screen, insets) => ({
      x: 16,
      y: screen.height * 0.42,
      width: screen.width - 32,
      height: 180,
    }),
  },
];

export default function AppTourOverlay({
  visible,
  navigationRef,
  measureTourTarget,
  theme,
  onFinish,
}) {
  const insets = useSafeAreaInsets();
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState(null);

  const screen = Dimensions.get('window');

  useEffect(() => {
    if (!visible) return;
    setStepIdx(0);
  }, [visible]);

  useEffect(() => {
    if (!visible) return undefined;
    let cancelled = false;
    const step = TOUR_STEPS[stepIdx];
    if (step?.tab && navigationRef?.isReady?.()) {
      navigationRef.navigate(step.tab);
    }
    setRect(null);

    const tryMeasure = async (attempt = 0) => {
      if (cancelled || !step) return;
      const measured = measureTourTarget
        ? await measureTourTarget(step.targetId)
        : null;
      if (cancelled) return;
      if (measured && measured.width > 0 && measured.height > 0) {
        setRect(measured);
      } else if (attempt < 5) {
        setTimeout(() => tryMeasure(attempt + 1), 200);
      } else if (step.fallbackRect) {
        // Graceful fallback so the highlight + chat bubble never silently fail
        setRect(step.fallbackRect(screen, insets));
      }
    };

    const timer = setTimeout(() => tryMeasure(0), 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [visible, stepIdx, navigationRef, measureTourTarget]);

  if (!visible) return null;

  const step = TOUR_STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  const pad = 6;
  const spot = rect
    ? {
        x: Math.max(4, rect.x - pad),
        y: Math.max(4, rect.y - pad),
        w: Math.min(screen.width - 8, rect.width + pad * 2),
        h: Math.min(screen.height - 16, rect.height + pad * 2),
      }
    : null;

  const dimColor = 'rgba(10, 12, 18, 0.64)';
  const bubbleHeight = 166;
  const spaceBelow = spot
    ? screen.height - (spot.y + spot.h) - (Math.max(10, insets.bottom) + 20)
    : 0;
  const placeBelow = !spot || spaceBelow >= bubbleHeight + 18;

  const bubbleTop = spot
    ? placeBelow
      ? Math.min(screen.height - bubbleHeight - Math.max(18, insets.bottom + 12), spot.y + spot.h + 14)
      : Math.max(insets.top + 14, spot.y - bubbleHeight - 14)
    : undefined;

  const arrowLeft = spot
    ? Math.max(28, Math.min(screen.width - 44, spot.x + spot.w / 2 - 8))
    : screen.width / 2 - 8;

  return (
    <View style={styles.root} pointerEvents="box-none">
      {/* 4-Rect Spotlight Dim Backdrop */}
      {spot ? (
        <>
          <View style={[styles.dim, { top: 0, left: 0, right: 0, height: spot.y, backgroundColor: dimColor }]} />
          <View style={[styles.dim, { top: spot.y, left: 0, width: spot.x, height: spot.h, backgroundColor: dimColor }]} />
          <View style={[styles.dim, { top: spot.y, left: spot.x + spot.w, right: 0, height: spot.h, backgroundColor: dimColor }]} />
          <View style={[styles.dim, { top: spot.y + spot.h, left: 0, right: 0, bottom: 0, backgroundColor: dimColor }]} />

          {/* Glowing Highlight Ring */}
          <View
            pointerEvents="none"
            style={[
              styles.spotlightRing,
              {
                top: spot.y,
                left: spot.x,
                width: spot.w,
                height: spot.h,
                borderColor: theme.accent,
                shadowColor: theme.accent,
              },
            ]}
          />
        </>
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: dimColor }]} />
      )}

      {/* Chat-Style Explanation Bubble with Pointer Arrow */}
      <View
        style={[
          styles.tooltipWrap,
          bubbleTop !== undefined
            ? { top: bubbleTop }
            : { bottom: Math.max(16, insets.bottom) + 74 },
        ]}
      >
        {spot && placeBelow ? (
          <View
            style={[
              styles.arrowUp,
              { left: arrowLeft - 14, borderBottomColor: theme.accent },
            ]}
          />
        ) : null}

        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.accent,
              shadowColor: theme.isDark ? '#000' : theme.shadowDeep,
            },
          ]}
        >
          <View style={styles.header}>
            <View style={[styles.assistantBubble, { backgroundColor: theme.accent }]}>
              <Ionicons name={step.icon} size={15} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
                {step.title}
              </Text>
              <Text style={[styles.counter, { color: theme.accent }]}>
                Guide · {stepIdx + 1} / {TOUR_STEPS.length}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                if (navigationRef?.isReady?.()) navigationRef.navigate('Home');
                onFinish();
              }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={[styles.skip, { color: theme.textMuted }]}>Skip</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.chatBodyBox, { backgroundColor: theme.trackBg }]}>
            <Text style={[styles.body, { color: theme.text }]}>{step.body}</Text>
          </View>

          <View style={styles.footer}>
            <View style={styles.dots}>
              {TOUR_STEPS.map((s, i) => (
                <View
                  key={s.key}
                  style={[
                    styles.dot,
                    {
                      width: i === stepIdx ? 16 : 6,
                      backgroundColor: i === stepIdx ? theme.accent : theme.textSoft,
                    },
                  ]}
                />
              ))}
            </View>
            <View style={styles.actions}>
              {!isFirst ? (
                <NeuButton
                  label="Back"
                  size="sm"
                  theme={theme}
                  onPress={() => setStepIdx((i) => Math.max(0, i - 1))}
                />
              ) : null}
              <NeuButton
                label={isLast ? 'Done' : 'Next'}
                variant="coral"
                size="sm"
                theme={theme}
                onPress={() => {
                  if (isLast) {
                    if (navigationRef?.isReady?.()) navigationRef.navigate('Home');
                    onFinish();
                  } else {
                    setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
                  }
                }}
              />
            </View>
          </View>
        </View>

        {spot && !placeBelow ? (
          <View
            style={[
              styles.arrowDown,
              { left: arrowLeft - 14, borderTopColor: theme.accent },
            ]}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 120,
  },
  dim: {
    position: 'absolute',
  },
  spotlightRing: {
    position: 'absolute',
    borderRadius: 16,
    borderWidth: 2.5,
    shadowOpacity: 0.78,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
    elevation: Platform.OS === 'android' ? 12 : 0,
  },
  tooltipWrap: {
    position: 'absolute',
    left: 14,
    right: 14,
  },
  arrowUp: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 9,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginBottom: -1,
  },
  arrowDown: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 9,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -1,
  },
  card: {
    borderRadius: 22,
    padding: 14,
    borderWidth: 1.5,
    shadowOpacity: 0.42,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: Platform.OS === 'android' ? 14 : 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  assistantBubble: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  counter: {
    fontSize: 10.5,
    fontWeight: '800',
    marginTop: 1,
  },
  skip: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  chatBodyBox: {
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 11,
  },
  body: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
