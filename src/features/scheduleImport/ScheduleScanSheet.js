/**
 * ScheduleScanSheet — Shared 1-tap Camera / Gallery / PDF Schedule Import sheet.
 * Flow: Source (Camera | Gallery | PDF) -> Type (Timetable | Work Roster | Exam Schedule)
 *   -> AI Pack installed: runAiDocumentScan() -> AiPlanConfirmSheet -> commitConfirmedAiPlan()
 *   -> AI Pack missing:   non-blocking "Install AI Pack (optional)" + "Enter Manually" -> AiPlanConfirmSheet
 * Safety Gate: zero SQLite writes until the user taps Save inside AiPlanConfirmSheet.
 */
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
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

import NeuButton from '../../components/NeuButton';
import NeuRecessed from '../../components/NeuRecessed';
import { getInstalledAiPack } from '../aiPack/aiPackManager';
import AiPlanConfirmSheet from '../aiPack/AiPlanConfirmSheet';
import { generateDeterministicT7Blocks, runAiDocumentScan } from '../aiPack/plannerPrompts';
import { resolveAudienceMode } from '../audienceMode/audienceMode';

const IMPORT_TYPES = [
  { id: 'timetable', label: 'College Timetable', icon: 'school-outline' },
  { id: 'roster', label: 'Work Roster', icon: 'briefcase-outline' },
  { id: 'exam', label: 'Exam Schedule', icon: 'ribbon-outline' },
];

const DAYS = [
  { idx: 1, short: 'Mon' },
  { idx: 2, short: 'Tue' },
  { idx: 3, short: 'Wed' },
  { idx: 4, short: 'Thu' },
  { idx: 5, short: 'Fri' },
  { idx: 6, short: 'Sat' },
  { idx: 0, short: 'Sun' },
];

function defaultFutureDate(daysAhead = 7) {
  const d = new Date(Date.now() + daysAhead * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function ScheduleScanSheet({
  visible,
  onClose,
  theme,
  settings = {},
  initialType = 'timetable',
  onOpenAiPackSettings,
  onSaved,
}) {
  const [importType, setImportType] = useState(initialType);
  const [installedPack, setInstalledPack] = useState(null);
  const [checkingPack, setCheckingPack] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmPlan, setConfirmPlan] = useState(null);
  const [manualOpen, setManualOpen] = useState(false);

  // Manual entry fallback fields
  const [manualTitle, setManualTitle] = useState('');
  const [manualDay, setManualDay] = useState(1);
  const [manualStart, setManualStart] = useState('09:00');
  const [manualEnd, setManualEnd] = useState('10:00');
  const [manualDate, setManualDate] = useState(() => defaultFutureDate(7));
  const [manualRoom, setManualRoom] = useState('');

  const [prevOpenKey, setPrevOpenKey] = useState('');
  const openKey = visible ? `open:${initialType}` : 'closed';
  if (openKey !== prevOpenKey) {
    setPrevOpenKey(openKey);
    if (visible) {
      setImportType(initialType);
      setStatusMsg('');
      setCheckingPack(true);
    }
  }

  useEffect(() => {
    if (!visible) return undefined;
    let active = true;
    getInstalledAiPack()
      .then((pack) => {
        if (active) setInstalledPack(pack || null);
      })
      .catch(() => {
        if (active) setInstalledPack(null);
      })
      .finally(() => {
        if (active) setCheckingPack(false);
      });
    return () => {
      active = false;
    };
  }, [visible, initialType]);

  const audienceMode = resolveAudienceMode(settings);

  const runScanWithInput = async (scanParams) => {
    if (!installedPack) {
      setManualOpen(true);
      setStatusMsg('Offline AI Pack is not installed yet — install it optionally or enter details manually below.');
      return;
    }
    setScanning(true);
    setStatusMsg('Preprocessing & classifying schedule offline…');
    try {
      const plan = await runAiDocumentScan({
        ...scanParams,
        audienceMode,
      });
      setStatusMsg('');
      setConfirmPlan(plan);
    } catch (err) {
      Alert.alert('Scan Error', err?.message || 'Could not parse document. You can enter items manually.');
      setStatusMsg('Scan could not complete — you can retry or use manual entry.');
    } finally {
      setScanning(false);
    }
  };

  const handleCamera = async () => {
    if (!installedPack) {
      setManualOpen(true);
      setStatusMsg('Install the optional Offline AI Pack to auto-read photos, or enter manually below.');
      return;
    }
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera Permission', 'Allow camera access to scan your timetable or exam sheet.');
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });
      if (res.canceled || !res.assets?.[0]?.uri) return;
      const asset = res.assets[0];
      await runScanWithInput({
        imageUri: asset.uri,
        imageWidth: asset.width || 0,
        imageHeight: asset.height || 0,
      });
    } catch (err) {
      Alert.alert('Camera Error', err?.message || 'Could not open camera.');
    }
  };

  const handleGallery = async () => {
    if (!installedPack) {
      setManualOpen(true);
      setStatusMsg('Install the optional Offline AI Pack to auto-read images, or enter manually below.');
      return;
    }
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Photo Permission', 'Allow gallery access to choose a timetable or roster image.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });
      if (res.canceled || !res.assets?.[0]?.uri) return;
      const asset = res.assets[0];
      await runScanWithInput({
        imageUri: asset.uri,
        imageWidth: asset.width || 0,
        imageHeight: asset.height || 0,
      });
    } catch (err) {
      Alert.alert('Gallery Error', err?.message || 'Could not pick image.');
    }
  };

  const handlePdf = async () => {
    if (!installedPack) {
      setManualOpen(true);
      setStatusMsg('Install the optional Offline AI Pack to parse PDFs, or enter manually below.');
      return;
    }
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]?.uri) return;
      const file = res.assets[0];
      const isPdf = String(file.mimeType || '').includes('pdf') || /\.pdf$/i.test(String(file.name || ''));
      await runScanWithInput(
        isPdf
          ? { pdfUri: file.uri, pdfName: file.name || 'schedule.pdf' }
          : { imageUri: file.uri }
      );
    } catch (err) {
      Alert.alert('PDF Error', err?.message || 'Could not open document picker.');
    }
  };

  const handleOpenManualConfirm = () => {
    const cleanTitle = manualTitle.trim();
    if (!cleanTitle) {
      Alert.alert('Title Required', 'Enter a class, shift, or exam title first.');
      return;
    }
    const tag = importType === 'roster' ? 'working_pro' : 'student';
    if (importType === 'exam') {
      const dl = [
        {
          title: cleanTitle,
          due_date: manualDate.trim() || defaultFutureDate(7),
          due_time: manualStart.trim() || '09:00',
          category: 'exam',
          priority_tag: 'urgent',
          audience_tag: tag,
          weight: 2,
          notes: manualRoom.trim(),
        },
      ];
      setConfirmPlan({
        recurring_schedule: [],
        deadlines: dl,
        study_plan_blocks: generateDeterministicT7Blocks(dl),
        sourceLabel: 'Manual Exam Entry',
        backend: 'MANUAL',
      });
      return;
    }
    setConfirmPlan({
      recurring_schedule: [
        {
          title: cleanTitle,
          day_of_week: manualDay,
          start_time: manualStart.trim() || '09:00',
          end_time: manualEnd.trim() || '10:00',
          room_or_link: manualRoom.trim(),
          audience_tag: tag,
          priority_tag: 'deep_work',
        },
      ],
      deadlines: [],
      study_plan_blocks: [],
      sourceLabel: importType === 'roster' ? 'Manual Work Roster' : 'Manual Timetable',
      backend: 'MANUAL',
    });
  };

  return (
    <>
      <Modal visible={Boolean(visible)} transparent animationType="slide" onRequestClose={onClose}>
        <Pressable style={styles.backdrop} onPress={onClose}>
          <Pressable
            style={[
              styles.sheet,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder },
            ]}
            onPress={() => {}}
          >
            <View style={[styles.handle, { backgroundColor: theme.border }]} />
            <View style={styles.headerRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: theme.text }]}>Import Schedule</Text>
                <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                  {checkingPack
                    ? 'Checking offline AI status…'
                    : installedPack
                      ? 'Offline AI Pack ready · Camera, Gallery, or PDF'
                      : 'Optional AI Pack not installed · Manual entry ready'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: theme.trackBg }]}
              >
                <Ionicons name="close" size={16} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 }}>
              {/* Step 1: Schedule Type */}
              <Text style={[styles.label, { color: theme.textMuted }]}>1. Schedule Type</Text>
              <View style={styles.typeRow}>
                {IMPORT_TYPES.map((t) => {
                  const sel = importType === t.id;
                  return (
                    <TouchableOpacity
                      key={t.id}
                      onPress={() => setImportType(t.id)}
                      style={[
                        styles.typeChip,
                        {
                          backgroundColor: sel ? theme.accent : theme.trackBg,
                          borderColor: sel ? theme.accent : theme.accentBorder,
                        },
                      ]}
                    >
                      <Ionicons name={t.icon} size={13} color={sel ? '#FFFFFF' : theme.accent} />
                      <Text
                        numberOfLines={1}
                        style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}
                      >
                        {t.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Step 2: Source */}
              <Text style={[styles.label, { color: theme.textMuted }]}>2. Choose Source</Text>
              <View style={styles.sourceRow}>
                <TouchableOpacity
                  disabled={scanning}
                  onPress={handleCamera}
                  style={[styles.sourceCard, { backgroundColor: theme.trackBg, borderColor: theme.accentBorder }]}
                >
                  <Ionicons name="camera-outline" size={20} color={theme.accent} />
                  <Text style={[styles.sourceText, { color: theme.text }]}>Camera</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={scanning}
                  onPress={handleGallery}
                  style={[styles.sourceCard, { backgroundColor: theme.trackBg, borderColor: theme.accentBorder }]}
                >
                  <Ionicons name="images-outline" size={20} color={theme.accent} />
                  <Text style={[styles.sourceText, { color: theme.text }]}>Gallery</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={scanning}
                  onPress={handlePdf}
                  style={[styles.sourceCard, { backgroundColor: theme.trackBg, borderColor: theme.accentBorder }]}
                >
                  <Ionicons name="document-text-outline" size={20} color={theme.accent} />
                  <Text style={[styles.sourceText, { color: theme.text }]}>PDF</Text>
                </TouchableOpacity>
              </View>

              {scanning ? (
                <View style={[styles.statusBox, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
                  <ActivityIndicator size="small" color={theme.accent} />
                  <Text style={{ fontSize: 11, fontWeight: '700', color: theme.accent, flex: 1 }}>
                    {statusMsg || 'Scanning offline…'}
                  </Text>
                </View>
              ) : statusMsg ? (
                <View style={[styles.statusBox, { backgroundColor: theme.trackBg, borderColor: theme.border }]}>
                  <Ionicons name="information-circle-outline" size={15} color={theme.accent} />
                  <Text style={{ fontSize: 10.5, fontWeight: '600', color: theme.textMuted, flex: 1 }}>
                    {statusMsg}
                  </Text>
                </View>
              ) : null}

              {/* Non-blocking Fallback when AI Pack is not installed */}
              {!installedPack && !checkingPack ? (
                <View style={[styles.fallbackBox, { backgroundColor: theme.trackBg, borderColor: theme.accentBorder }]}>
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.text }}>
                    Auto-scan needs the optional Offline AI Pack
                  </Text>
                  <Text style={{ fontSize: 10.5, color: theme.textMuted, marginTop: 2, marginBottom: 8 }}>
                    Download Gemma 4 on-device in Settings §6, or add entries manually right now.
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <NeuButton
                      label="Install AI Pack (Optional)"
                      variant="coral"
                      size="sm"
                      theme={theme}
                      onPress={() => {
                        onClose?.();
                        onOpenAiPackSettings?.();
                      }}
                      style={{ flex: 1 }}
                    />
                    <NeuButton
                      label={manualOpen ? 'Hide Manual' : 'Enter Manually'}
                      size="sm"
                      theme={theme}
                      onPress={() => setManualOpen((v) => !v)}
                      style={{ flex: 1 }}
                    />
                  </View>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={() => setManualOpen((v) => !v)}
                  style={{ alignSelf: 'flex-end', marginBottom: 8 }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>
                    {manualOpen ? 'Hide manual form' : 'Or enter manually →'}
                  </Text>
                </TouchableOpacity>
              )}

              {manualOpen ? (
                <View style={[styles.manualBox, { backgroundColor: theme.bg, borderColor: theme.border }]}>
                  <Text style={[styles.label, { color: theme.textMuted }]}>
                    Manual Entry (Reviewed in Confirm Sheet before saving)
                  </Text>
                  <NeuRecessed theme={theme} radius={10} padding={2} style={{ marginBottom: 8 }}>
                    <TextInput
                      value={manualTitle}
                      onChangeText={setManualTitle}
                      placeholder={
                        importType === 'exam'
                          ? 'Exam title (e.g., Digital Electronics)'
                          : importType === 'roster'
                            ? 'Shift / meeting title (e.g., Sprint Standup)'
                            : 'Class title (e.g., OS Lecture)'
                      }
                      placeholderTextColor={theme.textSoft}
                      style={[styles.input, { color: theme.text }]}
                    />
                  </NeuRecessed>

                  {importType === 'exam' ? (
                    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                      <NeuRecessed theme={theme} radius={10} padding={2} style={{ flex: 1 }}>
                        <TextInput
                          value={manualDate}
                          onChangeText={setManualDate}
                          placeholder="YYYY-MM-DD"
                          placeholderTextColor={theme.textSoft}
                          style={[styles.input, { color: theme.text }]}
                        />
                      </NeuRecessed>
                      <NeuRecessed theme={theme} radius={10} padding={2} style={{ width: 92 }}>
                        <TextInput
                          value={manualStart}
                          onChangeText={setManualStart}
                          placeholder="09:00"
                          placeholderTextColor={theme.textSoft}
                          style={[styles.input, { color: theme.text }]}
                        />
                      </NeuRecessed>
                    </View>
                  ) : (
                    <>
                      <View style={{ flexDirection: 'row', gap: 4, marginBottom: 8 }}>
                        {DAYS.map((d) => {
                          const sel = manualDay === d.idx;
                          return (
                            <TouchableOpacity
                              key={d.idx}
                              onPress={() => setManualDay(d.idx)}
                              style={[
                                styles.dayChip,
                                {
                                  backgroundColor: sel ? theme.accent : theme.trackBg,
                                  borderColor: sel ? theme.accent : theme.border,
                                },
                              ]}
                            >
                              <Text style={{ fontSize: 9.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                                {d.short}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                        <NeuRecessed theme={theme} radius={10} padding={2} style={{ flex: 1 }}>
                          <TextInput
                            value={manualStart}
                            onChangeText={setManualStart}
                            placeholder="Start 09:00"
                            placeholderTextColor={theme.textSoft}
                            style={[styles.input, { color: theme.text }]}
                          />
                        </NeuRecessed>
                        <NeuRecessed theme={theme} radius={10} padding={2} style={{ flex: 1 }}>
                          <TextInput
                            value={manualEnd}
                            onChangeText={setManualEnd}
                            placeholder="End 10:00"
                            placeholderTextColor={theme.textSoft}
                            style={[styles.input, { color: theme.text }]}
                          />
                        </NeuRecessed>
                      </View>
                    </>
                  )}

                  <NeuRecessed theme={theme} radius={10} padding={2} style={{ marginBottom: 10 }}>
                    <TextInput
                      value={manualRoom}
                      onChangeText={setManualRoom}
                      placeholder="Room, link, or notes (optional)"
                      placeholderTextColor={theme.textSoft}
                      style={[styles.input, { color: theme.text }]}
                    />
                  </NeuRecessed>

                  <NeuButton
                    label="Review & Confirm →"
                    variant="coral"
                    size="sm"
                    theme={theme}
                    onPress={handleOpenManualConfirm}
                  />
                </View>
              ) : null}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {confirmPlan ? (
        <AiPlanConfirmSheet
          visible={Boolean(confirmPlan)}
          initialPlan={confirmPlan}
          settings={settings}
          theme={theme}
          onClose={() => setConfirmPlan(null)}
          onRetake={() => {
            setConfirmPlan(null);
            handleCamera();
          }}
          onSaved={(counts) => {
            setConfirmPlan(null);
            setManualTitle('');
            setManualRoom('');
            onSaved?.(counts);
            onClose?.();
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 24,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  title: { fontSize: 15.5, fontWeight: '800' },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  typeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  sourceRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  sourceCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  sourceText: { fontSize: 11.5, fontWeight: '800' },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
  fallbackBox: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  manualBox: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  input: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
    fontWeight: '600',
  },
  dayChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
});
