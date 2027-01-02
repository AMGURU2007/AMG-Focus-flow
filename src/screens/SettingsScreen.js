import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppLogoIcon from '../components/AppLogoIcon';
import LinkDeviceScreen from './LinkDeviceScreen';
import NeuButton from '../components/NeuButton';
import NeuCard from '../components/NeuCard';
import NeuRecessed from '../components/NeuRecessed';
import NeuToggle from '../components/NeuToggle';
import { useApp } from '../context/AppContext';
import { COUNTRIES, STATES_BY_COUNTRY } from '../data/holidays';
import AiPlanConfirmSheet from '../features/aiPack/AiPlanConfirmSheet';
import {
  AI_PACK_MODEL_LIST,
  deleteAiPack,
  downloadAiPack,
  formatBytes,
  getAiPackRuntimeStatus,
  getDeviceAiCapabilities,
  getInstalledAiPack,
  getResumeState,
  pauseActiveDownload,
} from '../features/aiPack/aiPackManager';
import { runAiDocumentScan } from '../features/aiPack/plannerPrompts';
import { resolveAudienceMode } from '../features/audienceMode/audienceMode';
import ScheduleScanSheet from '../features/scheduleImport/ScheduleScanSheet';
import {
  REGIONAL_CALENDARS,
  getRegionalCalendarLabel,
  resolveRegionalCalendarKey,
} from '../services/culturalCalendarService';
import {
  exportMonthlyCsvTimesheet,
  exportWorkspaceJson,
  importWorkspaceJson,
} from '../services/exportImportService';
import {
  sendSoundVibrationTestNotification,
  sendTestAlert,
} from '../services/notificationService';
import { isBiometricAvailable, persistSecureLockFlag } from '../services/securityService';
import ModeSwitcher from '../features/audienceMode/ModeSwitcher';
import {
  BASE_SURFACE_MODES,
  COCKPIT_MODES,
  TRACK_COLOR_PALETTE,
  TRACK_ICON_OPTIONS,
  hexToRgba,
} from '../theme/tokens';

const WAKE_TIME_CHIPS = ['05:00', '05:30', '06:00', '06:30', '07:00'];
const EVENING_TIME_CHIPS = ['17:00', '18:00', '19:00', '20:00'];
const NIGHT_TIME_CHIPS = ['21:00', '21:30', '22:00', '22:30'];

function GroupHeader({ icon, title, subtitle, theme, rightNode = null }) {
  return (
    <View style={styles.groupHeader}>
      <View style={[styles.groupIconWrap, { backgroundColor: theme.accentSoft }]}>
        <Ionicons name={icon} size={16} color={theme.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 0 }]}>{title}</Text>
        {subtitle ? (
          <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 1 }}>{subtitle}</Text>
        ) : null}
      </View>
      {rightNode}
    </View>
  );
}

export default function SettingsScreen({ navigation }) {
  const {
    theme,
    themeModeLabel,
    themeModeSetting,
    cockpitMode,
    settings,
    tracks,
    workLogs,
    nowClock,
    applyAppearanceSettings,
    updateProfile,
    logOut,
    signUpNewAccount,
    deleteMyAccount,
    replayTour,
    registerTourTarget,
    saveSettingValue,
    toggleBooleanSetting,
    saveTrack,
    removeTrack,
    getWorkspaceBackup,
    restoreWorkspace,
    syncEveningAlertNow,
    syncMorningAlertNow,
    syncNightAlertNow,
  } = useApp();

  const [profileExpanded, setProfileExpanded] = useState(false);
  const [displayName, setDisplayName] = useState(settings.user_name || '');
  const [roleSubtitle, setRoleSubtitle] = useState(settings.user_role_subtitle || '');
  const [phoneNumber, setPhoneNumber] = useState(settings.user_phone || '');
  const [userEmail, setUserEmail] = useState(settings.user_email || '');
  const [userCountry, setUserCountry] = useState(settings.user_country || 'India');
  const [userState, setUserState] = useState(settings.user_state || 'Tamil Nadu');

  const [locPicker, setLocPicker] = useState(null); // 'country' | 'state' | null
  const [regionPickerVisible, setRegionPickerVisible] = useState(false);
  const [linkDeviceVisible, setLinkDeviceVisible] = useState(false);

  const [alertTime, setAlertTime] = useState(settings.incomplete_alert_time || '18:00');
  const [morningTime, setMorningTime] = useState(settings.morning_prompt_time || '05:00');
  const [nightTime, setNightTime] = useState(settings.night_reflection_time || '21:30');

  // Restored v2.0 Focus Track CRUD Modal
  const [trackModalVisible, setTrackModalVisible] = useState(false);
  const [editingTrack, setEditingTrack] = useState(null);
  const [trName, setTrName] = useState('');
  const [trColor, setTrColor] = useState(TRACK_COLOR_PALETTE[0]);
  const [trIcon, setTrIcon] = useState(TRACK_ICON_OPTIONS[0]);
  const [trType, setTrType] = useState('GOAL');
  const [trTargetHours, setTrTargetHours] = useState('10');
  const [trPeriod, setTrPeriod] = useState('WEEKLY');

  // Optional Phase 2 Offline AI Pack state (0 overhead when uninstalled)
  const [selectedAiModel, setSelectedAiModel] = useState('gemma4_e2b');
  const [aiCaps, setAiCaps] = useState({ totalRamGb: 0, freeDiskBytes: 0, canUseE4B: false, lowRamWarning: false, nativeReady: false });
  const [installedAiPack, setInstalledAiPack] = useState(null);
  const [aiResumeAvailable, setAiResumeAvailable] = useState(false);
  const [aiDownloading, setAiDownloading] = useState(false);
  const [aiProgress, setAiProgress] = useState(0);
  const [aiStatusMsg, setAiStatusMsg] = useState('');
  const [aiBackend, setAiBackend] = useState('NONE');
  const [aiScanning, setAiScanning] = useState(false);
  const [aiConfirmPlan, setAiConfirmPlan] = useState(null);
  const [scanSheetVisible, setScanSheetVisible] = useState(false);

  const refreshAiPackState = useCallback(async (modelId = selectedAiModel) => {
    try {
      const [caps, pack, resume] = await Promise.all([
        getDeviceAiCapabilities(),
        getInstalledAiPack(),
        getResumeState(modelId),
      ]);
      const rt = getAiPackRuntimeStatus();
      setAiCaps(caps);
      setInstalledAiPack(pack);
      setAiResumeAvailable(Boolean(resume?.resumeData));
      setAiBackend(rt?.backend || 'NONE');
    } catch {
      // non-fatal; core app remains unaffected
    }
  }, [selectedAiModel]);

  useEffect(() => {
    const id = setTimeout(() => {
      refreshAiPackState();
    }, 0);
    return () => clearTimeout(id);
  }, [refreshAiPackState]);

  const handleInstallOrResumeAiPack = async () => {
    setAiDownloading(true);
    setAiStatusMsg('');
    try {
      const res = await downloadAiPack(selectedAiModel, {
        onProgress: ({ bytesWritten, totalBytes, ratio }) => {
          setAiProgress(ratio);
          setAiStatusMsg(`${formatBytes(bytesWritten)} / ${formatBytes(totalBytes)} (${Math.round(ratio * 100)}%)`);
        },
      });
      if (res?.ok) {
        setAiStatusMsg(`Installed ${res.modelId} (${formatBytes(res.sizeBytes)})`);
        await refreshAiPackState(selectedAiModel);
      }
    } catch (err) {
      setAiStatusMsg(err?.message || 'Download paused.');
      await refreshAiPackState(selectedAiModel);
    } finally {
      setAiDownloading(false);
    }
  };

  const handlePauseAiDownload = async () => {
    await pauseActiveDownload();
    setAiDownloading(false);
    setAiStatusMsg('Download paused — tap Resume anytime.');
    await refreshAiPackState(selectedAiModel);
  };

  const handleDeleteAiPack = () => {
    Alert.alert('Remove Offline AI Pack?', 'Deletes the downloaded .litertlm model file to free storage.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          await deleteAiPack();
          setAiProgress(0);
          setAiStatusMsg('AI Pack removed.');
          await refreshAiPackState(selectedAiModel);
        },
      },
    ]);
  };

  const handleScanPhotoWithAi = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Photo Permission', 'Allow gallery access to scan a timetable or exam sheet.');
        return;
      }
      const pick = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.9,
      });
      if (pick.canceled || !pick.assets?.[0]?.uri) return;
      const asset = pick.assets[0];
      setAiScanning(true);
      const parsed = await runAiDocumentScan({
        imageUri: asset.uri,
        imageWidth: asset.width,
        imageHeight: asset.height,
        audienceMode: resolveAudienceMode(settings),
      });
      setAiBackend(parsed.backend || 'NONE');
      setAiConfirmPlan(parsed);
    } catch (err) {
      Alert.alert('Scan Error', err?.message || 'Could not scan photo.');
    } finally {
      setAiScanning(false);
    }
  };

  const handleScanPdfWithAi = async () => {
    try {
      const pick = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });
      if (pick.canceled || !pick.assets?.[0]?.uri) return;
      const asset = pick.assets[0];
      setAiScanning(true);
      const parsed = await runAiDocumentScan({
        pdfUri: asset.uri,
        pdfName: asset.name || 'document.pdf',
        audienceMode: resolveAudienceMode(settings),
      });
      setAiBackend(parsed.backend || 'NONE');
      setAiConfirmPlan(parsed);
    } catch (err) {
      Alert.alert('PDF Scan Error', err?.message || 'Could not scan PDF.');
    } finally {
      setAiScanning(false);
    }
  };

  const settingsSyncKey = [
    settings.user_name || '',
    settings.user_role_subtitle || '',
    settings.user_phone || '',
    settings.user_email || '',
    settings.user_country || 'India',
    settings.user_state || 'Tamil Nadu',
    settings.incomplete_alert_time || '18:00',
    settings.morning_prompt_time || '05:00',
    settings.night_reflection_time || '21:30',
  ].join('\0');
  const [prevSyncKey, setPrevSyncKey] = useState(settingsSyncKey);
  if (settingsSyncKey !== prevSyncKey) {
    setPrevSyncKey(settingsSyncKey);
    setDisplayName(settings.user_name || '');
    setRoleSubtitle(settings.user_role_subtitle || '');
    setPhoneNumber(settings.user_phone || '');
    setUserEmail(settings.user_email || '');
    setUserCountry(settings.user_country || 'India');
    setUserState(settings.user_state || 'Tamil Nadu');
    setAlertTime(settings.incomplete_alert_time || '18:00');
    setMorningTime(settings.morning_prompt_time || '05:00');
    setNightTime(settings.night_reflection_time || '21:30');
  }

  const openNewTrack = () => {
    setEditingTrack(null);
    setTrName('');
    setTrColor(TRACK_COLOR_PALETTE[tracks.length % TRACK_COLOR_PALETTE.length]);
    setTrIcon(TRACK_ICON_OPTIONS[0]);
    setTrType('GOAL');
    setTrTargetHours('10');
    setTrPeriod('WEEKLY');
    setTrackModalVisible(true);
  };

  const openEditTrack = (tr) => {
    setEditingTrack(tr);
    setTrName(tr.name);
    setTrColor(tr.color_hex);
    setTrIcon(tr.icon_name || TRACK_ICON_OPTIONS[0]);
    setTrType(tr.goal_type || 'GOAL');
    const hrs = Math.max(1, Math.round((Number(tr.target_minutes) || 60) / 60));
    setTrTargetHours(String(hrs));
    setTrPeriod(tr.period || 'WEEKLY');
    setTrackModalVisible(true);
  };

  const handleSaveTrack = async () => {
    if (!trName.trim()) {
      Alert.alert('Missing name', 'Enter a track name (e.g., Hardware Internship).');
      return;
    }
    const mins = Math.max(15, Math.round((Number(trTargetHours) || 1) * 60));
    await saveTrack(
      {
        name: trName.trim(),
        color_hex: trColor,
        icon_name: trIcon,
        goal_type: trType,
        target_minutes: mins,
        period: trPeriod,
      },
      editingTrack?.id || null
    );
    setTrackModalVisible(false);
  };

  const handleSaveProfile = async () => {
    const cleanName = displayName.trim();
    const cleanPhone = phoneNumber.trim();
    const digits = cleanPhone.replace(/\D/g, '');
    if (cleanName.length < 2) {
      Alert.alert('Invalid name', 'Please enter at least 2 characters for your name.');
      return;
    }
    if (digits.length < 10 || digits.length > 15) {
      Alert.alert('Invalid mobile number', 'Enter a valid 10–15 digit mobile number.');
      return;
    }
    await updateProfile({
      name: cleanName,
      phone: cleanPhone,
      email: userEmail.trim(),
      country: userCountry,
      state: userState,
      roleSubtitle: roleSubtitle.trim(),
    });
    setProfileExpanded(false);
    Alert.alert('Profile Updated', 'Your personal details have been saved.');
  };

  const handleSelectEveningTime = async (preset, sendTest = false) => {
    setAlertTime(preset);
    await saveSettingValue('incomplete_alert_time', preset);
    await saveSettingValue('incomplete_alert_on', 'true');
    const syncRes = await syncEveningAlertNow(true, {
      ...settings,
      incomplete_alert_time: preset,
      incomplete_alert_on: 'true',
    });
    if (!syncRes.scheduled) {
      Alert.alert('Permission Needed', 'Enable notifications in Android settings.');
      return;
    }
    if (sendTest) {
      await sendTestAlert();
      Alert.alert('Alert Synced', `Daily incomplete-task check set for ${syncRes.time}.`);
    }
  };

  const handleToggleBiometric = async () => {
    const turningOn = settings.biometric_lock_enabled !== 'true';
    if (turningOn) {
      const available = await isBiometricAvailable();
      if (!available) {
        Alert.alert(
          'Biometrics Unavailable',
          'Set up fingerprint, face unlock, or screen lock on this device first.'
        );
        return;
      }
    }
    await persistSecureLockFlag(turningOn);
    await toggleBooleanSetting('biometric_lock_enabled');
  };

  const handleExportCsv = async () => {
    try {
      const res = await exportMonthlyCsvTimesheet(
        workLogs,
        tracks,
        nowClock.getFullYear(),
        nowClock.getMonth()
      );
      if (!res.shared) {
        Alert.alert('CSV Ready', `Saved ${res.filename} (${res.rowCount} sessions).`);
      }
    } catch (err) {
      Alert.alert('Export Error', err?.message || 'Could not export CSV timesheet.');
    }
  };

  const handleExportBackup = async () => {
    try {
      const payload = await getWorkspaceBackup();
      await exportWorkspaceJson(payload);
    } catch (err) {
      Alert.alert('Backup Error', err?.message || 'Could not export JSON backup.');
    }
  };

  const handleImportBackup = async () => {
    try {
      const picked = await importWorkspaceJson();
      if (picked.canceled) return;
      Alert.alert(
        'Restore Workspace Backup?',
        `Replace local tracks, tasks, and work logs with "${picked.filename}"?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            onPress: async () => {
              await restoreWorkspace(picked.payload);
              Alert.alert('Workspace Restored', 'Your backup data is now active.');
            },
          },
        ]
      );
    } catch (err) {
      Alert.alert('Restore Failed', err?.message || 'Invalid backup file.');
    }
  };

  const goalTracks = tracks.filter((t) => t.goal_type === 'GOAL');
  const activeCockpit = COCKPIT_MODES.find((c) => c.key === cockpitMode) || COCKPIT_MODES[0];
  const regionalMode = settings.regional_calendar_mode || 'auto';
  const resolvedRegionalKey = resolveRegionalCalendarKey(
    settings.user_country || 'India',
    settings.user_state || 'Tamil Nadu',
    regionalMode
  );
  const resolvedRegionalLabel =
    resolvedRegionalKey === 'none'
      ? 'English Only'
      : getRegionalCalendarLabel(resolvedRegionalKey);

  const currentDailyGoalHrs = Math.round(Number(settings.daily_focus_goal_min || 300) / 60);
  const currentDeepCapHrs = Math.round(Number(settings.daily_deep_cap_min || 360) / 60);
  const currentWaterGoal = Number(settings.water_goal_glasses || 8);

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bg }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <AppLogoIcon size={36} theme={theme} showRing />
          <View>
            <Text style={[styles.eyebrow, { color: theme.accent }]}>AMG FOCUS FLOW</Text>
            <Text style={[styles.title, { color: theme.text, marginBottom: 0 }]}>Settings & Workspace</Text>
          </View>
        </View>

        {/* ==================== GROUP 1: ACCOUNT & MULTI-DEVICE ==================== */}
        <NeuCard theme={theme} radius={22} padding={15} style={styles.card}>
          <GroupHeader
            icon="person-circle-outline"
            title="1. Account & Multi-Device"
            subtitle={`${settings.user_name || 'User'} · ${settings.user_state || 'Tamil Nadu'}, ${settings.user_country || 'India'}`}
            theme={theme}
            rightNode={
              <TouchableOpacity
                onPress={() => setProfileExpanded((v) => !v)}
                style={[styles.pillBtn, { backgroundColor: theme.trackBg }]}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>
                  {profileExpanded ? 'Close' : 'Edit'}
                </Text>
              </TouchableOpacity>
            }
          />

          {profileExpanded ? (
            <View style={{ marginBottom: 12 }}>
              <Text style={[styles.label, { color: theme.textMuted }]}>Your Name</Text>
              <NeuRecessed theme={theme} radius={12} padding={3}>
                <TextInput
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder="Enter your name"
                  placeholderTextColor={theme.textSoft}
                  style={[styles.input, { color: theme.text }]}
                />
              </NeuRecessed>

              <Text style={[styles.label, { color: theme.textMuted }]}>Course / Role Subtitle</Text>
              <NeuRecessed theme={theme} radius={12} padding={3}>
                <TextInput
                  value={roleSubtitle}
                  onChangeText={setRoleSubtitle}
                  placeholder="e.g., B.E. CS · Hardware Intern"
                  placeholderTextColor={theme.textSoft}
                  style={[styles.input, { color: theme.text }]}
                />
              </NeuRecessed>

              <Text style={[styles.label, { color: theme.textMuted }]}>Mobile Number</Text>
              <NeuRecessed theme={theme} radius={12} padding={3}>
                <TextInput
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  keyboardType="phone-pad"
                  placeholder="Enter mobile number"
                  placeholderTextColor={theme.textSoft}
                  style={[styles.input, { color: theme.text }]}
                />
              </NeuRecessed>

              <Text style={[styles.label, { color: theme.textMuted }]}>Email (optional)</Text>
              <NeuRecessed theme={theme} radius={12} padding={3}>
                <TextInput
                  value={userEmail}
                  onChangeText={setUserEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="you@example.com"
                  placeholderTextColor={theme.textSoft}
                  style={[styles.input, { color: theme.text }]}
                />
              </NeuRecessed>

              <View style={styles.rowGap}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, { color: theme.textMuted }]}>Country</Text>
                  <TouchableOpacity
                    onPress={() => setLocPicker('country')}
                    style={[styles.dropdownChip, { backgroundColor: theme.trackBg, borderColor: theme.accentBorderRecessed }]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                      {userCountry}
                    </Text>
                    <Ionicons name="chevron-down" size={14} color={theme.textMuted} />
                  </TouchableOpacity>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, { color: theme.textMuted }]}>State / Region</Text>
                  <TouchableOpacity
                    onPress={() => setLocPicker('state')}
                    style={[styles.dropdownChip, { backgroundColor: theme.trackBg, borderColor: theme.accentBorderRecessed }]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                      {userState}
                    </Text>
                    <Ionicons name="chevron-down" size={14} color={theme.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>

              <NeuButton
                label="Save Personal Details"
                variant="coral"
                size="sm"
                theme={theme}
                onPress={handleSaveProfile}
                style={{ marginTop: 12 }}
              />
            </View>
          ) : null}

          <View style={styles.rowGap}>
            <NeuButton
              size="sm"
              variant="coral"
              theme={theme}
              onPress={() => setLinkDeviceVisible(true)}
              style={{ flex: 1.25 }}
            >
              <Ionicons name="qr-code-outline" size={15} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 11.5 }}>
                Pair Device (QR)
              </Text>
            </NeuButton>

            <NeuButton
              size="sm"
              theme={theme}
              onPress={() =>
                Alert.alert(
                  'Log Out',
                  'Log out to Sign-In? Your theme will reset to default while your tasks, notes & local workspace stay safe.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Log Out', onPress: () => logOut() },
                  ]
                )
              }
              style={{ flex: 0.9 }}
            >
              <Ionicons name="log-out-outline" size={15} color={theme.accent} />
              <Text style={{ color: theme.text, fontWeight: '700', fontSize: 11.5 }}>Log Out</Text>
            </NeuButton>

            <NeuButton
              size="sm"
              theme={theme}
              onPress={() =>
                Alert.alert('Switch / New Account', 'Open fresh Sign-Up screen?', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Sign Up', onPress: () => signUpNewAccount() },
                ])
              }
              style={{ flex: 0.9 }}
            >
              <Ionicons name="person-add-outline" size={14} color={theme.text} />
              <Text style={{ color: theme.text, fontWeight: '700', fontSize: 11.5 }}>New</Text>
            </NeuButton>
          </View>
        </NeuCard>

        {/* ==================== GROUP 2: THEME KIT, COCKPIT & WIDGET STUDIO ==================== */}
        <NeuCard theme={theme} radius={22} padding={15} style={styles.card}>
          <GroupHeader
            icon="color-palette-outline"
            title="2. Theme Kit & Widget Studio"
            subtitle={`${themeModeLabel} · ${theme.colorThemeName} · ${activeCockpit.short}`}
            theme={theme}
          />

          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
            {BASE_SURFACE_MODES.map((bm) => {
              const sel = themeModeSetting === bm.key;
              return (
                <TouchableOpacity
                  key={bm.key}
                  onPress={() => applyAppearanceSettings({ theme_mode: bm.key })}
                  style={[
                    styles.miniChoice,
                    {
                      backgroundColor: sel ? theme.accent : theme.trackBg,
                      borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                    {bm.key === 'system' ? 'Auto' : bm.key === 'light' ? 'Light' : bm.key === 'dark' ? 'Dark' : 'OLED'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => setRegionPickerVisible(true)}
            style={[
              styles.dropdownChip,
              { backgroundColor: theme.trackBg, borderColor: theme.accentBorder, marginBottom: 10 },
            ]}
          >
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }} numberOfLines={1}>
                Calendar: English + {resolvedRegionalLabel}
              </Text>
              <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                {regionalMode === 'auto'
                  ? `Auto-matched to ${settings.user_state || 'Tamil Nadu'}`
                  : 'Custom regional calendar · tap to change'}
              </Text>
            </View>
            <Ionicons name="chevron-down" size={16} color={theme.accent} />
          </TouchableOpacity>

          <View style={styles.rowGap}>
            <NeuButton
              variant="coral"
              size="sm"
              theme={theme}
              onPress={() => navigation.navigate('ThemeSettings')}
              style={{ flex: 1 }}
            >
              <Ionicons name="color-palette-outline" size={15} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 11.5 }}>Theme Settings</Text>
            </NeuButton>

            <NeuButton
              size="sm"
              theme={theme}
              onPress={() => navigation.navigate('WidgetStudio')}
              style={{ flex: 1 }}
            >
              <Ionicons name="grid-outline" size={15} color={theme.accent} />
              <Text style={{ color: theme.text, fontWeight: '800', fontSize: 11.5 }}>Widget Studio</Text>
            </NeuButton>
          </View>

          <View style={{ marginTop: 10 }}>
            <Text style={[styles.label, { color: theme.textMuted, marginBottom: 6 }]}>
              Home Dock Style (Shape &amp; Color)
            </Text>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 6 }}>
              {[
                { id: 'circle', label: 'Circle' },
                { id: 'squircle', label: 'Squircle' },
                { id: 'rounded', label: 'Rounded' },
                { id: 'pill', label: 'Pill' },
              ].map((sh) => {
                const sel = (settings.home_dock_shape || 'squircle') === sh.id;
                return (
                  <TouchableOpacity
                    key={sh.id}
                    onPress={() => saveSettingValue('home_dock_shape', sh.id)}
                    style={[
                      styles.miniChoice,
                      {
                        backgroundColor: sel ? theme.accent : theme.trackBg,
                        borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                      {sh.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {[
                { id: 'accent', label: 'Accent' },
                { id: 'pastel', label: 'Pastel' },
                { id: 'glass', label: 'Glass' },
                { id: 'vibrant', label: 'Mix' },
              ].map((st) => {
                const sel = (settings.home_dock_style || 'accent') === st.id;
                return (
                  <TouchableOpacity
                    key={st.id}
                    onPress={() => saveSettingValue('home_dock_style', st.id)}
                    style={[
                      styles.miniChoice,
                      {
                        backgroundColor: sel ? theme.accent : theme.trackBg,
                        borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                      {st.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <NeuButton
            size="sm"
            theme={theme}
            onPress={() => {
              navigation.navigate('Home');
              setTimeout(() => replayTour(), 250);
            }}
            style={{ marginTop: 8 }}
          >
            <Ionicons name="compass-outline" size={15} color={theme.accent} />
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 12 }}>
              Replay Full App Tour
            </Text>
          </NeuButton>
        </NeuCard>

        {/* ==================== AUDIENCE MODE, WORK-HOURS & DAILY WISHES ==================== */}
        <NeuCard theme={theme} radius={22} padding={15} style={styles.card}>
          <GroupHeader
            icon="sparkles-outline"
            title="Mode, Work Hours & Wishes"
            subtitle="Switch Student / Working Pro / Hybrid & offline daily greetings"
            theme={theme}
          />

          <View style={{ marginBottom: 12 }}>
            <ModeSwitcher
              settings={settings}
              theme={theme}
              onSelect={(nextAudience, nextCockpit) => {
                saveSettingValue('audience_mode', nextAudience);
                saveSettingValue('cockpit_mode', nextCockpit);
                syncEveningAlertNow?.();
              }}
            />
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>Work-Hours Boundary</Text>
              <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                Suppresses non-urgent work alerts outside {settings.work_hours_start || '09:00'}–{settings.work_hours_end || '18:00'}
              </Text>
            </View>
            <NeuToggle
              value={settings.work_hours_boundary_enabled === 'true'}
              onValueChange={async () => {
                await toggleBooleanSetting('work_hours_boundary_enabled');
                syncEveningAlertNow?.();
              }}
              theme={theme}
            />
          </View>

          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: theme.textMuted }]}>Work Start (HH:mm)</Text>
              <TextInput
                value={settings.work_hours_start || '09:00'}
                onChangeText={(v) => saveSettingValue('work_hours_start', v)}
                placeholder="09:00"
                placeholderTextColor={theme.textSoft}
                style={{
                  backgroundColor: theme.trackBg,
                  color: theme.text,
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  fontSize: 12,
                  fontWeight: '700',
                }}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: theme.textMuted }]}>Work End (HH:mm)</Text>
              <TextInput
                value={settings.work_hours_end || '18:00'}
                onChangeText={(v) => saveSettingValue('work_hours_end', v)}
                placeholder="18:00"
                placeholderTextColor={theme.textSoft}
                style={{
                  backgroundColor: theme.trackBg,
                  color: theme.text,
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  fontSize: 12,
                  fontWeight: '700',
                }}
              />
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>Show Daily Wishes</Text>
              <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                Offline occasion & weekday wishes on Home & Widget
              </Text>
            </View>
            <NeuToggle
              value={settings.show_wishes !== 'false'}
              onValueChange={(nextVal) =>
                saveSettingValue('show_wishes', nextVal ? 'true' : 'false')
              }
              theme={theme}
            />
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: theme.textMuted }]}>Birthday (MM-DD)</Text>
              <TextInput
                value={settings.user_birthday_mmdd || ''}
                onChangeText={(v) => saveSettingValue('user_birthday_mmdd', v)}
                placeholder="08-14"
                placeholderTextColor={theme.textSoft}
                style={{
                  backgroundColor: theme.trackBg,
                  color: theme.text,
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  fontSize: 12,
                  fontWeight: '700',
                }}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: theme.textMuted }]}>Anniversary (MM-DD)</Text>
              <TextInput
                value={settings.user_anniversary_mmdd || ''}
                onChangeText={(v) => saveSettingValue('user_anniversary_mmdd', v)}
                placeholder="12-02"
                placeholderTextColor={theme.textSoft}
                style={{
                  backgroundColor: theme.trackBg,
                  color: theme.text,
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  fontSize: 12,
                  fontWeight: '700',
                }}
              />
            </View>
          </View>
        </NeuCard>

        {/* ==================== GROUP 3: FOCUS TRACKS & DAILY TARGETS ==================== */}
        <NeuCard theme={theme} radius={22} padding={15} style={styles.card}>
          <GroupHeader
            icon="layers-outline"
            title="3. Focus Tracks & Targets"
            subtitle="Edit your focus tracks, targets & daily hydration goals"
            theme={theme}
            rightNode={
              <TouchableOpacity
                onPress={openNewTrack}
                style={[styles.pillBtn, { backgroundColor: theme.accent }]}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF' }}>+ Track</Text>
              </TouchableOpacity>
            }
          />

          {tracks.length === 0 ? (
            <View style={[styles.emptyTrackBox, { backgroundColor: theme.trackBg }]}>
              <Text style={{ fontSize: 12, color: theme.textMuted, textAlign: 'center' }}>
                No custom tracks yet — tap + Track to add Hardware Internship (80h), CS Degree, or Projects.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 6, marginBottom: 10 }}>
              {tracks.map((tr) => {
                const isPrimary = Number(settings.widget_primary_track) === Number(tr.id);
                const hrs = Math.round((Number(tr.target_minutes) || 60) / 60);
                return (
                  <TouchableOpacity
                    key={tr.id}
                    activeOpacity={0.8}
                    onPress={() => openEditTrack(tr)}
                    style={[
                      styles.trackRow,
                      {
                        backgroundColor: theme.trackBg,
                        borderColor: isPrimary ? tr.color_hex : theme.accentBorderRecessed,
                      },
                    ]}
                  >
                    <View style={[styles.colorDot, { backgroundColor: tr.color_hex }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }} numberOfLines={1}>
                        {tr.name}
                      </Text>
                      <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                        {hrs}h · {tr.period}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => saveSettingValue('widget_primary_track', String(tr.id))}
                      style={[
                        styles.pillBtn,
                        {
                          backgroundColor: isPrimary ? hexToRgba(tr.color_hex, 0.2) : theme.surfaceElevated,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '800', color: isPrimary ? tr.color_hex : theme.textMuted }}>
                        {isPrimary ? '★ Widget KPI' : 'Set KPI'}
                      </Text>
                    </TouchableOpacity>
                    <Ionicons name="create-outline" size={16} color={theme.textMuted} />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* 1-Tap Daily Focus Goal, Cognitive Deep Cap & Water Glasses */}
          <Text style={[styles.label, { color: theme.textMuted }]}>Daily Focus Goal (Liquid Bar Target)</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[3, 4, 5, 6, 8].map((h) => {
              const sel = currentDailyGoalHrs === h;
              return (
                <TouchableOpacity
                  key={`fg-${h}`}
                  onPress={() => saveSettingValue('daily_focus_goal_min', String(h * 60))}
                  style={[
                    styles.miniChoice,
                    { backgroundColor: sel ? theme.accent : theme.trackBg, borderColor: 'transparent' },
                  ]}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>{h}h/d</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.label, { color: theme.textMuted }]}>Realistic Deep-Work Capacity Cap</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[4, 5, 6, 7, 8].map((h) => {
              const sel = currentDeepCapHrs === h;
              return (
                <TouchableOpacity
                  key={`dc-${h}`}
                  onPress={() => saveSettingValue('daily_deep_cap_min', String(h * 60))}
                  style={[
                    styles.miniChoice,
                    { backgroundColor: sel ? theme.accent : theme.trackBg, borderColor: 'transparent' },
                  ]}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>{h}h cap</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.label, { color: theme.textMuted }]}>💧 Daily Water Hydration Target</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[6, 8, 10, 12].map((gl) => {
              const sel = currentWaterGoal === gl;
              return (
                <TouchableOpacity
                  key={`wg-${gl}`}
                  onPress={() => saveSettingValue('water_goal_glasses', String(gl))}
                  style={[
                    styles.miniChoice,
                    { backgroundColor: sel ? '#0EA5E9' : theme.trackBg, borderColor: 'transparent' },
                  ]}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                    {gl} 💧
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </NeuCard>

        {/* ==================== GROUP 4: SMART DAILY RITUALS & ALERTS ==================== */}
        <View ref={(el) => registerTourTarget('settings_alerts', el)} collapsable={false}>
          <NeuCard theme={theme} radius={22} padding={15} style={styles.card}>
            <GroupHeader
              icon="notifications-outline"
              title="4. Smart Daily Rituals & Alerts"
              subtitle="1-tap wake-up, routine pre-alerts, evening check & night reflection"
              theme={theme}
            />

            {/* Morning Planning Prompt */}
            <View style={styles.toggleRow}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>☀️ Morning Planning Prompt</Text>
              <NeuToggle
                value={settings.morning_prompt_enabled !== 'false'}
                onValueChange={() => toggleBooleanSetting('morning_prompt_enabled')}
                theme={theme}
              />
            </View>
            <View style={styles.chipRowWrap}>
              {WAKE_TIME_CHIPS.map((preset) => {
                const active = morningTime === preset;
                return (
                  <TouchableOpacity
                    key={`wake-${preset}`}
                    onPress={async () => {
                      setMorningTime(preset);
                      await saveSettingValue('morning_prompt_time', preset);
                      await saveSettingValue('morning_prompt_enabled', 'true');
                      await syncMorningAlertNow(true, {
                        ...settings,
                        morning_prompt_time: preset,
                        morning_prompt_enabled: 'true',
                      });
                    }}
                    style={[
                      styles.timeChip,
                      {
                        backgroundColor: active ? theme.accent : theme.trackBg,
                        borderColor: active ? theme.accent : theme.accentBorderRecessed,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#FFFFFF' : theme.text }}>
                      {preset}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Daily Routine Pre-Alerts */}
            <View style={[styles.toggleRow, { marginTop: 10 }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowLabel, { color: theme.text }]}>🔁 Routine Start Pre-Alerts</Text>
                <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                  5 / 15 / 30 min pre-alerts before scheduled routines
                </Text>
              </View>
              <NeuToggle
                value={settings.routine_alerts_enabled !== 'false'}
                onValueChange={() => toggleBooleanSetting('routine_alerts_enabled')}
                theme={theme}
              />
            </View>

            {/* Evening Incomplete Check */}
            <View style={[styles.toggleRow, { marginTop: 6 }]}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>🌇 Evening Incomplete Check</Text>
              <NeuToggle
                value={settings.incomplete_alert_on === 'true'}
                onValueChange={() => toggleBooleanSetting('incomplete_alert_on')}
                theme={theme}
              />
            </View>
            <View style={styles.chipRowWrap}>
              {EVENING_TIME_CHIPS.map((preset) => {
                const active = alertTime === preset;
                return (
                  <TouchableOpacity
                    key={`eve-${preset}`}
                    onPress={() => handleSelectEveningTime(preset, false)}
                    style={[
                      styles.timeChip,
                      {
                        backgroundColor: active ? theme.accent : theme.trackBg,
                        borderColor: active ? theme.accent : theme.accentBorderRecessed,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#FFFFFF' : theme.text }}>
                      {preset}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                onPress={() => handleSelectEveningTime(alertTime || '18:00', true)}
                style={[styles.timeChip, { backgroundColor: theme.accentSoft, borderColor: theme.accent }]}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>Test</Text>
              </TouchableOpacity>
            </View>

            {/* 10-Second Night Reflection */}
            <View style={[styles.toggleRow, { marginTop: 10 }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowLabel, { color: theme.text }]}>🌙 10-Second Night Reflection</Text>
                <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                  🔥 Strong / 🙂 Okay / 😴 Distracted notification buttons
                </Text>
              </View>
              <NeuToggle
                value={settings.night_reflection_enabled !== 'false'}
                onValueChange={() => toggleBooleanSetting('night_reflection_enabled')}
                theme={theme}
              />
            </View>
            <View style={[styles.chipRowWrap, { marginBottom: 12 }]}>
              {NIGHT_TIME_CHIPS.map((preset) => {
                const active = nightTime === preset;
                return (
                  <TouchableOpacity
                    key={`night-${preset}`}
                    onPress={async () => {
                      setNightTime(preset);
                      await saveSettingValue('night_reflection_time', preset);
                      await saveSettingValue('night_reflection_enabled', 'true');
                      await syncNightAlertNow(true, {
                        ...settings,
                        night_reflection_time: preset,
                        night_reflection_enabled: 'true',
                      });
                    }}
                    style={[
                      styles.timeChip,
                      {
                        backgroundColor: active ? theme.accent : theme.trackBg,
                        borderColor: active ? theme.accent : theme.accentBorderRecessed,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#FFFFFF' : theme.text }}>
                      {preset}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <NeuButton
              size="sm"
              variant="coral"
              theme={theme}
              onPress={async () => {
                const res = await sendSoundVibrationTestNotification();
                if (!res.sent) {
                  Alert.alert('Permission Needed', 'Enable notifications in Android settings.');
                }
              }}
              style={{ width: '100%' }}
            >
              <Ionicons name="volume-high-outline" size={16} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 12 }}>
                Test Device Sound & Vibration
              </Text>
            </NeuButton>
          </NeuCard>
        </View>

        {/* ==================== GROUP 5: DATA, BACKUP, PRIVACY & SECURITY ==================== */}
        <NeuCard theme={theme} radius={22} padding={15} style={styles.card}>
          <GroupHeader
            icon="shield-checkmark-outline"
            title="5. Security & Account"
            subtitle="100% offline SQLite · biometric app lock · account removal"
            theme={theme}
          />

          <View style={[styles.toggleRow, { marginBottom: 12 }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>Biometric / PIN App Lock</Text>
              <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                Fingerprint, Face, or device passcode on launch
              </Text>
            </View>
            <NeuToggle
              value={settings.biometric_lock_enabled === 'true'}
              onValueChange={handleToggleBiometric}
              theme={theme}
            />
          </View>

          <TouchableOpacity
            onPress={() =>
              Alert.alert(
                'Delete My Account?',
                'Permanently erases ALL local tasks, work logs, reminders, sticky notes, exams, and profile. Cannot be undone.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete Forever', style: 'destructive', onPress: () => deleteMyAccount() },
                ]
              )
            }
            style={[
              styles.deleteAccountBtn,
              { borderColor: 'rgba(239, 68, 68, 0.45)', backgroundColor: 'rgba(239, 68, 68, 0.08)' },
            ]}
          >
            <Ionicons name="trash-outline" size={15} color={theme.danger} />
            <Text style={{ fontSize: 12, fontWeight: '800', color: theme.danger }}>
              Delete My Account & All Local Data
            </Text>
          </TouchableOpacity>
        </NeuCard>

        {/* 6. Schedule Import & Offline AI Pack (Optional Phase 2 LiteRT-LM) */}
        <NeuCard theme={theme} radius={22} padding={15} style={styles.card}>
          <GroupHeader
            icon="hardware-chip-outline"
            title="6. Schedule Import & Offline AI Pack"
            subtitle="Camera / PDF timetable & exam scanner · 0 MB until AI Pack downloaded"
            theme={theme}
          />

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: installedAiPack ? 'rgba(16,185,129,0.16)' : theme.trackBg }}>
              <Text style={{ fontSize: 10, fontWeight: '800', color: installedAiPack ? '#10B981' : theme.textMuted }}>
                {installedAiPack ? `Installed · ${formatBytes(installedAiPack.sizeBytes)}` : 'Not Installed'}
              </Text>
            </View>
            <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: theme.accentSoft }}>
              <Text style={{ fontSize: 10, fontWeight: '800', color: theme.accent }}>
                Backend: {aiBackend === 'GPU' ? 'GPU' : aiBackend === 'CPU' ? 'CPU' : aiCaps.nativeReady ? 'Auto GPU→CPU' : 'JS Ready'}
              </Text>
            </View>
            {aiCaps.totalRamGb > 0 ? (
              <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: theme.trackBg }}>
                <Text style={{ fontSize: 10, fontWeight: '700', color: theme.textMuted }}>
                  RAM: {aiCaps.totalRamGb} GB
                </Text>
              </View>
            ) : null}
          </View>

          {aiCaps.lowRamWarning ? (
            <View style={{ backgroundColor: 'rgba(245,158,11,0.14)', borderRadius: 10, padding: 8, marginBottom: 10 }}>
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#B45309' }}>
                Device RAM is {aiCaps.totalRamGb} GB — stick with Gemma 4 E2B for stability. Core app runs fast without any AI pack.
              </Text>
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
            {AI_PACK_MODEL_LIST.map((m) => {
              const sel = selectedAiModel === m.id;
              const locked = m.id === 'gemma4_e4b' && !aiCaps.canUseE4B;
              return (
                <TouchableOpacity
                  key={m.id}
                  onPress={() => {
                    if (locked) {
                      Alert.alert('6 GB+ RAM Required', `Gemma 4 E4B needs >= 6 GB RAM (detected ${aiCaps.totalRamGb || 'unknown'} GB).`);
                      return;
                    }
                    setSelectedAiModel(m.id);
                    refreshAiPackState(m.id);
                  }}
                  style={[
                    styles.miniChoice,
                    {
                      flex: 1,
                      opacity: locked ? 0.5 : 1,
                      backgroundColor: sel ? theme.accent : theme.trackBg,
                      borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                    {m.short}
                  </Text>
                  <Text style={{ fontSize: 9.5, color: sel ? 'rgba(255,255,255,0.85)' : theme.textMuted }}>
                    {m.sizeLabel}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {aiDownloading || aiProgress > 0 ? (
            <View style={{ marginBottom: 10 }}>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: theme.trackBg, overflow: 'hidden' }}>
                <View style={{ width: `${Math.round(aiProgress * 100)}%`, height: 8, backgroundColor: theme.accent }} />
              </View>
            </View>
          ) : null}

          {aiStatusMsg ? (
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textMuted, marginBottom: 8 }}>
              {aiStatusMsg}
            </Text>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 8 }}>
            {aiDownloading ? (
              <NeuButton label="Pause Download" size="sm" theme={theme} onPress={handlePauseAiDownload} style={{ flex: 1 }} />
            ) : !installedAiPack ? (
              <NeuButton
                label={aiResumeAvailable ? 'Resume AI Pack' : `Install ${selectedAiModel === 'gemma4_e4b' ? 'E4B' : 'E2B'}`}
                variant="coral"
                size="sm"
                theme={theme}
                onPress={handleInstallOrResumeAiPack}
                style={{ flex: 1 }}
              />
            ) : (
              <NeuButton label="Remove Pack" size="sm" theme={theme} onPress={handleDeleteAiPack} style={{ flex: 1 }} />
            )}
          </View>

          <View style={{ marginTop: 10 }}>
            <NeuButton
              size="sm"
              variant="coral"
              theme={theme}
              disabled={aiScanning}
              onPress={() => setScanSheetVisible(true)}
            >
              {aiScanning ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="cloud-upload-outline" size={15} color="#FFFFFF" />
              )}
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' }}>
                Import Timetable / Roster / Exam (Camera · Gallery · PDF)
              </Text>
            </NeuButton>
          </View>
        </NeuCard>

        {/* Brand Footer */}
        <NeuCard theme={theme} radius={22} padding={15} style={styles.card}>
          <View style={{ alignItems: 'center', gap: 5 }}>
            <AppLogoIcon size={46} theme={theme} />
            <Text style={{ fontSize: 14.5, fontWeight: '800', color: theme.text, marginTop: 2 }}>
              AMG Focus Flow
            </Text>
            <Text style={{ fontSize: 12, fontWeight: '800', color: theme.accent }}>
              Developed by Guruprasath A M
            </Text>
            <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
              100% Offline-First · Ultra-Low RAM Engine · Made in India
            </Text>
          </View>
        </NeuCard>
      </ScrollView>

      {aiConfirmPlan ? (
        <AiPlanConfirmSheet
          visible={Boolean(aiConfirmPlan)}
          initialPlan={aiConfirmPlan}
          settings={settings}
          theme={theme}
          onClose={() => setAiConfirmPlan(null)}
          onRetake={() => {
            setAiConfirmPlan(null);
            handleScanPhotoWithAi();
          }}
          onSaved={() => refreshAiPackState()}
        />
      ) : null}

      {scanSheetVisible ? (
        <ScheduleScanSheet
          visible={scanSheetVisible}
          onClose={() => setScanSheetVisible(false)}
          theme={theme}
          settings={settings}
          onOpenAiPackSettings={() => setScanSheetVisible(false)}
          onSaved={() => refreshAiPackState()}
        />
      ) : null}

      {/* Conditionally Mounted Modals (0 Idle RAM) */}
      {trackModalVisible ? (
        <Modal
          visible={trackModalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setTrackModalVisible(false)}
        >
          <View style={[styles.sheetBackdrop, { backgroundColor: theme.modalBackdrop }]}>
            <View style={[styles.sheet, { backgroundColor: theme.bg, borderColor: theme.accentBorder }]}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 0 }]}>
                  {editingTrack ? 'Edit Focus Track' : 'New Focus Track'}
                </Text>
                <TouchableOpacity onPress={() => setTrackModalVisible(false)}>
                  <Ionicons name="close" size={22} color={theme.textMuted} />
                </TouchableOpacity>
              </View>

              <Text style={[styles.label, { color: theme.textMuted }]}>Track Name</Text>
              <NeuRecessed theme={theme} radius={12} padding={3}>
                <TextInput
                  value={trName}
                  onChangeText={setTrName}
                  placeholder="e.g., Hardware Internship"
                  placeholderTextColor={theme.textSoft}
                  style={[styles.input, { color: theme.text }]}
                />
              </NeuRecessed>

              <Text style={[styles.label, { color: theme.textMuted }]}>Color</Text>
              <View style={styles.paletteRow}>
                {TRACK_COLOR_PALETTE.map((hex) => (
                  <TouchableOpacity
                    key={hex}
                    onPress={() => setTrColor(hex)}
                    style={[
                      styles.swatch,
                      {
                        backgroundColor: hex,
                        borderColor: trColor === hex ? theme.text : 'transparent',
                      },
                    ]}
                  />
                ))}
              </View>

              <Text style={[styles.label, { color: theme.textMuted }]}>Period</Text>
              <View style={styles.rowGap}>
                {['DAILY', 'WEEKLY', 'MONTHLY'].map((pr) => (
                  <TouchableOpacity
                    key={pr}
                    onPress={() => setTrPeriod(pr)}
                    style={[
                      styles.miniChoice,
                      {
                        backgroundColor: trPeriod === pr ? theme.accentSoft : theme.trackBg,
                        borderColor: trPeriod === pr ? theme.accent : 'transparent',
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: trPeriod === pr ? theme.accent : theme.textMuted }}>
                      {pr}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.label, { color: theme.textMuted }]}>Target Hours ({trPeriod.toLowerCase()})</Text>
              <NeuRecessed theme={theme} radius={12} padding={3}>
                <TextInput
                  value={trTargetHours}
                  onChangeText={setTrTargetHours}
                  keyboardType="number-pad"
                  placeholder="80"
                  placeholderTextColor={theme.textSoft}
                  style={[styles.input, { color: theme.text }]}
                />
              </NeuRecessed>

              <View style={[styles.rowGap, { marginTop: 18 }]}>
                {editingTrack ? (
                  <NeuButton
                    theme={theme}
                    onPress={() =>
                      Alert.alert('Delete Track', `Delete "${editingTrack.name}" and its tasks/logs?`, [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: async () => {
                            await removeTrack(editingTrack.id);
                            setTrackModalVisible(false);
                          },
                        },
                      ])
                    }
                    style={{ flex: 0.4 }}
                  >
                    <Ionicons name="trash-outline" size={18} color={theme.danger} />
                  </NeuButton>
                ) : null}
                <NeuButton
                  label="Save Track"
                  variant="coral"
                  theme={theme}
                  onPress={handleSaveTrack}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {locPicker !== null ? (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={() => setLocPicker(null)}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setLocPicker(null)}
            style={[styles.modalCenter, { backgroundColor: theme.modalBackdrop }]}
          >
            <View style={[styles.modalCard, { backgroundColor: theme.bg, borderColor: theme.accentBorder }]}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                {locPicker === 'country' ? 'Select Country' : `Select State (${userCountry})`}
              </Text>
              <ScrollView style={{ maxHeight: 300 }}>
                {(locPicker === 'country' ? COUNTRIES : STATES_BY_COUNTRY[userCountry] || ['General']).map((opt) => {
                  const selected = locPicker === 'country' ? opt === userCountry : opt === userState;
                  return (
                    <TouchableOpacity
                      key={opt}
                      onPress={() => {
                        if (locPicker === 'country') {
                          setUserCountry(opt);
                          setUserState((STATES_BY_COUNTRY[opt] || ['General'])[0]);
                        } else {
                          setUserState(opt);
                        }
                        setLocPicker(null);
                      }}
                      style={[
                        styles.listRow,
                        {
                          backgroundColor: selected ? theme.accentSoft : theme.trackBg,
                          borderWidth: 1,
                          borderColor: selected ? theme.accent : 'transparent',
                        },
                      ]}
                    >
                      <Text style={{ fontWeight: '700', color: selected ? theme.accent : theme.text, flex: 1 }}>
                        {opt}
                      </Text>
                      {selected ? <Ionicons name="checkmark-circle" size={18} color={theme.accent} /> : null}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </TouchableOpacity>
        </Modal>
      ) : null}

      {regionPickerVisible ? (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={() => setRegionPickerVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setRegionPickerVisible(false)}
            style={[styles.modalCenter, { backgroundColor: theme.modalBackdrop }]}
          >
            <View style={[styles.modalCard, { backgroundColor: theme.bg, borderColor: theme.accentBorder }]}>
              <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 4 }]}>
                Regional Calendar
              </Text>
              <Text style={{ fontSize: 11.5, color: theme.textMuted, marginBottom: 10 }}>
                English Calendar is always shown. Auto-match uses your Country & State.
              </Text>
              <ScrollView style={{ maxHeight: 340 }}>
                {REGIONAL_CALENDARS.map((cal) => {
                  const selected = regionalMode === cal.key;
                  const autoHint =
                    cal.key === 'auto'
                      ? ` → ${getRegionalCalendarLabel(
                          resolveRegionalCalendarKey(settings.user_country, settings.user_state, 'auto')
                        )}`
                      : '';
                  return (
                    <TouchableOpacity
                      key={cal.key}
                      onPress={async () => {
                        await saveSettingValue('regional_calendar_mode', cal.key);
                        setRegionPickerVisible(false);
                      }}
                      style={[
                        styles.listRow,
                        {
                          backgroundColor: selected ? theme.accentSoft : theme.trackBg,
                          borderWidth: 1,
                          borderColor: selected ? theme.accent : 'transparent',
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: selected ? theme.accent : theme.text, flex: 1 }}>
                        {cal.label}
                        {autoHint}
                      </Text>
                      {selected ? <Ionicons name="checkmark-circle" size={18} color={theme.accent} /> : null}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </TouchableOpacity>
        </Modal>
      ) : null}

      {linkDeviceVisible ? (
        <LinkDeviceScreen
          visible={linkDeviceVisible}
          onClose={() => setLinkDeviceVisible(false)}
          theme={theme}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 30,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  title: {
    fontSize: 23,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 14,
  },
  card: {
    marginBottom: 13,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  groupIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    marginBottom: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  rowLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 5,
  },
  input: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13.5,
    fontWeight: '600',
  },
  rowGap: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  pillBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  miniChoice: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownChip: {
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chipRowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  timeChip: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 13,
    borderWidth: 1,
  },
  colorDot: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
  },
  emptyTrackBox: {
    padding: 12,
    borderRadius: 13,
    marginBottom: 8,
  },
  deleteAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 11,
    borderRadius: 14,
    marginBottom: 8,
    gap: 10,
  },
  sheetBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    borderTopWidth: 1,
  },
  paletteRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2.5,
  },
  modalCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
  },
});
