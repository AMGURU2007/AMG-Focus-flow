import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import NeuButton from '../components/NeuButton';
import NeuCard from '../components/NeuCard';
import NeuRecessed from '../components/NeuRecessed';
import NeuToggle from '../components/NeuToggle';
import { CLOUD_MODES, CLOUD_MODE_LABELS } from '../config/cloudConfig';
import { isFlagOn } from '../config/featureFlags';
import { useApp } from '../context/AppContext';
import {
  getSyncSummary,
  pushDeveloperCredentialsToSheet,
  saveCloudConfig,
  syncNow,
  testCloudConnection,
} from '../services/cloudSyncService';
import {
  DEV_ROLES,
  MAX_DEVELOPER_ACCOUNTS,
  addSecondaryDeveloper,
  canDeleteUsers,
  canManageSecurity,
  changeDeveloperPassword,
  deleteSecondaryDeveloper,
  getRoleDisplayLabel,
  listDeveloperAccounts,
  setCustomDevCredentials,
} from '../services/devAuthService';
import {
  deleteRegisteredUser,
  fetchRegisteredUsers,
} from '../services/userRegistryService';

const TRIGGER_POSITION_LABELS = [
  { step: 1, label: 'Icon' },
  { step: 2, label: 'App Name' },
  { step: 3, label: 'Right' },
  { step: 4, label: 'Left' },
];

const DEV_TABS = [
  { key: 'users', label: 'Users DB', active: 'server', inactive: 'server-outline' },
  { key: 'developers', label: 'Developers', active: 'people', inactive: 'people-outline' },
  { key: 'sync', label: 'Server Sync', active: 'cloud', inactive: 'cloud-outline' },
];

function formatRelativeTime(ts) {
  if (!ts || Number(ts) <= 0) return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - Number(ts)) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(Number(ts)).toLocaleDateString();
}

export default function DeveloperDashboardScreen() {
  const {
    theme,
    settings,
    devSession,
    devRevealKey,
    devPuzzleCode,
    devInitialTriggerStep,
    saveSettingValue,
    exitDeveloperMode,
  } = useApp();
  const insets = useSafeAreaInsets();

  const isOwner = canManageSecurity(devSession?.role);
  const canDelete = canDeleteUsers(devSession?.role);

  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'developers' | 'sync'

  const [users, setUsers] = useState([]);
  const [source, setSource] = useState(CLOUD_MODES.LOCAL_ONLY);
  const [devAccounts, setDevAccounts] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const [syncSummary, setSyncSummary] = useState({
    config: { mode: CLOUD_MODES.LOCAL_ONLY, endpointUrl: '', authToken: '' },
    configured: false,
    pendingUsers: 0,
    pendingDevs: 0,
    totalPending: 0,
    lastSyncTs: 0,
  });
  const [draftMode, setDraftMode] = useState(CLOUD_MODES.LOCAL_ONLY);
  const [draftEndpoint, setDraftEndpoint] = useState('');
  const [draftToken, setDraftToken] = useState('');
  const [syncingNow, setSyncingNow] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');

  const [selectedUser, setSelectedUser] = useState(null);

  const [newRevealKey, setNewRevealKey] = useState(String(devRevealKey || '995239'));
  const [newPuzzleCode, setNewPuzzleCode] = useState(String(devPuzzleCode || '5577'));
  const [selectedTriggerStep, setSelectedTriggerStep] = useState(Number(devInitialTriggerStep || 1));

  const [pwModalVisible, setPwModalVisible] = useState(false);
  const [currPw, setCurrPw] = useState('');
  const [newPw, setNewPw] = useState('');

  const [quickModalVisible, setQuickModalVisible] = useState(false);
  const [quickUsername, setQuickUsername] = useState(devSession?.username || '');
  const [quickPassword, setQuickPassword] = useState('');

  const [addDevVisible, setAddDevVisible] = useState(false);
  const [secEmail, setSecEmail] = useState('');
  const [secPw, setSecPw] = useState('');
  const [secRole, setSecRole] = useState('VIEW_ONLY');

  const loadData = useCallback(async () => {
    setRefreshing(true);
    try {
      const [regRes, devs, summary] = await Promise.all([
        fetchRegisteredUsers(),
        listDeveloperAccounts(),
        getSyncSummary(),
      ]);
      setSource(regRes.source);
      setUsers(regRes.users || []);
      setDevAccounts(devs || []);
      setSyncSummary(summary);
      setDraftMode(summary.config.mode);
      setDraftEndpoint(summary.config.endpointUrl);
      setDraftToken(summary.config.authToken);
    } catch (err) {
      Alert.alert('Load Error', err?.message || 'Could not load developer portal.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  const locationBreakdown = useMemo(() => {
    const counts = {};
    users.forEach((u) => {
      const key = `${u.country || 'Unknown'}${u.state ? ` · ${u.state}` : ''}`;
      counts[key] = (counts[key] || 0) + 1;
    });
    const total = Math.max(1, users.length);
    return Object.entries(counts)
      .map(([location, count]) => ({
        location,
        count,
        pct: Math.round((count / total) * 100),
      }))
      .sort((a, b) => b.count - a.count);
  }, [users]);

  const handleSaveSecurityControls = async () => {
    if (!isOwner) return;
    if (!/^\d{4,10}$/.test(newRevealKey.trim())) {
      Alert.alert('Invalid Reveal Key', 'Use 4–10 numeric digits.');
      return;
    }
    if (!/^\d{4}$/.test(newPuzzleCode.trim())) {
      Alert.alert('Invalid Puzzle Code', 'Must be exactly 4 digits.');
      return;
    }
    await Promise.all([
      saveSettingValue('dev_reveal_key', newRevealKey.trim()),
      saveSettingValue('dev_puzzle_code', newPuzzleCode.trim()),
      saveSettingValue('dev_initial_trigger_step', String(selectedTriggerStep)),
      saveSettingValue('dev_trigger_step', String(selectedTriggerStep)),
    ]);
    pushDeveloperCredentialsToSheet({
      email: devSession.email,
      username: devSession.username || '',
      role: devSession.role,
      puzzle_code: newPuzzleCode.trim(),
      reveal_key: newRevealKey.trim(),
    }).catch(() => {});
    Alert.alert('Security Updated', 'Reveal passkey, puzzle code & initial secret hotspot saved.');
  };

  const handleChangePassword = async () => {
    try {
      await changeDeveloperPassword(devSession.email, currPw, newPw);
      setCurrPw('');
      setNewPw('');
      setPwModalVisible(false);
      Alert.alert('Updated', 'Password hash updated securely (marked PENDING sync).');
      await loadData();
    } catch (err) {
      Alert.alert('Password Error', err?.message || 'Could not update password.');
    }
  };

  const handleSaveQuickCreds = async () => {
    try {
      const res = await setCustomDevCredentials(devSession.email, quickUsername, quickPassword, devSession.role);
      setQuickPassword('');
      setQuickModalVisible(false);
      await loadData();
      Alert.alert('Quick Login Saved', `Short username "@${res.username}" is now active.`);
    } catch (err) {
      Alert.alert('Cannot Save Quick Login', err?.message || 'Invalid credentials.');
    }
  };

  const handleAddSecondary = async () => {
    try {
      await addSecondaryDeveloper(secEmail, secPw, secRole, devSession.role);
      setSecEmail('');
      setSecPw('');
      setSecRole('VIEW_ONLY');
      setAddDevVisible(false);
      await loadData();
      Alert.alert('Added', `Developer added with ${getRoleDisplayLabel(secRole)} role.`);
    } catch (err) {
      Alert.alert('Cannot Add Developer', err?.message || 'Failed to add account.');
    }
  };

  const handleDeleteDeveloper = (acc) => {
    if (!isOwner || acc.role === 'OWNER') return;
    Alert.alert(
      'Revoke Developer Access?',
      `Permanently remove add-on developer "${acc.email}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteSecondaryDeveloper(acc.id, devSession.role);
              await loadData();
            } catch (err) {
              Alert.alert('Error', err?.message || 'Could not delete developer.');
            }
          },
        },
      ]
    );
  };

  const handleDeleteUser = (user) => {
    if (!canDelete) return;
    Alert.alert(
      'Delete this user?',
      `Permanently remove "${user.name}" from the user registry?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteRegisteredUser(user.device_id, devSession.role, user.masked_phone || '');
              setSelectedUser(null);
              await loadData();
            } catch (err) {
              Alert.alert('Delete Failed', err?.message || 'Could not remove user.');
            }
          },
        },
      ]
    );
  };

  const handleSaveCloudConfig = async () => {
    if (!isOwner) return;
    const saved = await saveCloudConfig({
      mode: draftMode,
      endpointUrl: draftEndpoint,
      authToken: draftToken,
    });
    setDraftMode(saved.mode);
    setDraftEndpoint(saved.endpointUrl);
    setSyncMessage(`Saved mode: ${CLOUD_MODE_LABELS[saved.mode] || saved.mode}`);
    await loadData();
  };

  const handleTestConnection = async () => {
    setTestingConn(true);
    setSyncMessage('');
    try {
      const res = await testCloudConnection({
        mode: draftMode,
        endpointUrl: draftEndpoint,
        authToken: draftToken,
      });
      setSyncMessage(res.ok ? `✅ ${res.message}` : `⚠️ ${res.message}`);
    } catch (err) {
      setSyncMessage(`⚠️ ${err?.message || 'Connection test failed.'}`);
    } finally {
      setTestingConn(false);
    }
  };

  const handleSyncNow = async () => {
    setSyncingNow(true);
    setSyncMessage('');
    try {
      const res = await syncNow();
      if (res.skipped && res.reason === 'LOCAL_ONLY') {
        setSyncMessage('Running in Local Device SQLite mode — all records safely stored on device.');
      } else if (res.offline) {
        setSyncMessage('Offline — pending identity/developer records remain queued locally.');
      } else if (res.ok) {
        const replyNote = res.rawReply ? `\nReply: ${res.rawReply}` : '';
        setSyncMessage(
          `Synced! Pushed ${res.pushedUsers} user(s) & ${res.pushedDevs} dev(s), pulled ${res.pulledUsers} record(s).${replyNote}`
        );
      } else {
        setSyncMessage(`Sync notice: ${res.reason}`);
      }
      await loadData();
    } catch (err) {
      setSyncMessage(`Sync failed: ${err?.message || 'Unknown error'}`);
    } finally {
      setSyncingNow(false);
    }
  };

  const canAddSecond = isOwner && devAccounts.length < MAX_DEVELOPER_ACCOUNTS;
  const activeTabTitle =
    activeTab === 'users'
      ? 'Users DB'
      : activeTab === 'developers'
        ? 'Developers'
        : 'Server Sync';

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bg }]}>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} backgroundColor={theme.bg} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={loadData} tintColor={theme.accent} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={[styles.eyebrow, { color: theme.accent }]}>DEVELOPER PORTAL</Text>
              <View style={[styles.roleBadge, { backgroundColor: theme.accentSoft, borderColor: theme.accent }]}>
                <Text style={{ fontSize: 9.5, fontWeight: '800', color: theme.accent }}>
                  {getRoleDisplayLabel(devSession?.role)}
                </Text>
              </View>
            </View>
            <Text style={[styles.title, { color: theme.text }]}>{activeTabTitle}</Text>
            <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 2 }} numberOfLines={1}>
              {devSession?.email}
            </Text>
          </View>
          <NeuButton
            size="sm"
            theme={theme}
            onPress={() => {
              if (!__DEV__ && isFlagOn(settings, 'dev_monitor')) {
                saveSettingValue('dev_monitor', '0');
              }
              exitDeveloperMode();
            }}
          >
            <Ionicons name="log-out-outline" size={16} color={theme.danger} />
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.danger }}>Exit</Text>
          </NeuButton>
        </View>

        {/* TAB 1: USERS DB */}
        {activeTab === 'users' ? (
          <>
            <NeuCard theme={theme} radius={18} padding={12} style={{ marginBottom: 14 }}>
              <View style={styles.noticeRow}>
                <Ionicons name="shield-checkmark" size={18} color={theme.success} />
                <Text style={[styles.noticeText, { color: theme.textMuted }]}>
                  Identity metadata only (Username, Mobile, Country/State, Device, Sync Status).
                  Personal tasks, reminders & sticky notes are strictly private and NEVER synced or visible.
                </Text>
              </View>
            </NeuCard>

            <View style={styles.kpiRow}>
              <NeuCard theme={theme} radius={18} padding={14} style={{ flex: 1 }}>
                <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>Total Users</Text>
                <Text style={[styles.kpiVal, { color: theme.accent }]}>{users.length}</Text>
              </NeuCard>
              <NeuCard theme={theme} radius={18} padding={14} style={{ flex: 1 }}>
                <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>Data Source</Text>
                <Text style={[styles.kpiVal, { color: theme.text, fontSize: 13.5 }]}>
                  {CLOUD_MODE_LABELS[source] || 'Local SQLite'}
                </Text>
              </NeuCard>
            </View>

            {locationBreakdown.length > 0 ? (
              <NeuCard theme={theme} radius={18} padding={14} style={{ marginBottom: 14 }}>
                <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 8 }]}>
                  Country / Location Summary
                </Text>
                {locationBreakdown.map((item) => (
                  <View key={item.location} style={styles.locBarRow}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text, flex: 1 }} numberOfLines={1}>
                      {item.location}
                    </Text>
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.accent }}>
                      {item.count} ({item.pct}%)
                    </Text>
                  </View>
                ))}
              </NeuCard>
            ) : null}

            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              User Data Table ({users.length})
            </Text>
            <NeuCard theme={theme} radius={18} padding={10} style={{ marginBottom: 16 }}>
              <View style={[styles.tableHeader, { backgroundColor: theme.trackBg }]}>
                <Text style={[styles.th, { flex: 0.95, color: theme.textMuted }]}>Username</Text>
                <Text style={[styles.th, { flex: 1.35, color: theme.textMuted }]}>Mobile</Text>
                <Text style={[styles.th, { flex: 0.95, color: theme.textMuted }]}>Region</Text>
                <Text style={[styles.th, { flex: 0.8, color: theme.textMuted }]}>Device</Text>
                <Text style={[styles.th, { flex: 0.65, color: theme.textMuted, textAlign: 'right' }]}>Sync</Text>
              </View>
              {users.length === 0 ? (
                <Text style={{ fontSize: 12.5, color: theme.textMuted, textAlign: 'center', paddingVertical: 14 }}>
                  No users registered yet.
                </Text>
              ) : (
                users.map((u) => {
                  const synced = u.sync_status === 'SYNCED';
                  return (
                    <TouchableOpacity
                      key={u.device_id}
                      onPress={() => setSelectedUser(u)}
                      style={[styles.tableRow, { borderBottomColor: theme.border }]}
                    >
                      <Text style={[styles.td, { flex: 0.95, color: theme.text, fontWeight: '700' }]} numberOfLines={1}>
                        {u.name}
                      </Text>
                      <Text selectable style={[styles.td, { flex: 1.35, color: theme.text, fontWeight: '600' }]} numberOfLines={2}>
                        {u.masked_phone || '—'}
                      </Text>
                      <Text style={[styles.td, { flex: 0.95, color: theme.textMuted }]} numberOfLines={1}>
                        {u.state ? `${u.country || ''}/${u.state}` : u.country || '—'}
                      </Text>
                      <Text style={[styles.td, { flex: 0.8, color: theme.textMuted }]} numberOfLines={1}>
                        {u.device_name || 'Device'}
                      </Text>
                      <View style={{ flex: 0.65, alignItems: 'flex-end' }}>
                        <View
                          style={[
                            styles.syncBadge,
                            {
                              backgroundColor: synced ? 'rgba(34,197,94,0.16)' : 'rgba(245,158,11,0.16)',
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 8.5,
                              fontWeight: '800',
                              color: synced ? theme.success : theme.warning,
                            }}
                          >
                            {synced ? 'SYNCED' : 'PEND'}
                          </Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </NeuCard>
          </>
        ) : null}

        {/* TAB 2: DEVELOPERS */}
        {activeTab === 'developers' ? (
          <>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Feature Flags & Diagnostics
            </Text>
            <NeuCard theme={theme} radius={20} padding={14} style={{ marginBottom: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>Dev Monitor</Text>
                  <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                    Floating Drag / Events / Health overlay (auto-hides on logout)
                  </Text>
                </View>
                <NeuToggle
                  value={isFlagOn(settings, 'dev_monitor')}
                  onValueChange={(nextVal) => saveSettingValue('dev_monitor', nextVal ? '1' : '0')}
                  theme={theme}
                />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>
                    Widget Studio V2 (ff_studio_v2)
                  </Text>
                  <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                    Canva-style grid studio (ON by default)
                  </Text>
                </View>
                <NeuToggle
                  value={isFlagOn(settings, 'ff_studio_v2')}
                  onValueChange={(nextVal) => saveSettingValue('ff_studio_v2', nextVal ? '1' : '0')}
                  theme={theme}
                />
              </View>
            </NeuCard>

            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Developers List ({devAccounts.length}/{MAX_DEVELOPER_ACCOUNTS})
            </Text>
            <NeuCard theme={theme} radius={20} padding={14} style={{ marginBottom: 14 }}>
              {devAccounts.map((acc) => {
                const synced = acc.sync_status === 'SYNCED';
                return (
                  <View key={acc.id} style={[styles.devRow, { backgroundColor: theme.trackBg }]}>
                    <Ionicons name="key-outline" size={16} color={theme.accent} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                        {acc.email}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                        <View style={[styles.roleBadge, { backgroundColor: theme.accentSoft, borderColor: theme.accent }]}>
                          <Text style={{ fontSize: 9, fontWeight: '800', color: theme.accent }}>
                            {getRoleDisplayLabel(acc.role)}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.syncBadge,
                            { backgroundColor: synced ? 'rgba(34,197,94,0.16)' : 'rgba(245,158,11,0.16)' },
                          ]}
                        >
                          <Text style={{ fontSize: 8.5, fontWeight: '800', color: synced ? theme.success : theme.warning }}>
                            {synced ? 'SYNCED' : 'PENDING'}
                          </Text>
                        </View>
                        {acc.username ? (
                          <Text style={{ fontSize: 10.5, color: theme.textMuted }}>@{acc.username}</Text>
                        ) : null}
                      </View>
                    </View>
                    {isOwner && acc.role !== 'OWNER' ? (
                      <TouchableOpacity onPress={() => handleDeleteDeveloper(acc)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Ionicons name="trash-outline" size={18} color={theme.danger} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                );
              })}

              {canAddSecond ? (
                <NeuButton
                  size="sm"
                  variant="coral"
                  theme={theme}
                  onPress={() => setAddDevVisible(true)}
                  style={{ marginTop: 6 }}
                >
                  <Ionicons name="person-add-outline" size={15} color="#FFFFFF" />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#FFFFFF' }}>
                    Add Secondary Developer
                  </Text>
                </NeuButton>
              ) : null}
            </NeuCard>

            {isOwner ? (
              <>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  Security Keys & Trigger Controls (OWNER ONLY)
                </Text>
                <NeuCard theme={theme} radius={20} padding={16} style={{ marginBottom: 14 }}>
                  <Text style={[styles.label, { color: theme.textMuted, marginTop: 0 }]}>
                    Reveal Passkey
                  </Text>
                  <NeuRecessed theme={theme} radius={12} padding={3}>
                    <TextInput
                      value={newRevealKey}
                      onChangeText={setNewRevealKey}
                      keyboardType="number-pad"
                      placeholder="995239"
                      placeholderTextColor={theme.textSoft}
                      style={[styles.input, { color: theme.text }]}
                    />
                  </NeuRecessed>

                  <Text style={[styles.label, { color: theme.textMuted }]}>
                    Secret Unlock Pattern (4 digits)
                  </Text>
                  <NeuRecessed theme={theme} radius={12} padding={3}>
                    <TextInput
                      value={newPuzzleCode}
                      onChangeText={setNewPuzzleCode}
                      keyboardType="number-pad"
                      maxLength={4}
                      placeholder="5577"
                      placeholderTextColor={theme.textSoft}
                      style={[styles.input, { color: theme.text }]}
                    />
                  </NeuRecessed>

                  <Text style={[styles.label, { color: theme.textMuted }]}>
                    Initial Secret Trigger Hotspot
                  </Text>
                  <View style={styles.chipRow}>
                    {TRIGGER_POSITION_LABELS.map((item) => {
                      const sel = selectedTriggerStep === item.step;
                      return (
                        <TouchableOpacity
                          key={item.step}
                          onPress={() => setSelectedTriggerStep(item.step)}
                          style={[styles.chipBtn, { backgroundColor: sel ? theme.accent : theme.trackBg }]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '700', color: sel ? '#FFFFFF' : theme.textMuted }}>
                            {item.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <NeuButton
                    variant="coral"
                    size="sm"
                    theme={theme}
                    label="Save Security Controls"
                    onPress={handleSaveSecurityControls}
                    style={{ marginTop: 14 }}
                  />

                  <View style={[styles.btnRow, { marginTop: 10 }]}>
                    <NeuButton size="sm" theme={theme} onPress={() => setQuickModalVisible(true)} style={{ flex: 1 }} label="Set Short Username" />
                    <NeuButton size="sm" theme={theme} onPress={() => setPwModalVisible(true)} style={{ flex: 1 }} label="Change Password" />
                  </View>
                </NeuCard>
              </>
            ) : (
              <NeuCard theme={theme} radius={18} padding={14}>
                <Text style={{ fontSize: 12, color: theme.textMuted }}>
                  Security key editing and developer management are restricted to the Primary OWNER account.
                </Text>
              </NeuCard>
            )}
          </>
        ) : null}

        {/* TAB 3: SERVER SYNC */}
        {activeTab === 'sync' ? (
          <>
            <View style={styles.kpiRow}>
              <NeuCard theme={theme} radius={18} padding={14} style={{ flex: 1.2 }}>
                <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>Active Mode</Text>
                <Text style={[styles.kpiVal, { color: theme.text, fontSize: 14.5 }]}>
                  {CLOUD_MODE_LABELS[syncSummary.config.mode] || 'Local Device SQLite'}
                </Text>
                <Text style={{ fontSize: 10.5, color: theme.textSoft, marginTop: 3 }}>
                  Last sync: {formatRelativeTime(syncSummary.lastSyncTs)}
                </Text>
              </NeuCard>
              <NeuCard theme={theme} radius={18} padding={14} style={{ flex: 0.8 }}>
                <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>Pending</Text>
                <Text style={[styles.kpiVal, { color: syncSummary.totalPending > 0 ? theme.warning : theme.success }]}>
                  {syncSummary.totalPending}
                </Text>
                <Text style={{ fontSize: 10, color: theme.textSoft, marginTop: 2 }}>
                  {syncSummary.pendingUsers}U · {syncSummary.pendingDevs}D
                </Text>
              </NeuCard>
            </View>

            <NeuCard theme={theme} radius={20} padding={14} style={{ marginBottom: 14 }}>
              <View style={styles.noticeRow}>
                <Ionicons name="lock-closed-outline" size={18} color={theme.accent} />
                <Text style={[styles.noticeText, { color: theme.textMuted }]}>
                  Offline-First Privacy Guarantee: Sync pushes ONLY user identity metadata and developer accounts. Personal tasks, reminders, work logs & sticky notes remain 100% on-device.
                </Text>
              </View>
            </NeuCard>

            <NeuCard theme={theme} radius={20} padding={16} style={{ marginBottom: 14 }}>
              <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 6 }]}>
                Sync Status & Manual Trigger
              </Text>
              <Text selectable style={{ fontSize: 10.5, color: theme.textMuted, marginBottom: 10 }}>
                Endpoint: {syncSummary.config.endpointUrl || 'Not configured (Local Only)'}
              </Text>
              <View style={styles.btnRow}>
                <NeuButton
                  theme={theme}
                  size="sm"
                  disabled={testingConn || syncingNow}
                  onPress={handleTestConnection}
                  style={{ flex: 1 }}
                >
                  <Ionicons name="pulse-outline" size={16} color={theme.accent} />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
                    {testingConn ? 'Testing...' : 'Test Connection'}
                  </Text>
                </NeuButton>
                <NeuButton
                  variant="coral"
                  size="sm"
                  theme={theme}
                  disabled={syncingNow || testingConn}
                  onPress={handleSyncNow}
                  style={{ flex: 1 }}
                >
                  <Ionicons name="sync-outline" size={16} color="#FFFFFF" />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>
                    {syncingNow ? 'Syncing...' : 'Sync Now'}
                  </Text>
                </NeuButton>
              </View>
              {syncMessage ? (
                <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted, marginTop: 10 }}>
                  {syncMessage}
                </Text>
              ) : null}
            </NeuCard>

            {isOwner ? (
              <NeuCard theme={theme} radius={20} padding={16} style={{ marginBottom: 14 }}>
                <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 8 }]}>
                  Cloud SQLite / Custom Server Config (OWNER)
                </Text>

                <Text style={[styles.label, { color: theme.textMuted, marginTop: 0 }]}>
                  Database Mode
                </Text>
                <View style={styles.chipRow}>
                  {[
                    { key: CLOUD_MODES.LOCAL_ONLY, label: 'Local Only' },
                    { key: CLOUD_MODES.GOOGLE_APPS_SCRIPT, label: 'Apps Script' },
                    { key: CLOUD_MODES.TURSO_CLOUD_SQLITE, label: 'Turso SQLite' },
                    { key: CLOUD_MODES.CUSTOM_SERVER, label: 'Custom Server' },
                  ].map((opt) => {
                    const sel = draftMode === opt.key;
                    return (
                      <TouchableOpacity
                        key={opt.key}
                        onPress={() => setDraftMode(opt.key)}
                        style={[styles.chipBtn, { backgroundColor: sel ? theme.accent : theme.trackBg }]}
                      >
                        <Text style={{ fontSize: 10.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.textMuted }}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.label, { color: theme.textMuted }]}>
                  Endpoint URL (HTTPS or libsql://)
                </Text>
                <NeuRecessed theme={theme} radius={12} padding={3}>
                  <TextInput
                    value={draftEndpoint}
                    onChangeText={setDraftEndpoint}
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder={
                      draftMode === CLOUD_MODES.TURSO_CLOUD_SQLITE
                        ? 'https://your-db.turso.io'
                        : 'https://api.yourserver.com'
                    }
                    placeholderTextColor={theme.textSoft}
                    style={[styles.input, { color: theme.text }]}
                  />
                </NeuRecessed>

                <Text style={[styles.label, { color: theme.textMuted }]}>
                  Auth Token (stored in SecureStore)
                </Text>
                <NeuRecessed theme={theme} radius={12} padding={3}>
                  <TextInput
                    value={draftToken}
                    onChangeText={setDraftToken}
                    autoCapitalize="none"
                    autoCorrect={false}
                    secureTextEntry
                    placeholder="Optional bearer token"
                    placeholderTextColor={theme.textSoft}
                    style={[styles.input, { color: theme.text }]}
                  />
                </NeuRecessed>

                <NeuButton
                  size="sm"
                  theme={theme}
                  label="Save Server Config"
                  onPress={handleSaveCloudConfig}
                  style={{ marginTop: 14 }}
                />
              </NeuCard>
            ) : (
              <NeuCard theme={theme} radius={18} padding={14}>
                <Text style={{ fontSize: 12, color: theme.textMuted }}>
                  Only the Primary OWNER can modify Turso or Custom Server endpoint credentials.
                </Text>
              </NeuCard>
            )}
          </>
        ) : null}
      </ScrollView>

      {/* Clean 3-Tab Bottom Menu Bar */}
      <View
        style={[
          styles.bottomBar,
          {
            backgroundColor: theme.surfaceElevated,
            borderTopColor: theme.accentBorder,
            borderLeftColor: theme.accentBorder,
            borderRightColor: theme.accentBorder,
            paddingBottom: Math.max(10, insets.bottom),
            elevation: Platform.OS === 'android' ? 12 : 0,
          },
        ]}
      >
        {DEV_TABS.map((t) => {
          const active = activeTab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              activeOpacity={0.8}
              onPress={() => setActiveTab(t.key)}
              style={styles.tabItem}
            >
              <Ionicons
                name={active ? t.active : t.inactive}
                size={22}
                color={active ? theme.accent : theme.textMuted}
              />
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: active ? '800' : '600',
                  color: active ? theme.accent : theme.textMuted,
                  marginTop: 3,
                }}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* User Detail Modal (identity/device metadata ONLY) */}
      <Modal
        visible={Boolean(selectedUser)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedUser(null)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: theme.modalBackdrop }]}>
          <View style={[styles.modalCard, { backgroundColor: theme.bg, borderColor: theme.accentBorder }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>User Details</Text>
            {selectedUser ? (
              <View style={{ gap: 6, marginBottom: 14 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>
                  {selectedUser.name} {selectedUser.account_type === 'ADD_ON' ? '(Add-On)' : '(Primary)'}
                </Text>
                <Text selectable style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>Mobile: {selectedUser.masked_phone || '—'}</Text>
                <Text style={{ fontSize: 12.5, color: theme.textMuted }}>Location: {selectedUser.state || '—'}, {selectedUser.country || '—'}</Text>
                <Text style={{ fontSize: 12.5, color: theme.textMuted }}>Device: {selectedUser.device_name || '—'} ({selectedUser.os_info || 'OS'})</Text>
                <Text style={{ fontSize: 12.5, color: theme.textMuted }}>Sync Status: {selectedUser.sync_status || 'PENDING'}</Text>
                <Text style={{ fontSize: 12.5, color: theme.textMuted }}>Last Active: {formatRelativeTime(selectedUser.last_active_ts)}</Text>
                <Text style={{ fontSize: 10.5, color: theme.textSoft, marginTop: 4 }}>
                  Private tasks, logs, reminders & sticky notes are strictly excluded.
                </Text>
              </View>
            ) : null}
            <View style={styles.btnRow}>
              <NeuButton label="Close" theme={theme} onPress={() => setSelectedUser(null)} style={{ flex: 1 }} />
              {canDelete && selectedUser ? (
                <NeuButton
                  theme={theme}
                  onPress={() => handleDeleteUser(selectedUser)}
                  style={{ flex: 1, backgroundColor: theme.danger }}
                  textStyle={{ color: '#FFFFFF' }}
                  label="Delete User"
                />
              ) : null}
            </View>
          </View>
        </View>
      </Modal>

      {/* Change Password Modal */}
      <Modal visible={pwModalVisible} transparent animationType="fade" onRequestClose={() => setPwModalVisible(false)}>
        <View style={[styles.modalOverlay, { backgroundColor: theme.modalBackdrop }]}>
          <View style={[styles.modalCard, { backgroundColor: theme.bg, borderColor: theme.accentBorder }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Change Developer Password</Text>
            <Text style={[styles.label, { color: theme.textMuted }]}>Current Password</Text>
            <NeuRecessed theme={theme} radius={12} padding={3}>
              <TextInput value={currPw} onChangeText={setCurrPw} secureTextEntry style={[styles.input, { color: theme.text }]} />
            </NeuRecessed>
            <Text style={[styles.label, { color: theme.textMuted }]}>New Password (min 6 chars)</Text>
            <NeuRecessed theme={theme} radius={12} padding={3}>
              <TextInput value={newPw} onChangeText={setNewPw} secureTextEntry style={[styles.input, { color: theme.text }]} />
            </NeuRecessed>
            <View style={[styles.btnRow, { marginTop: 16 }]}>
              <NeuButton label="Cancel" theme={theme} onPress={() => setPwModalVisible(false)} style={{ flex: 1 }} />
              <NeuButton label="Update" variant="coral" theme={theme} onPress={handleChangePassword} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Quick Login Credentials Modal */}
      <Modal visible={quickModalVisible} transparent animationType="fade" onRequestClose={() => setQuickModalVisible(false)}>
        <View style={[styles.modalOverlay, { backgroundColor: theme.modalBackdrop }]}>
          <View style={[styles.modalCard, { backgroundColor: theme.bg, borderColor: theme.accentBorder }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Quick Login Credentials</Text>
            <Text style={[styles.label, { color: theme.textMuted }]}>Short Username</Text>
            <NeuRecessed theme={theme} radius={12} padding={3}>
              <TextInput value={quickUsername} onChangeText={setQuickUsername} autoCapitalize="none" autoCorrect={false} placeholder="e.g., amgdev" placeholderTextColor={theme.textSoft} style={[styles.input, { color: theme.text }]} />
            </NeuRecessed>
            <Text style={[styles.label, { color: theme.textMuted }]}>New Password (min 6 chars)</Text>
            <NeuRecessed theme={theme} radius={12} padding={3}>
              <TextInput value={quickPassword} onChangeText={setQuickPassword} secureTextEntry style={[styles.input, { color: theme.text }]} />
            </NeuRecessed>
            <View style={[styles.btnRow, { marginTop: 16 }]}>
              <NeuButton label="Cancel" theme={theme} onPress={() => setQuickModalVisible(false)} style={{ flex: 1 }} />
              <NeuButton label="Save" variant="coral" theme={theme} onPress={handleSaveQuickCreds} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Add Secondary Developer Modal */}
      <Modal visible={addDevVisible} transparent animationType="fade" onRequestClose={() => setAddDevVisible(false)}>
        <View style={[styles.modalOverlay, { backgroundColor: theme.modalBackdrop }]}>
          <View style={[styles.modalCard, { backgroundColor: theme.bg, borderColor: theme.accentBorder }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Add Secondary Developer</Text>
            <Text style={[styles.label, { color: theme.textMuted }]}>Developer Email</Text>
            <NeuRecessed theme={theme} radius={12} padding={3}>
              <TextInput value={secEmail} onChangeText={setSecEmail} autoCapitalize="none" keyboardType="email-address" placeholder="dev2@example.com" placeholderTextColor={theme.textSoft} style={[styles.input, { color: theme.text }]} />
            </NeuRecessed>
            <Text style={[styles.label, { color: theme.textMuted }]}>Password (min 6 chars)</Text>
            <NeuRecessed theme={theme} radius={12} padding={3}>
              <TextInput value={secPw} onChangeText={setSecPw} secureTextEntry style={[styles.input, { color: theme.text }]} />
            </NeuRecessed>
            <Text style={[styles.label, { color: theme.textMuted }]}>Access Level (RBAC)</Text>
            <View style={styles.chipRow}>
              {DEV_ROLES.map((r) => (
                <TouchableOpacity key={r} onPress={() => setSecRole(r)} style={[styles.chipBtn, { backgroundColor: secRole === r ? theme.accent : theme.trackBg }]}>
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: secRole === r ? '#FFFFFF' : theme.textMuted }}>
                    {getRoleDisplayLabel(r)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={[styles.btnRow, { marginTop: 16 }]}>
              <NeuButton label="Cancel" theme={theme} onPress={() => setAddDevVisible(false)} style={{ flex: 1 }} />
              <NeuButton label="Add ID" variant="coral" theme={theme} onPress={handleAddSecondary} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 28 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, gap: 10 },
  eyebrow: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1 },
  roleBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, borderWidth: 1 },
  syncBadge: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 6 },
  title: { fontSize: 22, fontWeight: '800', marginTop: 2 },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  noticeText: { flex: 1, fontSize: 11, lineHeight: 15.5 },
  kpiRow: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  kpiLabel: { fontSize: 11, fontWeight: '700' },
  kpiVal: { fontSize: 20, fontWeight: '800', marginTop: 4 },
  locBarRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  sectionTitle: { fontSize: 14, fontWeight: '800', marginBottom: 8 },
  tableHeader: { flexDirection: 'row', paddingHorizontal: 8, paddingVertical: 7, borderRadius: 10, marginBottom: 4 },
  th: { fontSize: 10, fontWeight: '800' },
  tableRow: { flexDirection: 'row', paddingHorizontal: 8, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, alignItems: 'center' },
  td: { fontSize: 10.5, paddingRight: 3 },
  devRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, borderRadius: 12, marginBottom: 8 },
  chipRow: { flexDirection: 'row', gap: 6, marginTop: 4 },
  chipBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 10,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 3 },
  modalOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22 },
  modalCard: { width: '100%', maxWidth: 360, borderRadius: 22, padding: 20, borderWidth: 1 },
  modalTitle: { fontSize: 17, fontWeight: '800', marginBottom: 6 },
  label: { fontSize: 11.5, fontWeight: '700', marginTop: 10, marginBottom: 4 },
  input: { paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, fontWeight: '600' },
});
