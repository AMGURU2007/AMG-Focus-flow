import React, { useRef, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path, Polygon } from 'react-native-svg';

import NeuButton from '../components/NeuButton';
import NeuCard from '../components/NeuCard';
import SmartStarterStrip, {
  SMART_INPUT_CHIPS,
  buildSmartFallbackTitle,
} from '../components/SmartStarterStrip';
import { useApp } from '../context/AppContext';
import {
  STICKY_FONT_SIZES,
  STICKY_FONT_STYLES,
  STICKY_PAPER_COLORS,
  STICKY_PAPER_STYLES,
  getPaperColorMeta,
  getPaperFontScale,
} from '../widget/stickyPaperPresets';
import {
  STICKY_SIZE_PRESETS,
  pinAndroidWidget,
  refreshAllPinnedWidgetsFromDb,
} from '../widget/widgetBridge';

function PaperNotePreviewDecoration({ paperStyle, colorMeta }) {
  if (paperStyle === 'pushpin') {
    return (
      <View style={{ alignItems: 'center', marginBottom: -4 }}>
        <Svg width={22} height={22} viewBox="0 0 24 24">
          <Path d="M11 11 L13 11 L12.3 19.5 L11.7 19.5 Z" fill="#64748B" />
          <Circle cx="12" cy="8.5" r="5.5" fill="#EF4444" />
          <Circle cx="10.2" cy="6.8" r="1.8" fill="rgba(255,255,255,0.55)" />
        </Svg>
      </View>
    );
  }
  if (paperStyle === 'torn') {
    return (
      <Svg width="100%" height={8} viewBox="0 0 180 8" preserveAspectRatio="none">
        <Polygon
          points="0,8 0,3 12,0 24,5 38,1 52,6 68,1 82,5 96,0 112,6 128,1 144,5 160,1 180,5 180,8"
          fill={colorMeta.edge}
        />
      </Svg>
    );
  }
  return null;
}

export default function StickyNotesScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const {
    theme,
    stickyNotes,
    addStickyNoteItem,
    editStickyNoteItem,
    removeStickyNoteItem,
    saveSettingValue,
    registerTourTarget,
  } = useApp();

  const [editingId, setEditingId] = useState(null);
  const [content, setContent] = useState('');
  const [color, setColor] = useState(STICKY_PAPER_COLORS[0].hex);
  const [paperStyle, setPaperStyle] = useState('curled');
  const [sizePreset, setSizePreset] = useState('small_2x2');
  const [fontSize, setFontSize] = useState('medium');
  const [fontStyle, setFontStyle] = useState('handwritten');
  const [toastMsg, setToastMsg] = useState('');
  const inputRef = useRef(null);

  const colorMeta = getPaperColorMeta(color);
  const scale = getPaperFontScale(fontSize);

  const resetForm = () => {
    setEditingId(null);
    setContent('');
    setColor(STICKY_PAPER_COLORS[0].hex);
    setPaperStyle('curled');
    setSizePreset('small_2x2');
    setFontSize('medium');
    setFontStyle('handwritten');
  };

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2200);
  };

  const handleSave = async () => {
    const clean = content.trim() || buildSmartFallbackTitle('sticky');
    const presetObj = STICKY_SIZE_PRESETS.find((s) => s.id === sizePreset) || STICKY_SIZE_PRESETS[0];
    const payload = {
      content: clean,
      color,
      paper_style: paperStyle,
      size_preset: presetObj.id,
      width: presetObj.width,
      height: presetObj.height,
      font_size: fontSize,
      font_style: fontStyle,
    };
    if (editingId != null) {
      await editStickyNoteItem(editingId, payload);
    } else {
      await addStickyNoteItem(payload);
    }
    await refreshAllPinnedWidgetsFromDb();
    showToast('Sticky note saved & widget updated!');
    resetForm();
  };

  const handleStartEdit = (note) => {
    setEditingId(note.id);
    setContent(note.content || '');
    setColor(note.color || STICKY_PAPER_COLORS[0].hex);
    setPaperStyle(note.paper_style || 'curled');
    setSizePreset(note.size_preset || 'small_2x2');
    setFontSize(note.font_size || 'medium');
    setFontStyle(note.font_style || 'handwritten');
    inputRef.current?.focus?.();
  };

  const handlePinNoteToHome = async (note) => {
    if (note?.id) {
      await saveSettingValue('pending_pin_sticky_note_id', String(note.id));
    }
    await refreshAllPinnedWidgetsFromDb();
    const res = await pinAndroidWidget('StickyNoteWidget');
    if (!res.pinned) {
      Alert.alert(
        'Ready to Pin',
        "1. Long-press your phone's home screen\n2. Tap Widgets → AMG Focus Flow → 2×2 Sticky Note\n(Resize freely to 2×2, 3×2, or 4×2!)"
      );
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bg }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(24, insets.bottom + 24) }]}
      >
        {/* Header */}
        <View
          ref={(el) => registerTourTarget('sticky_board_header', el)}
          collapsable={false}
          style={styles.header}
        >
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={[styles.backBtn, { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }]}
          >
            <Ionicons name="chevron-back" size={20} color={theme.text} />
          </TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={[styles.title, { color: theme.text }]}>Paper Sticky Notes</Text>
            <Text style={{ fontSize: 11, color: theme.textMuted }}>
              Pin multiple independent notes onto your home screen
            </Text>
          </View>
        </View>

        {/* Prominent Always-Visible + Add Sticky Note & Pin Sticky Note Action Bar */}
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
          <NeuButton
            variant="coral"
            size="sm"
            theme={theme}
            onPress={() => {
              resetForm();
              setTimeout(() => inputRef.current?.focus?.(), 60);
            }}
            style={{ flex: 1.15 }}
          >
            <Ionicons name="add-circle-outline" size={16} color="#FFFFFF" />
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>
              + Add Sticky Note
            </Text>
          </NeuButton>

          <NeuButton
            size="sm"
            theme={theme}
            onPress={() => handlePinNoteToHome(stickyNotes[0] || null)}
            style={{ flex: 1 }}
          >
            <Ionicons name="pin" size={15} color={theme.accent} />
            <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
              Pin Sticky Note
            </Text>
          </NeuButton>
        </View>

        {toastMsg ? (
          <View
            style={{
              backgroundColor: 'rgba(16, 185, 129, 0.16)',
              borderColor: '#10B981',
              borderWidth: 1,
              borderRadius: 12,
              paddingVertical: 8,
              paddingHorizontal: 12,
              marginBottom: 10,
              alignItems: 'center',
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#10B981' }}>{toastMsg}</Text>
          </View>
        ) : null}

        {/* Designer / Editor Card */}
        <NeuCard theme={theme} radius={22} padding={14} style={{ marginBottom: 14 }}>
          <View
            style={[
              styles.paperCanvas,
              {
                backgroundColor: color,
                borderRadius: paperStyle === 'torn' ? 6 : 16,
              },
            ]}
          >
            <PaperNotePreviewDecoration paperStyle={paperStyle} colorMeta={colorMeta} />
            {paperStyle === 'paperclip' ? (
              <View style={{ position: 'absolute', top: 6, right: 10 }}>
                <Svg width={20} height={20} viewBox="0 0 24 24">
                  <Path
                    d="M15.5 6.5 L8.8 13.2 C7.6 14.4 7.6 16.4 8.8 17.6 C10 18.8 12 18.8 13.2 17.6 L19.2 11.6 C21 9.8 21 6.8 19.2 5 C17.4 3.2 14.4 3.2 12.6 5 L6 11.6"
                    stroke="#64748B"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    fill="none"
                  />
                </Svg>
              </View>
            ) : null}

            <TextInput
              ref={inputRef}
              multiline
              value={content}
              onChangeText={setContent}
              placeholder="Write a reminder or one item per line for a checklist..."
              placeholderTextColor="rgba(30,41,59,0.45)"
              style={{
                minHeight: 84,
                textAlignVertical: 'top',
                color: colorMeta.ink,
                fontSize: Math.round(13.5 * scale),
                fontWeight: fontStyle === 'handwritten' ? '700' : '500',
                fontFamily: fontStyle === 'handwritten' ? 'serif' : undefined,
              }}
            />

            {paperStyle === 'lined' ? (
              <Svg width="100%" height={2} viewBox="0 0 180 2" preserveAspectRatio="none">
                <Line x1="0" y1="1" x2="180" y2="1" stroke={colorMeta.ink} strokeOpacity="0.18" strokeWidth="1" />
              </Svg>
            ) : null}

            {paperStyle === 'curled' ? (
              <View style={{ position: 'absolute', bottom: 0, right: 0 }}>
                <Svg width={20} height={20} viewBox="0 0 22 22">
                  <Polygon points="0,22 22,0 22,22" fill="rgba(0,0,0,0.16)" />
                  <Polygon points="0,22 0,4 18,22" fill={colorMeta.fold} />
                </Svg>
              </View>
            ) : null}
          </View>

          {!content.trim() ? (
            <SmartStarterStrip
              items={SMART_INPUT_CHIPS.sticky}
              onSelect={(tpl) => {
                setContent(tpl);
                inputRef.current?.focus?.();
              }}
              theme={theme}
              heading="Sticky note starter templates (1-tap):"
            />
          ) : null}

          {/* Explicit Sticky Note Size (Small 2×2 / Medium 3×2 / Large 4×2) */}
          <Text style={[styles.label, { color: theme.textMuted }]}>Sticky Note Size</Text>
          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
            {STICKY_SIZE_PRESETS.map((sz) => {
              const sel = sizePreset === sz.id;
              return (
                <TouchableOpacity
                  key={sz.id}
                  onPress={() => {
                    setSizePreset(sz.id);
                    setFontSize(sz.fontSize);
                  }}
                  style={[
                    styles.miniPill,
                    {
                      flex: 1,
                      backgroundColor: sel ? theme.accent : theme.trackBg,
                      paddingVertical: 7,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                    {sz.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* 5 Paper Styles */}
          <Text style={[styles.label, { color: theme.textMuted }]}>Paper Style</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {STICKY_PAPER_STYLES.map((ps) => {
                const sel = paperStyle === ps.id;
                return (
                  <TouchableOpacity
                    key={ps.id}
                    onPress={() => setPaperStyle(ps.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: sel ? theme.accent : theme.trackBg,
                        borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                      },
                    ]}
                  >
                    <Ionicons
                      name={ps.icon}
                      size={13}
                      color={sel ? '#FFFFFF' : theme.textMuted}
                    />
                    <Text style={{ fontSize: 11, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                      {ps.short}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          {/* 6 Paper Colors */}
          <Text style={[styles.label, { color: theme.textMuted }]}>Paper Color</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
            {STICKY_PAPER_COLORS.map((c) => {
              const sel = color === c.hex;
              return (
                <TouchableOpacity
                  key={c.key}
                  onPress={() => setColor(c.hex)}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    backgroundColor: c.hex,
                    borderWidth: sel ? 2.5 : 1,
                    borderColor: sel ? theme.accent : 'rgba(15,23,42,0.18)',
                  }}
                />
              );
            })}
          </View>

          {/* Font Size & Typography */}
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: theme.textMuted }]}>Font Size</Text>
              <View style={{ flexDirection: 'row', gap: 5 }}>
                {STICKY_FONT_SIZES.map((sz) => {
                  const sel = fontSize === sz.id;
                  return (
                    <TouchableOpacity
                      key={sz.id}
                      onPress={() => setFontSize(sz.id)}
                      style={[
                        styles.miniPill,
                        {
                          flex: 1,
                          backgroundColor: sel ? theme.accent : theme.trackBg,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                        {sz.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={{ flex: 0.9 }}>
              <Text style={[styles.label, { color: theme.textMuted }]}>Style</Text>
              <View style={{ flexDirection: 'row', gap: 5 }}>
                {STICKY_FONT_STYLES.map((fs) => {
                  const sel = fontStyle === fs.id;
                  return (
                    <TouchableOpacity
                      key={fs.id}
                      onPress={() => setFontStyle(fs.id)}
                      style={[
                        styles.miniPill,
                        {
                          flex: 1,
                          backgroundColor: sel ? theme.accent : theme.trackBg,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                        {fs.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <NeuButton
              label={editingId != null ? 'Update Note' : 'Save Sticky Note'}
              variant="coral"
              size="sm"
              theme={theme}
              onPress={handleSave}
              style={{ flex: 1 }}
            />
            {editingId != null ? (
              <NeuButton label="Cancel" size="sm" theme={theme} onPress={resetForm} />
            ) : null}
          </View>
        </NeuCard>

        {/* Saved Notes Grid */}
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Your Sticky Notes ({stickyNotes.length})
        </Text>

        {stickyNotes.length === 0 ? (
          <NeuCard theme={theme} radius={18} padding={20}>
            <Text style={{ textAlign: 'center', color: theme.textMuted, fontSize: 12.5 }}>
              No sticky notes yet. Create one above and pin it straight to your home screen!
            </Text>
          </NeuCard>
        ) : (
          <View style={{ gap: 10 }}>
            {stickyNotes.map((note) => {
              const meta = getPaperColorMeta(note.color);
              const nStyle = note.paper_style || 'curled';
              const nScale = getPaperFontScale(note.font_size || 'medium');
              return (
                <View
                  key={note.id}
                  style={[
                    styles.noteItem,
                    {
                      backgroundColor: note.color || meta.hex,
                      borderRadius: nStyle === 'torn' ? 6 : 16,
                    },
                  ]}
                >
                  <PaperNotePreviewDecoration paperStyle={nStyle} colorMeta={meta} />
                  <View style={styles.noteHeaderRow}>
                    <Text style={{ fontSize: 9.5, fontWeight: '800', color: meta.ink, opacity: 0.78 }}>
                      {STICKY_PAPER_STYLES.find((p) => p.id === nStyle)?.short?.toUpperCase() || 'CURLED'} · {meta.name.toUpperCase()}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <TouchableOpacity onPress={() => handleStartEdit(note)}>
                        <Ionicons name="create-outline" size={16} color={meta.ink} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() =>
                          Alert.alert('Delete Note?', 'Remove this sticky note permanently?', [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Delete', style: 'destructive', onPress: () => removeStickyNoteItem(note.id) },
                          ])
                        }
                      >
                        <Ionicons name="trash-outline" size={16} color={meta.ink} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <Text
                    style={{
                      color: meta.ink,
                      fontSize: Math.round(13 * nScale),
                      fontWeight: note.font_style === 'clean' ? '500' : '700',
                      fontFamily: note.font_style === 'handwritten' ? 'serif' : undefined,
                      marginVertical: 6,
                    }}
                  >
                    {note.content || '(Empty note)'}
                  </Text>

                  <TouchableOpacity
                    onPress={() => handlePinNoteToHome(note)}
                    style={[styles.pinNoteBtn, { backgroundColor: meta.ink }]}
                  >
                    <Ionicons name="pin" size={12} color={meta.hex} />
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: meta.hex }}>
                      Pin This Note to Home Screen
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 18, paddingTop: 10 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  title: { fontSize: 21, fontWeight: '800' },
  paperCanvas: {
    padding: 13,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.12)',
    borderBottomWidth: 3.5,
    borderBottomColor: 'rgba(15, 23, 42, 0.16)',
    shadowColor: '#0F172A',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
    overflow: 'hidden',
  },
  label: { fontSize: 10.5, fontWeight: '800', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.4 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  miniPill: {
    paddingVertical: 6,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: 14.5, fontWeight: '800', marginBottom: 10 },
  noteItem: {
    padding: 13,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.12)',
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(15, 23, 42, 0.16)',
    shadowColor: '#0F172A',
    shadowOpacity: 0.14,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    overflow: 'hidden',
  },
  noteHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pinNoteBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 4,
  },
});
