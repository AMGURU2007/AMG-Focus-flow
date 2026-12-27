import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import AppLogoIcon from '../components/AppLogoIcon';
import NeuButton from '../components/NeuButton';
import NeuCard from '../components/NeuCard';
import NeuRecessed from '../components/NeuRecessed';
import { useApp } from '../context/AppContext';
import {
  COUNTRIES,
  COUNTRY_DIAL_CODES,
  DIAL_CODE_OPTIONS,
  STATES_BY_COUNTRY,
} from '../data/holidays';
import {
  AUTO_CLOSE_MS,
  HOLD_DURATION_MS,
  advanceTriggerOnTimeoutOrFail,
  isLockedOut,
  normalizeTriggerStep,
  resolveLockoutState,
} from '../services/devTriggerEngine';
import { isValidEmail } from '../services/otpService';
import { checkExistingMobileAccount } from '../services/userRegistryService';

const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'];

export default function SignInScreen() {
  const {
    theme,
    settings,
    hasProfile,
    devPuzzleCode,
    devInitialTriggerStep,
    completeSignIn,
    resumeExistingAccount,
    saveSettingValue,
    openDeveloperLogin,
  } = useApp();

  const [name, setName] = useState('');
  const [country, setCountry] = useState('India');
  const [dialCode, setDialCode] = useState(COUNTRY_DIAL_CODES.India);
  const [phoneDigits, setPhoneDigits] = useState('');
  const [email, setEmail] = useState('');
  const [regionState, setRegionState] = useState('Tamil Nadu');
  const [pickerType, setPickerType] = useState(null); // 'country' | 'state' | 'dial'
  // After Log Out (hasProfile=true), show Sign-In directly; fresh install shows Create Account
  const [authMode, setAuthMode] = useState(hasProfile ? 'signin' : 'create');

  useEffect(() => {
    setAuthMode(hasProfile ? 'signin' : 'create');
  }, [hasProfile]);

  const [duplicateUser, setDuplicateUser] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Strict 3-second continuous long-press rotating trigger + 3s auto-close + 24h lockout
  const activeTriggerStep = normalizeTriggerStep(settings.dev_trigger_step);
  const lockoutUntil = Number(settings.dev_lockout_until || 0);
  const [iconPressed, setIconPressed] = useState(false);

  const [puzzleVisible, setPuzzleVisible] = useState(false);
  const [puzzleCode, setPuzzleCode] = useState('');
  const [countdownSec, setCountdownSec] = useState(3);
  const holdTimerRef = useRef(null);
  const autoCloseTimerRef = useRef(null);
  const countdownIntervalRef = useRef(null);

  const clearHoldTimer = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const clearPuzzleTimers = () => {
    if (autoCloseTimerRef.current) clearTimeout(autoCloseTimerRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    autoCloseTimerRef.current = null;
    countdownIntervalRef.current = null;
  };

  const activeTriggerStepRef = useRef(activeTriggerStep);
  const lockoutUntilRef = useRef(lockoutUntil);
  activeTriggerStepRef.current = activeTriggerStep;
  lockoutUntilRef.current = lockoutUntil;

  useEffect(() => {
    const state = resolveLockoutState(activeTriggerStep, lockoutUntil, Date.now());
    if (state.expired) {
      saveSettingValue('dev_lockout_until', '0');
      saveSettingValue('dev_trigger_step', '1');
    }
    return () => {
      clearHoldTimer();
      clearPuzzleTimers();
    };
  }, []);

  const rotateOrLock = async () => {
    const res = advanceTriggerOnTimeoutOrFail(activeTriggerStepRef.current, Date.now());
    await saveSettingValue('dev_trigger_step', String(res.nextStep));
    if (res.locked && res.lockoutUntil) {
      await saveSettingValue('dev_lockout_until', String(res.lockoutUntil));
    }
  };

  const closeAndRotate = async () => {
    clearPuzzleTimers();
    setPuzzleVisible(false);
    setPuzzleCode('');
    await rotateOrLock();
  };

  const startAutoCloseCountdown = () => {
    clearPuzzleTimers();
    setCountdownSec(3);
    countdownIntervalRef.current = setInterval(() => {
      setCountdownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    autoCloseTimerRef.current = setTimeout(() => {
      closeAndRotate();
    }, AUTO_CLOSE_MS);
  };

  const handleHotspotPressIn = (positionStep) => {
    if (positionStep === 1) setIconPressed(true);
    clearHoldTimer();

    const state = resolveLockoutState(
      activeTriggerStepRef.current,
      lockoutUntilRef.current,
      Date.now()
    );
    if (state.expired) {
      saveSettingValue('dev_lockout_until', '0');
      saveSettingValue('dev_trigger_step', '1');
    }
    if (isLockedOut(state.lockoutUntil, Date.now())) return;
    if (positionStep !== state.nextStep) return;

    holdTimerRef.current = setTimeout(() => {
      holdTimerRef.current = null;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setPuzzleCode('');
      setPuzzleVisible(true);
      startAutoCloseCountdown();
    }, HOLD_DURATION_MS);
  };

  const handleHotspotPressOut = (positionStep) => {
    if (positionStep === 1) setIconPressed(false);
    clearHoldTimer();
  };

  const handleKeypadPress = async (key) => {
    startAutoCloseCountdown();
    if (key === 'C') {
      setPuzzleCode('');
      return;
    }
    if (key === '⌫') {
      setPuzzleCode((prev) => prev.slice(0, -1));
      return;
    }
    if (puzzleCode.length >= 4) return;
    const next = puzzleCode + key;
    setPuzzleCode(next);
    if (next.length === 4) {
      clearPuzzleTimers();
      const expectedCode = String(devPuzzleCode || '5577').trim() || '5577';
      if (next === expectedCode) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setPuzzleVisible(false);
        setPuzzleCode('');
        await saveSettingValue('dev_trigger_step', String(devInitialTriggerStep || 1));
        openDeveloperLogin();
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        setPuzzleVisible(false);
        setPuzzleCode('');
        await rotateOrLock();
      }
    }
  };

  const finalizeSignIn = async (accountType = 'PRIMARY') => {
    const fullPhone = `${dialCode} ${phoneDigits.replace(/\D/g, '')}`;
    setSaving(true);
    try {
      await completeSignIn({
        name: name.trim(),
        phone: fullPhone,
        email: email.trim(),
        country,
        state: regionState,
        accountType,
      });
    } catch (err) {
      setError(err?.message || 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleContinue = async () => {
    const cleanName = name.trim();
    const digitsOnly = phoneDigits.replace(/\D/g, '');
    const cleanEmail = email.trim();

    if (cleanName.length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (digitsOnly.length < 10) {
      setError('Please enter a valid mobile number (at least 10 digits).');
      return;
    }
    if (cleanEmail && !isValidEmail(cleanEmail)) {
      setError('Please enter a valid email address or leave email blank.');
      return;
    }

    setError('');
    const fullPhone = `${dialCode} ${digitsOnly}`;
    const existing = await checkExistingMobileAccount(fullPhone);
    if (existing) {
      setDuplicateUser(existing);
      return;
    }

    await finalizeSignIn('PRIMARY');
  };

  const stateOptions = STATES_BY_COUNTRY[country] || ['General'];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} backgroundColor={theme.bg} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ flex: 1 }}>
            {/* Strict 3-second continuous long-press rotating hotspots */}
            <View style={styles.brandBlock}>
              <View style={styles.iconHotspotRow}>
                <Pressable
                  onPressIn={() => handleHotspotPressIn(4)}
                  onPressOut={() => handleHotspotPressOut(4)}
                  style={styles.sideHotspot}
                />
                <View style={{ width: 28 }} />
                <Pressable
                  onPressIn={() => handleHotspotPressIn(1)}
                  onPressOut={() => handleHotspotPressOut(1)}
                >
                  <AppLogoIcon size={96} theme={theme} pressed={iconPressed} />
                </Pressable>
                <View style={{ width: 28 }} />
                <Pressable
                  onPressIn={() => handleHotspotPressIn(3)}
                  onPressOut={() => handleHotspotPressOut(3)}
                  style={styles.sideHotspot}
                />
              </View>
              <Pressable
                onPressIn={() => handleHotspotPressIn(2)}
                onPressOut={() => handleHotspotPressOut(2)}
              >
                <Text style={[styles.appName, { color: theme.text }]}>AMG Focus Flow</Text>
              </Pressable>
              <Text style={[styles.tagline, { color: theme.textMuted }]}>
                Offline-first focus timer, active-window tasks & regional calendar
              </Text>
            </View>

            <NeuCard theme={theme} radius={26} padding={20} elevated style={styles.card}>
              {hasProfile && authMode === 'signin' ? (
                <View style={{ alignItems: 'center', paddingVertical: 8 }}>
                  <View
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 32,
                      backgroundColor: theme.accentSoft,
                      borderColor: theme.accentBorder,
                      borderWidth: 1.5,
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: 12,
                    }}
                  >
                    <Ionicons name="person" size={30} color={theme.accent} />
                  </View>
                  <Text style={[styles.cardTitle, { color: theme.text, textAlign: 'center' }]}>
                    Sign In
                  </Text>
                  <Text style={[styles.cardSub, { color: theme.textMuted, textAlign: 'center', marginBottom: 14 }]}>
                    Welcome back, {settings.user_name}
                  </Text>

                  <View
                    style={{
                      width: '100%',
                      backgroundColor: theme.trackBg,
                      borderColor: theme.accentBorderRecessed,
                      borderWidth: 1,
                      borderRadius: 16,
                      padding: 13,
                      marginBottom: 18,
                      gap: 4,
                    }}
                  >
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.text }}>
                      {settings.user_name}
                    </Text>
                    <Text style={{ fontSize: 12, color: theme.textMuted }}>
                      {settings.user_phone || '—'}
                    </Text>
                    <Text style={{ fontSize: 11.5, color: theme.textSoft }}>
                      {settings.user_state}, {settings.user_country}
                    </Text>
                  </View>

                  <NeuButton
                    label="Sign In"
                    variant="coral"
                    size="lg"
                    theme={theme}
                    onPress={resumeExistingAccount}
                    style={{ width: '100%' }}
                  />

                  <TouchableOpacity
                    onPress={() => {
                      setError('');
                      setAuthMode('create');
                    }}
                    style={{ marginTop: 18, paddingVertical: 6 }}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.textMuted }}>
                      New here?{' '}
                      <Text style={{ color: theme.accent, fontWeight: '800' }}>
                        Create a new user
                      </Text>
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <>
                  <Text style={[styles.cardTitle, { color: theme.text }]}>
                    Create Account
                  </Text>
                  <Text style={[styles.cardSub, { color: theme.textMuted }]}>
                    Private by design: tasks, logs, reminders, sticky notes & voice notes stay 100% on your device.
                  </Text>

              <Text style={[styles.label, { color: theme.textMuted }]}>Your Name *</Text>
              <NeuRecessed theme={theme} radius={14} padding={3}>
                <View style={styles.inputRow}>
                  <Ionicons name="person-outline" size={17} color={theme.textSoft} />
                  <TextInput
                    value={name}
                    onChangeText={(t) => {
                      setName(t);
                      if (error) setError('');
                    }}
                    placeholder="Enter your name"
                    placeholderTextColor={theme.textSoft}
                    autoCapitalize="words"
                    style={[styles.input, { color: theme.text }]}
                  />
                </View>
              </NeuRecessed>

              <View style={styles.locRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, { color: theme.textMuted }]}>Country</Text>
                  <TouchableOpacity
                    onPress={() => setPickerType('country')}
                    style={[styles.pickerBtn, { backgroundColor: theme.trackBg, borderColor: theme.accentBorderRecessed }]}
                  >
                    <Text style={[styles.pickerText, { color: theme.text }]} numberOfLines={1}>
                      {country}
                    </Text>
                    <Ionicons name="chevron-down" size={14} color={theme.textMuted} />
                  </TouchableOpacity>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, { color: theme.textMuted }]}>State / Region</Text>
                  <TouchableOpacity
                    onPress={() => setPickerType('state')}
                    style={[styles.pickerBtn, { backgroundColor: theme.trackBg, borderColor: theme.accentBorderRecessed }]}
                  >
                    <Text style={[styles.pickerText, { color: theme.text }]} numberOfLines={1}>
                      {regionState}
                    </Text>
                    <Ionicons name="chevron-down" size={14} color={theme.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={[styles.label, { color: theme.textMuted }]}>Mobile Number *</Text>
              <View style={styles.phoneRow}>
                <TouchableOpacity
                  onPress={() => setPickerType('dial')}
                  style={[styles.dialBtn, { backgroundColor: theme.trackBg, borderColor: theme.accentBorderRecessed }]}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.text }}>
                    {dialCode}
                  </Text>
                  <Ionicons name="chevron-down" size={12} color={theme.textMuted} />
                </TouchableOpacity>
                <NeuRecessed theme={theme} radius={14} padding={3} style={{ flex: 1 }}>
                  <TextInput
                    value={phoneDigits}
                    onChangeText={(t) => {
                      setPhoneDigits(t.replace(/[^\d\s-]/g, ''));
                      if (error) setError('');
                    }}
                    placeholder="Enter your mobile number (min 10 digits)"
                    placeholderTextColor={theme.textSoft}
                    keyboardType="phone-pad"
                    style={[styles.input, { color: theme.text, paddingHorizontal: 10 }]}
                  />
                </NeuRecessed>
              </View>

              <Text style={[styles.label, { color: theme.textMuted }]}>Email (optional)</Text>
              <NeuRecessed theme={theme} radius={14} padding={3}>
                <View style={styles.inputRow}>
                  <Ionicons name="mail-outline" size={17} color={theme.textSoft} />
                  <TextInput
                    value={email}
                    onChangeText={(t) => {
                      setEmail(t);
                      if (error) setError('');
                    }}
                    placeholder="you@example.com"
                    placeholderTextColor={theme.textSoft}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    style={[styles.input, { color: theme.text }]}
                  />
                </View>
              </NeuRecessed>

              {error ? (
                <View style={styles.errorRow}>
                  <Ionicons name="alert-circle" size={15} color={theme.danger} />
                  <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
                </View>
              ) : null}

              <NeuButton
                label={saving ? 'Creating...' : 'Create Account & Continue'}
                variant="coral"
                size="lg"
                theme={theme}
                disabled={saving}
                onPress={handleContinue}
                style={{ marginTop: 20 }}
              />

              {hasProfile ? (
                <TouchableOpacity
                  onPress={() => {
                    setError('');
                    setAuthMode('signin');
                  }}
                  style={{ marginTop: 14, alignItems: 'center', paddingVertical: 4 }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.textMuted }}>
                    Already have an account?{' '}
                    <Text style={{ color: theme.accent, fontWeight: '800' }}>Sign In</Text>
                  </Text>
                </TouchableOpacity>
              ) : null}
                </>
              )}
            </NeuCard>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* One Mobile Number Policy Choice Modal */}
      <Modal
        visible={Boolean(duplicateUser)}
        transparent
        animationType="fade"
        onRequestClose={() => setDuplicateUser(null)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: theme.modalBackdrop }]}>
          <View style={[styles.modalCard, { backgroundColor: theme.bg, borderColor: theme.accentBorder }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              Mobile Number Already Registered
            </Text>
            <Text style={{ fontSize: 12.5, color: theme.textMuted, lineHeight: 18, marginBottom: 14 }}>
              This mobile number is already linked to profile &quot;{duplicateUser?.name}&quot;. Choose
              how you want to proceed:
            </Text>
            <NeuButton
              variant="coral"
              size="sm"
              theme={theme}
              label="Sign in to existing profile"
              onPress={async () => {
                setDuplicateUser(null);
                if (hasProfile) await resumeExistingAccount();
                else await finalizeSignIn('PRIMARY');
              }}
              style={{ marginBottom: 10 }}
            />
            <NeuButton
              size="sm"
              theme={theme}
              label="Create Add-On Profile Sheet"
              onPress={async () => {
                setDuplicateUser(null);
                await finalizeSignIn('ADD_ON');
              }}
              style={{ marginBottom: 8 }}
            />
            <TouchableOpacity onPress={() => setDuplicateUser(null)} style={{ alignSelf: 'center', marginTop: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Country / State / Dial Code Picker Modal */}
      <Modal
        visible={pickerType !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerType(null)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setPickerType(null)}
          style={[styles.modalOverlay, { backgroundColor: theme.modalBackdrop }]}
        >
          <View style={[styles.modalCard, { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              {pickerType === 'country'
                ? 'Select Country'
                : pickerType === 'dial'
                  ? 'Select Country Code'
                  : `Select State (${country})`}
            </Text>
            <ScrollView style={{ maxHeight: 320 }}>
              {pickerType === 'dial'
                ? DIAL_CODE_OPTIONS.map((item) => {
                    const selected = item.code === dialCode && item.country === country;
                    return (
                      <TouchableOpacity
                        key={`${item.country}-${item.code}`}
                        onPress={() => {
                          setDialCode(item.code);
                          setPickerType(null);
                        }}
                        style={[
                          styles.pickerOption,
                          {
                            backgroundColor: selected ? theme.accentSoft : theme.trackBg,
                            borderColor: selected ? theme.accent : 'transparent',
                          },
                        ]}
                      >
                        <Text style={{ fontWeight: '700', color: theme.text }}>
                          {item.country} ({item.code})
                        </Text>
                      </TouchableOpacity>
                    );
                  })
                : (pickerType === 'country' ? COUNTRIES : stateOptions).map((opt) => {
                    const selected = pickerType === 'country' ? opt === country : opt === regionState;
                    return (
                      <TouchableOpacity
                        key={opt}
                        onPress={() => {
                          if (pickerType === 'country') {
                            setCountry(opt);
                            setDialCode(COUNTRY_DIAL_CODES[opt] || '+1');
                            setRegionState((STATES_BY_COUNTRY[opt] || ['General'])[0]);
                          } else {
                            setRegionState(opt);
                          }
                          setPickerType(null);
                        }}
                        style={[
                          styles.pickerOption,
                          {
                            backgroundColor: selected ? theme.accentSoft : theme.trackBg,
                            borderColor: selected ? theme.accent : 'transparent',
                          },
                        ]}
                      >
                        <Text style={{ fontWeight: '700', color: selected ? theme.accent : theme.text }}>
                          {opt}
                        </Text>
                        {selected ? <Ionicons name="checkmark-circle" size={19} color={theme.accent} /> : null}
                      </TouchableOpacity>
                    );
                  })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Rotating Secret Trigger Key/Puzzle Modal (3s auto-close on inactivity) */}
      <Modal
        visible={puzzleVisible}
        transparent
        animationType="fade"
        onRequestClose={closeAndRotate}
      >
        <View style={[styles.modalOverlay, { backgroundColor: theme.modalBackdrop }]}>
          <View style={[styles.modalCard, { backgroundColor: theme.bg, borderColor: theme.accentBorder }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.text, marginBottom: 0 }]}>
                Verify Access Sequence
              </Text>
              <View style={[styles.timerChip, { backgroundColor: theme.accentSoft }]}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>
                  {countdownSec}s
                </Text>
              </View>
            </View>
            <Text style={{ fontSize: 12, color: theme.textMuted, marginBottom: 14 }}>
              Enter the 4-digit sequence before the countdown expires.
            </Text>

            <View style={styles.slotsRow}>
              {[0, 1, 2, 3].map((idx) => (
                <NeuRecessed key={idx} theme={theme} radius={14} padding={0} style={styles.slotBox}>
                  <Text style={[styles.slotText, { color: theme.accent }]}>
                    {puzzleCode[idx] || '•'}
                  </Text>
                </NeuRecessed>
              ))}
            </View>

            <View style={styles.keypad}>
              {KEYPAD.map((k) => (
                <TouchableOpacity
                  key={k}
                  onPress={() => handleKeypadPress(k)}
                  activeOpacity={0.75}
                  style={[styles.keyBtn, { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }]}
                >
                  <Text style={{ fontSize: 18, fontWeight: '800', color: k === 'C' ? theme.danger : theme.text }}>
                    {k}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 24 },
  brandBlock: { alignItems: 'center', marginBottom: 18 },
  iconHotspotRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  sideHotspot: { width: 60, height: 60 },
  appName: { fontSize: 24, fontWeight: '800', letterSpacing: -0.4 },
  tagline: { fontSize: 12.5, textAlign: 'center', marginTop: 4, maxWidth: 290 },
  card: { width: '100%' },
  cardTitle: { fontSize: 18, fontWeight: '800' },
  cardSub: { fontSize: 12, marginTop: 3, marginBottom: 6 },
  label: { fontSize: 11.5, fontWeight: '700', marginTop: 12, marginBottom: 5 },
  inputRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 8 },
  input: { flex: 1, paddingVertical: 9, fontSize: 13.5, fontWeight: '600' },
  locRow: { flexDirection: 'row', gap: 10 },
  phoneRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  dialBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 13,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderWidth: 1,
  },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderWidth: 1,
  },
  pickerText: { fontSize: 13, fontWeight: '700', flex: 1 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  errorText: { fontSize: 12, fontWeight: '600', flex: 1 },
  modalOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  modalCard: { width: '100%', maxWidth: 360, borderRadius: 24, padding: 20, borderWidth: 1 },
  modalHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  modalTitle: { fontSize: 17, fontWeight: '800', marginBottom: 10 },
  timerChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    marginBottom: 7,
  },
  slotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 14 },
  slotBox: { width: 54, height: 58, alignItems: 'center', justifyContent: 'center' },
  slotText: { fontSize: 24, fontWeight: '800' },
  keypad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  keyBtn: {
    width: '30.5%',
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
