import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import CompanionMascot from './CompanionMascot';
import NeuButton from './NeuButton';
import NeuToggle from './NeuToggle';
import { useApp } from '../context/AppContext';
import { triggerLearningNudgeNotification } from '../services/notificationService';
import {
  getTodayAppUsage,
  hasNativeUsageStats,
  hasUsageAccess,
  openAndroidUsageAccessSettings,
} from '../services/usageStatsService';

const QUICK_LIMITS = [5, 6, 10, 15, 30];

export default function AppTimersModal({ visible, onClose, theme }) {
  const {
    appTimers,
    topLeftoverTask,
    saveAppTimerRule,
    toggleAppTimerRule,
    triggerCelebration,
  } = useApp();

  const [usageApps, setUsageApps] = useState([]);
  const [accessGranted, setAccessGranted] = useState(false);
  const [loading, setLoading] = useState(false);
  const nativeAvailable = hasNativeUsageStats();

  const loadUsage = async () => {
    setLoading(true);
    try {
      const [granted, apps] = await Promise.all([hasUsageAccess(), getTodayAppUsage()]);
      setAccessGranted(Boolean(granted));
      setUsageApps(Array.isArray(apps) ? apps : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!visible) return;
    loadUsage();
  }, [visible]);

  const ruleMap = useMemo(() => {
    const m = {};
    for (const r of appTimers || []) {
      m[r.package_name] = r;
    }
    return m;
  }, [appTimers]);

  const mergedApps = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const app of usageApps) {
      if (!app?.packageName || seen.has(app.packageName)) continue;
      seen.add(app.packageName);
      list.push(app);
    }
    for (const r of appTimers || []) {
      if (!seen.has(r.package_name)) {
        seen.add(r.package_name);
        list.push({
          packageName: r.package_name,
          appName: r.app_name,
          totalMinutes: 0,
        });
      }
    }
    return list;
  }, [usageApps, appTimers]);

  const enabledCount = useMemo(
    () => (appTimers || []).filter((t) => Number(t.is_enabled) === 1).length,
    [appTimers]
  );

  const handleToggle = async (app, nextEnabled) => {
    const existing = ruleMap[app.packageName];
    if (existing) {
      await toggleAppTimerRule(app.packageName, nextEnabled);
    } else {
      await saveAppTimerRule({
        package_name: app.packageName,
        app_name: app.appName,
        limit_minutes: 5,
        is_enabled: nextEnabled ? 1 : 0,
        cooldown_minutes: 10,
      });
    }
  };

  const handleSetLimit = async (app, nextLimit) => {
    const clamped = Math.max(1, Math.min(240, Math.round(Number(nextLimit) || 5)));
    const existing = ruleMap[app.packageName];
    await saveAppTimerRule({
      package_name: app.packageName,
      app_name: app.appName,
      limit_minutes: clamped,
      is_enabled: existing ? Number(existing.is_enabled) : 1,
      cooldown_minutes: existing ? Number(existing.cooldown_minutes) || 10 : 10,
    });
  };

  const handleTestNudge = async () => {
    const activeRule = (appTimers || []).find((t) => Number(t.is_enabled) === 1);
    const appLabel = activeRule?.app_name || 'Instagram';
    const mins = activeRule?.limit_minutes || 5;
    triggerCelebration({
      mode: 'thinking_peacock',
      title: `⚡ ${mins}m on ${appLabel} — Switch to Focus!`,
      subtitle: topLeftoverTask?.title
        ? `Quick win waiting: "${topLeftoverTask.title}"`
        : 'Positive nudge: turn scrolling into a 5-min study sprint!',
      duration: 2100,
    });
    const res = await triggerLearningNudgeNotification({
      appName: appLabel,
      minutes: mins,
      task: topLeftoverTask,
      packageName: activeRule?.package_name || 'com.instagram.android',
    });
    if (!res.sent && nativeAvailable) {
      Alert.alert(
        'Notification Permission Needed',
        'Please allow notifications for AMG Focus Flow to preview heads-up Learning Nudges.'
      );
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <CompanionMascot
              companionId="peacock_thinking"
              state="thinking"
              accent={theme.accent}
              size={44}
              style={{ marginRight: 8 }}
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.text }]}>App Timers & Nudges</Text>
              <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 2 }}>
                Positive distraction pulls you back to learning
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: theme.trackBg }]}
            >
              <Ionicons name="close" size={18} color={theme.text} />
            </TouchableOpacity>
          </View>

          {!nativeAvailable ? (
            <View
              style={{
                backgroundColor: 'rgba(99, 102, 241, 0.12)',
                borderColor: 'rgba(99, 102, 241, 0.35)',
                borderWidth: 1,
                borderRadius: 12,
                paddingHorizontal: 10,
                paddingVertical: 7,
                marginBottom: 9,
              }}
            >
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#6366F1', lineHeight: 14.5 }}>
                Expo Go Mode: rules save to SQLite now. Real Android per-app UsageStatsManager minutes & live auto-nudges activate inside the standalone APK.
              </Text>
            </View>
          ) : null}

          {/* Status Strip */}
          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusPill,
                { backgroundColor: accessGranted ? 'rgba(16, 185, 129, 0.14)' : 'rgba(245, 158, 11, 0.16)' },
              ]}
            >
              <Ionicons
                name={accessGranted ? 'checkmark-circle' : 'shield-outline'}
                size={13}
                color={accessGranted ? '#10B981' : '#F59E0B'}
              />
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: '800',
                  color: accessGranted ? '#10B981' : '#F59E0B',
                }}
              >
                {accessGranted ? 'Usage Access Ready' : 'Usage Access Off'}
              </Text>
            </View>

            <View
              style={[
                styles.statusPill,
                { backgroundColor: enabledCount > 0 ? theme.accentSoft : theme.trackBg },
              ]}
            >
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: '800',
                  color: enabledCount > 0 ? theme.accent : theme.textMuted,
                }}
              >
                {enabledCount > 0 ? `Watcher Active (${enabledCount})` : 'Watcher Idle'}
              </Text>
            </View>
          </View>

          {!accessGranted ? (
            <TouchableOpacity
              onPress={async () => {
                await openAndroidUsageAccessSettings();
              }}
              style={[styles.grantBtn, { backgroundColor: theme.accentSoft, borderColor: theme.accent }]}
            >
              <Ionicons name="settings-outline" size={14} color={theme.accent} />
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.accent }}>
                Grant Usage Access for Auto-Detection
              </Text>
            </TouchableOpacity>
          ) : null}

          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 370 }}>
            {loading && mergedApps.length === 0 ? (
              <Text style={{ textAlign: 'center', color: theme.textMuted, paddingVertical: 20 }}>
                Scanning installed & recently used apps...
              </Text>
            ) : (
              mergedApps.map((app) => {
                const rule = ruleMap[app.packageName];
                const isEnabled = Number(rule?.is_enabled) === 1;
                const limitMin = Number(rule?.limit_minutes) || 5;
                const cooldownMin = Number(rule?.cooldown_minutes) || 10;

                return (
                  <View
                    key={app.packageName}
                    style={[
                      styles.appCard,
                      {
                        backgroundColor: theme.trackBg,
                        borderColor: isEnabled ? theme.accent : theme.accentBorderRecessed,
                      },
                    ]}
                  >
                    <View style={styles.appTop}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.appName, { color: theme.text }]} numberOfLines={1}>
                          {app.appName}
                        </Text>
                        <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                          Today: {app.totalMinutes}m · {cooldownMin}m cooldown
                        </Text>
                      </View>
                      <NeuToggle
                        value={isEnabled}
                        onValueChange={() => handleToggle(app, !isEnabled)}
                        theme={theme}
                        width={48}
                        height={25}
                      />
                    </View>

                    <View style={styles.limitRow}>
                      {QUICK_LIMITS.map((min) => {
                        const sel = limitMin === min && Boolean(rule);
                        return (
                          <TouchableOpacity
                            key={`${app.packageName}-${min}`}
                            onPress={() => handleSetLimit(app, min)}
                            style={[
                              styles.minChip,
                              {
                                backgroundColor: sel ? theme.accent : theme.surfaceElevated,
                                borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                              },
                            ]}
                          >
                            <Text
                              style={{
                                fontSize: 10.5,
                                fontWeight: '800',
                                color: sel ? '#FFFFFF' : theme.text,
                              }}
                            >
                              {min}m
                            </Text>
                          </TouchableOpacity>
                        );
                      })}

                      <View style={styles.stepper}>
                        <TouchableOpacity
                          onPress={() => handleSetLimit(app, limitMin - 1)}
                          style={[styles.stepBtn, { backgroundColor: theme.surfaceElevated }]}
                        >
                          <Ionicons name="remove" size={13} color={theme.textMuted} />
                        </TouchableOpacity>
                        <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.text, minWidth: 30, textAlign: 'center' }}>
                          {limitMin}m
                        </Text>
                        <TouchableOpacity
                          onPress={() => handleSetLimit(app, limitMin + 1)}
                          style={[styles.stepBtn, { backgroundColor: theme.accentSoft }]}
                        >
                          <Ionicons name="add" size={13} color={theme.accent} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>

          <View style={{ marginTop: 12, gap: 8 }}>
            <NeuButton
              label="Test Learning Nudge Alert"
              variant="coral"
              theme={theme}
              onPress={handleTestNudge}
            />
            <Text style={{ fontSize: 10, color: theme.textMuted, textAlign: 'center' }}>
              Nudges pause automatically inside AMG Focus Flow or during active Focus Mode.
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 18,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  grantBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
  appCard: {
    borderRadius: 14,
    padding: 11,
    borderWidth: 1,
    marginBottom: 8,
  },
  appTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  appName: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  limitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  minChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 'auto',
    gap: 4,
  },
  stepBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
