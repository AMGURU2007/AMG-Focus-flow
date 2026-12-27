import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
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
  syncDeveloperCredentialsFromSheet,
  verifyDeveloperCredentials,
} from '../services/devAuthService';
import { sendEmailOtp, verifyEmailOtp } from '../services/otpService';

export default function DeveloperLoginScreen() {
  const { theme, devRevealKey, saveSettingValue, closeDeveloperLogin, enterDeveloperMode } = useApp();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [syncingKeys, setSyncingKeys] = useState(false);

  // Pull latest hashed developer credentials strictly when Developer Login opens (0 idle traffic!)
  useEffect(() => {
    let active = true;
    setSyncingKeys(true);
    syncDeveloperCredentialsFromSheet()
      .then((res) => {
        if (!active || !res?.ok) return;
        if (res.puzzleCode) saveSettingValue('dev_puzzle_code', res.puzzleCode);
        if (res.revealKey) saveSettingValue('dev_reveal_key', res.revealKey);
      })
      .finally(() => {
        if (active) setSyncingKeys(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const [revealModalVisible, setRevealModalVisible] = useState(false);
  const [revealInput, setRevealInput] = useState('');
  const [revealError, setRevealError] = useState('');

  const [step, setStep] = useState('creds'); // 'creds' | 'otp'
  const [pendingAccount, setPendingAccount] = useState(null);
  const [otpInput, setOtpInput] = useState('');
  const [previewOtp, setPreviewOtp] = useState('');
  const [showHelper, setShowHelper] = useState(false);
  const [otpMessage, setOtpMessage] = useState('');

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleRevealPress = () => {
    if (revealed) {
      setRevealed(false);
      return;
    }
    setRevealInput('');
    setRevealError('');
    setRevealModalVisible(true);
  };

  const handleConfirmReveal = () => {
    if (revealInput.trim() === String(devRevealKey || '995239')) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setRevealed(true);
      setRevealModalVisible(false);
      setRevealInput('');
      setRevealError('');
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setRevealError('Invalid reveal passkey. Try again.');
      setRevealInput('');
    }
  };

  const handleVerifyCreds = async () => {
    setBusy(true);
    setError('');
    try {
      const check = await verifyDeveloperCredentials(identifier, password);
      if (!check.valid) {
        setError(check.reason || 'Incorrect credentials.');
        return;
      }

      // Mandatory 6-digit Email OTP on every developer login
      setPendingAccount(check.account);
      const otpRes = await sendEmailOtp(check.account.email, 'Developer Console Login OTP');
      setPreviewOtp(otpRes.previewCode || '');
      setOtpMessage(otpRes.message || '');
      setShowHelper(false);
      setOtpInput('');
      setStep('otp');
    } catch (err) {
      setError(err?.message || 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    if (!pendingAccount) return;
    try {
      setError('');
      const otpRes = await sendEmailOtp(pendingAccount.email, 'Developer Console Login OTP');
      setPreviewOtp(otpRes.previewCode || '');
      setOtpMessage(otpRes.message || '');
    } catch (err) {
      setError(err?.message || 'Could not resend OTP.');
    }
  };

  const handleVerifyOtp = () => {
    if (!pendingAccount) return;
    const res = verifyEmailOtp(pendingAccount.email, otpInput);
    if (!res.valid) {
      setError(res.reason || 'Incorrect OTP.');
      return;
    }
    closeDeveloperLogin();
    enterDeveloperMode(pendingAccount);
  };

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
          <View style={styles.topRow}>
            <NeuButton size="sm" theme={theme} onPress={closeDeveloperLogin}>
              <Ionicons name="arrow-back" size={16} color={theme.text} />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.text }}>Back</Text>
            </NeuButton>
          </View>

          <View style={styles.brandBlock}>
            <AppLogoIcon size={92} theme={theme} />
            <Text style={[styles.eyebrow, { color: theme.accent }]}>PROTECTED CONSOLE</Text>
            <Text style={[styles.title, { color: theme.text }]}>
              {step === 'creds' ? 'Developer Login' : 'Verify Developer Email OTP'}
            </Text>
            {syncingKeys ? (
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textMuted, marginTop: 4 }}>
                Syncing latest developer keys...
              </Text>
            ) : null}
          </View>

          <NeuCard theme={theme} radius={26} padding={20} elevated>
            {step === 'creds' ? (
              <>
                <View style={styles.revealHeader}>
                  <Text style={[styles.subText, { color: theme.textMuted }]}>
                    Sign in with Email ID or custom short Dev Username.
                  </Text>
                  <TouchableOpacity
                    onPress={handleRevealPress}
                    style={[
                      styles.revealBtn,
                      {
                        backgroundColor: revealed ? theme.accentSoft : theme.trackBg,
                        borderColor: revealed ? theme.accent : theme.accentBorder,
                      },
                    ]}
                  >
                    <Ionicons
                      name={revealed ? 'eye-off-outline' : 'eye-outline'}
                      size={15}
                      color={theme.accent}
                    />
                    <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>
                      {revealed ? 'Hide' : 'Reveal'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={[styles.label, { color: theme.textMuted }]}>
                  Email or Dev Username
                </Text>
                <NeuRecessed theme={theme} radius={14} padding={3}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ flexGrow: 1 }}
                  >
                    <TextInput
                      value={identifier}
                      onChangeText={(t) => {
                        setIdentifier(t);
                        if (error) setError('');
                      }}
                      secureTextEntry={!revealed}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType={revealed ? 'email-address' : 'default'}
                      placeholder="Email ID or short username"
                      placeholderTextColor={theme.textSoft}
                      style={[styles.inputWide, { color: theme.text }]}
                    />
                  </ScrollView>
                </NeuRecessed>

                <Text style={[styles.label, { color: theme.textMuted }]}>Password</Text>
                <NeuRecessed theme={theme} radius={14} padding={3}>
                  <TextInput
                    value={password}
                    onChangeText={(t) => {
                      setPassword(t);
                      if (error) setError('');
                    }}
                    secureTextEntry={!revealed}
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder="Enter password"
                    placeholderTextColor={theme.textSoft}
                    style={[styles.input, { color: theme.text }]}
                  />
                </NeuRecessed>

                {!revealed ? (
                  <Text style={{ fontSize: 10.5, color: theme.textSoft, marginTop: 8 }}>
                    Fields are masked by default. Tap &quot;Reveal&quot; and enter passkey to unmask.
                  </Text>
                ) : null}

                {error ? (
                  <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
                ) : null}

                <NeuButton
                  label={busy ? 'Verifying...' : 'Verify & Send Email OTP'}
                  variant="coral"
                  size="lg"
                  theme={theme}
                  disabled={busy}
                  onPress={handleVerifyCreds}
                  style={{ marginTop: 18 }}
                />
              </>
            ) : (
              <>
                <Text style={[styles.subText, { color: theme.textMuted }]}>
                  {otpMessage || `Enter the 6-digit OTP for ${pendingAccount?.email}.`}
                </Text>

                {previewOtp ? (
                  <TouchableOpacity
                    onPress={() => setShowHelper((v) => !v)}
                    style={[
                      styles.devBanner,
                      { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                    ]}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.accent }}>
                      {showHelper
                        ? `Test Email OTP: ${previewOtp} (tap to hide)`
                        : 'Notifications muted? Tap here to view test Email OTP'}
                    </Text>
                  </TouchableOpacity>
                ) : null}

                <NeuRecessed theme={theme} radius={14} padding={4} style={{ marginTop: 12 }}>
                  <TextInput
                    value={otpInput}
                    onChangeText={(t) => {
                      setOtpInput(t);
                      if (error) setError('');
                    }}
                    keyboardType="number-pad"
                    maxLength={6}
                    placeholder="••••••"
                    placeholderTextColor={theme.textSoft}
                    style={[
                      styles.input,
                      {
                        color: theme.text,
                        textAlign: 'center',
                        fontSize: 22,
                        letterSpacing: 6,
                      },
                    ]}
                  />
                </NeuRecessed>

                <TouchableOpacity onPress={handleResendOtp} style={{ alignSelf: 'center', marginTop: 10 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.accent }}>
                    Resend Email OTP
                  </Text>
                </TouchableOpacity>

                {error ? (
                  <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
                ) : null}
                <View style={styles.btnRow}>
                  <NeuButton
                    label="Back"
                    theme={theme}
                    onPress={() => {
                      setStep('creds');
                      setError('');
                    }}
                    style={{ flex: 0.45 }}
                  />
                  <NeuButton
                    label="Open Dashboard"
                    variant="coral"
                    theme={theme}
                    onPress={handleVerifyOtp}
                    style={{ flex: 1 }}
                  />
                </View>
              </>
            )}
          </NeuCard>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Reveal Passkey Modal */}
      <Modal
        visible={revealModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRevealModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: theme.modalBackdrop }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.bg, borderColor: theme.accentBorder },
            ]}
          >
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              Reveal Passkey Required
            </Text>
            <Text style={{ fontSize: 12, color: theme.textMuted, marginBottom: 10 }}>
              Enter your Reveal Passkey to unmask typed credentials.
            </Text>
            <NeuRecessed theme={theme} radius={12} padding={4}>
              <TextInput
                value={revealInput}
                onChangeText={(t) => {
                  setRevealInput(t);
                  if (revealError) setRevealError('');
                }}
                keyboardType="number-pad"
                secureTextEntry
                autoFocus
                placeholder="Enter passkey"
                placeholderTextColor={theme.textSoft}
                onSubmitEditing={handleConfirmReveal}
                style={[
                  styles.input,
                  { color: theme.text, textAlign: 'center', fontSize: 20, letterSpacing: 4 },
                ]}
              />
            </NeuRecessed>
            {revealError ? (
              <Text style={[styles.errorText, { color: theme.danger }]}>{revealError}</Text>
            ) : null}
            <View style={styles.btnRow}>
              <NeuButton
                label="Cancel"
                theme={theme}
                onPress={() => setRevealModalVisible(false)}
                style={{ flex: 1 }}
              />
              <NeuButton
                label="Unlock View"
                variant="coral"
                theme={theme}
                onPress={handleConfirmReveal}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 18 },
  topRow: { alignItems: 'flex-start', marginBottom: 12 },
  brandBlock: { alignItems: 'center', marginBottom: 18 },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1.1, marginTop: 12 },
  title: { fontSize: 23, fontWeight: '800', marginTop: 2, textAlign: 'center' },
  revealHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  subText: { fontSize: 12, lineHeight: 17, flex: 1 },
  revealBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  label: { fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 5 },
  inputWide: { minWidth: 280, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14.5, fontWeight: '600' },
  input: { paddingHorizontal: 12, paddingVertical: 11, fontSize: 14.5, fontWeight: '600' },
  devBanner: { borderRadius: 12, padding: 10, borderWidth: 1, marginTop: 10, alignItems: 'center' },
  errorText: { fontSize: 12, fontWeight: '700', marginTop: 10 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  modalOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22 },
  modalCard: { width: '100%', maxWidth: 340, borderRadius: 24, padding: 20, borderWidth: 1 },
  modalTitle: { fontSize: 17, fontWeight: '800', marginBottom: 6 },
});
