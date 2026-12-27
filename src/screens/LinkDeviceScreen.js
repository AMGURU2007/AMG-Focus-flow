import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import NeuButton from '../components/NeuButton';
import NeuCard from '../components/NeuCard';
import NeuRecessed from '../components/NeuRecessed';
import PairingQrCode from '../components/PairingQrCode';
import {
  createPairingSession,
  isNativeBluetoothReady,
  parseAndValidatePairingQr,
  runBluetoothTransferSession,
} from '../services/bluetoothTransferService';

export default function LinkDeviceScreen({ visible, onClose, theme }) {
  const [mode, setMode] = useState('send'); // 'send' | 'receive'
  const [session, setSession] = useState(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [manualQr, setManualQr] = useState('');
  const [transferState, setTransferState] = useState({ running: false, pct: 0, status: '', doneMsg: '', error: '' });

  const regenerateQr = async () => {
    setTransferState({ running: false, pct: 0, status: '', doneMsg: '', error: '' });
    const next = await createPairingSession();
    setSession(next);
  };

  useEffect(() => {
    if (visible) {
      setScanned(false);
      regenerateQr();
    }
  }, [visible]);

  const startTransfer = async (role, peer) => {
    setTransferState({ running: true, pct: 5, status: 'Initializing...', doneMsg: '', error: '' });
    try {
      const res = await runBluetoothTransferSession({
        role,
        peer,
        onProgress: ({ pct, status }) => {
          setTransferState((prev) => ({ ...prev, pct, status }));
        },
      });
      setTransferState({
        running: false,
        pct: 100,
        status: 'Complete',
        doneMsg: res.message,
        error: '',
      });
    } catch (err) {
      setTransferState({
        running: false,
        pct: 0,
        status: '',
        doneMsg: '',
        error: err?.message || 'Transfer failed.',
      });
    }
  };

  const handleQrScanned = ({ data }) => {
    if (scanned) return;
    setScanned(true);
    const parsed = parseAndValidatePairingQr(data);
    if (!parsed.valid) {
      setTransferState({ running: false, pct: 0, status: '', doneMsg: '', error: parsed.reason });
      return;
    }
    startTransfer('receive', parsed.peer);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.eyebrow, { color: theme.accent }]}>OFFLINE TRANSFER</Text>
              <Text style={[styles.title, { color: theme.text }]}>Link Device</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: theme.trackBg }]}>
              <Ionicons name="close" size={20} color={theme.text} />
            </TouchableOpacity>
          </View>

          <NeuCard theme={theme} radius={18} padding={12} style={{ marginBottom: 14 }}>
            <View style={styles.noticeRow}>
              <Ionicons name="bluetooth" size={20} color={theme.accent} />
              <Text style={{ flex: 1, fontSize: 12, lineHeight: 17, color: theme.textMuted }}>
                Transfer your local data between two devices completely offline over Bluetooth (both devices must be nearby).
              </Text>
            </View>
          </NeuCard>

          <NeuRecessed theme={theme} radius={999} padding={4} style={styles.segmentWrap}>
            {[
              { key: 'send', label: 'Send Data (QR)' },
              { key: 'receive', label: 'Receive Data (Scan)' },
            ].map((tab) => {
              const active = mode === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  onPress={() => {
                    setMode(tab.key);
                    setScanned(false);
                    setTransferState({ running: false, pct: 0, status: '', doneMsg: '', error: '' });
                  }}
                  style={[styles.segmentBtn, active && { backgroundColor: theme.accent }]}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: active ? '#FFFFFF' : theme.textMuted }}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </NeuRecessed>

          {mode === 'send' ? (
            <NeuCard theme={theme} radius={24} padding={18} style={{ alignItems: 'center' }}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                Pairing QR Code
              </Text>
              <Text style={{ fontSize: 11.5, color: theme.textMuted, textAlign: 'center', marginBottom: 14 }}>
                Scan this one-time QR from your second device inside Settings → Link Device → Receive Data.
              </Text>

              {session ? (
                <PairingQrCode value={session.qrPayload} size={196} />
              ) : (
                <ActivityIndicator color={theme.accent} style={{ marginVertical: 40 }} />
              )}

              {session ? (
                <View style={[styles.tokenPill, { backgroundColor: theme.trackBg, borderColor: theme.accentBorderRecessed }]}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
                    One-Time Token:{' '}
                  </Text>
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.accent, letterSpacing: 1 }}>
                    {session.token}
                  </Text>
                </View>
              ) : null}

              <Text style={{ fontSize: 10.5, color: theme.textSoft, marginTop: 6 }}>
                {isNativeBluetoothReady()
                  ? 'Bluetooth ready for direct offline transfer'
                  : 'Pair via QR code · offline device link ready'}
              </Text>

              <View style={styles.btnRow}>
                <NeuButton size="sm" theme={theme} onPress={regenerateQr} style={{ flex: 1 }}>
                  <Ionicons name="refresh" size={15} color={theme.accent} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }}>
                    New QR
                  </Text>
                </NeuButton>
                <NeuButton
                  size="sm"
                  variant="coral"
                  theme={theme}
                  disabled={!session || transferState.running}
                  onPress={() => startTransfer('send', session)}
                  style={{ flex: 1.25 }}
                >
                  <Ionicons name="bluetooth-outline" size={15} color="#FFFFFF" />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>
                    Test Handshake
                  </Text>
                </NeuButton>
              </View>
            </NeuCard>
          ) : (
            <NeuCard theme={theme} radius={24} padding={16}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                Scan Pairing QR
              </Text>
              <Text style={{ fontSize: 11.5, color: theme.textMuted, marginBottom: 12 }}>
                Point your camera at Device 1&apos;s QR code to validate the offline handshake.
              </Text>

              {!permission ? (
                <ActivityIndicator color={theme.accent} style={{ marginVertical: 20 }} />
              ) : !permission.granted ? (
                <View style={[styles.permBox, { backgroundColor: theme.trackBg }]}>
                  <Ionicons name="camera-outline" size={28} color={theme.accent} />
                  <Text style={{ fontSize: 12.5, color: theme.text, fontWeight: '700', textAlign: 'center' }}>
                    Camera permission is needed to scan QR codes.
                  </Text>
                  <NeuButton
                    label="Allow Camera"
                    variant="coral"
                    size="sm"
                    theme={theme}
                    onPress={requestPermission}
                  />
                </View>
              ) : (
                <View style={styles.cameraWrap}>
                  <CameraView
                    style={styles.camera}
                    facing="back"
                    barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                    onBarcodeScanned={scanned ? undefined : handleQrScanned}
                  />
                  {scanned ? (
                    <TouchableOpacity
                      onPress={() => setScanned(false)}
                      style={[styles.rescanPill, { backgroundColor: theme.accent }]}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>
                        Scan Again
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              )}

              <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted, marginTop: 14, marginBottom: 5 }}>
                Or paste pairing payload (testing fallback)
              </Text>
              <NeuRecessed theme={theme} radius={12} padding={3}>
                <TextInput
                  value={manualQr}
                  onChangeText={setManualQr}
                  placeholder="AMG_LINK_V1|TOKEN|DEVICE|EXP"
                  placeholderTextColor={theme.textSoft}
                  style={{ paddingHorizontal: 10, paddingVertical: 8, fontSize: 12, color: theme.text }}
                />
              </NeuRecessed>
              <NeuButton
                size="sm"
                theme={theme}
                label="Validate & Connect"
                onPress={() => handleQrScanned({ data: manualQr })}
                style={{ marginTop: 8 }}
              />
            </NeuCard>
          )}

          {(transferState.running || transferState.doneMsg || transferState.error) ? (
            <NeuCard theme={theme} radius={18} padding={14} style={{ marginTop: 14 }}>
              {transferState.error ? (
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.danger }}>
                  {transferState.error}
                </Text>
              ) : (
                <>
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>
                    {transferState.status} ({transferState.pct}%)
                  </Text>
                  <NeuRecessed theme={theme} radius={999} padding={0} style={{ height: 8, marginTop: 8 }}>
                    <View
                      style={{
                        height: '100%',
                        width: `${Math.max(5, transferState.pct)}%`,
                        backgroundColor: theme.accent,
                        borderRadius: 999,
                      }}
                    />
                  </NeuRecessed>
                  {transferState.doneMsg ? (
                    <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 8, lineHeight: 16 }}>
                      {transferState.doneMsg}
                    </Text>
                  ) : null}
                </>
              )}
            </NeuCard>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  eyebrow: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1 },
  title: { fontSize: 23, fontWeight: '800' },
  closeBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  segmentWrap: { flexDirection: 'row', marginBottom: 14 },
  segmentBtn: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '800', marginBottom: 4 },
  tokenPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    marginTop: 12,
  },
  btnRow: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 14 },
  permBox: { borderRadius: 16, padding: 18, alignItems: 'center', gap: 10 },
  cameraWrap: { height: 220, borderRadius: 18, overflow: 'hidden', position: 'relative' },
  camera: { flex: 1 },
  rescanPill: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
});
