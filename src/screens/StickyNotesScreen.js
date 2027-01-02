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
import Svg, { Circle, Path } from 'react-native-svg';

import NeuButton from '../components/NeuButton';
import NeuCard from '../components/NeuCard';
import SmartStarterStrip, {
  SMART_INPUT_CHIPS,
  buildSmartFallbackTitle,
} from '../components/SmartStarterStrip';
import { useApp } from '../context/AppContext';
import StickyStylePopup from '../features/stickyNotes/StickyStylePopup';
import { STICKY_SIZE_PRESETS } from '../features/stickyNotes/stickySizePresets';
import {
  STICKY_FONT_SIZES,
  STICKY_FONT_STYLES,
  STICKY_PAPER_COLORS,
  STICKY_PAPER_STYLES,
  getPaperColorMeta,
  getPaperFontScale,
} from '../widget/stickyPaperPresets';
import {
  pinAndroidWidget,
  refreshAllPinnedWidgetsFromDb,
} from '../widget/widgetBridge';

const PRIMARY_STICKY_STYLES = STICKY_PAPER_STYLES.filter((s) =>
  ['executive', 'index_card', 'polaroid', 'dark_slate', 'pushpin'].includes(s.id)
);

function PaperNotePreviewDecoration({ paperStyle, colorMeta }) {
  if (paperStyle === 'executive') {
    return (
      <View
        style={{
          marginHorizontal: -13,
          marginTop: -13,
          marginBottom: 8,
          backgroundColor: colorMeta.band,
          paddingHorizontal: 13,
          paddingVertical: 6,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Text style={{ fontSize: 10, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.6 }}>
          EXECUTIVE NOTE
        </Text>
        <Text style={{ fontSize: 9.5, fontWeight: '800', color: 'rgba(255,255,255,0.9)' }}>
          {colorMeta.name.toUpperCase()}
        </Text>
      </View>
    );
  }
  if (paperStyle === 'index_card') {
    return (
      <View style={{ marginBottom: 6 }}>
        <View
          style={{
            alignSelf: 'center',
            width: 58,
            height: 11,
            borderRadius: 3,
            backgroundColor: 'rgba(255,255,255,0.68)',
            borderWidth: 0.8,
            borderColor: 'rgba(15,23,42,0.12)',
            marginTop: -16,
            marginBottom: 4,
          }}
        />
      </View>
    );
  }
  if (paperStyle === 'dark_slate') {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
        <View style={{ backgroundColor: colorMeta.band, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 }}>
          <Text style={{ fontSize: 8.5, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.5 }}>
            NIGHT SLATE
          </Text>
        </View>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colorMeta.hex }} />
      </View>
    );
  }
  if (paperStyle === 'pushpin') {
    return (
      <View style={{ alignItems: 'center', marginBottom: 0 }}>
        <Svg width={22} height={22} viewBox="0 0 24 24">
          <Path d="M11 11 L13 11 L12.3 19.5 L11.7 19.5 Z" fill="#64748B" />
          <Circle cx="12" cy="8.5" r="5.5" fill="#EF4444" />
          <Circle cx="10.2" cy="6.8" r="1.8" fill="rgba(255,255,255,0.55)" />
        </Svg>
      </View>
    );
  }
  if (paperStyle === 'polaroid') {
    return (
      <View style={{ alignSelf: 'center', backgroundColor: `${colorMeta.band}22`, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2, marginBottom: 6 }}>
        <Text style={{ fontSize: 8.5, fontWeight: '800', color: colorMeta.band, letterSpacing: 0.6 }}>
          PINNED FOCUS
        </Text>
      </View>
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
  const [paperStyle, setPaperStyle] = useState('executive');
  const [sizePreset, setSizePreset] = useState('small_2x2');
  const [fontSize, setFontSize] = useState('medium');
  const [fontStyle, setFontStyle] = useState('clean');
  const [toastMsg, setToastMsg] = useState('');
  const [stylePopupNote, setStylePopupNote] = useState(null);
  const [popupStyle, setPopupStyle] = useState({
    sizePreset: 'small_2x2',
    paperStyle: 'executive',
    roundness: 'rounded',
    color: STICKY_PAPER_COLORS[0].hex,
  });
  const inputRef = useRef(null);

  const colorMeta = getPaperColorMeta(color);
  const scale = getPaperFontScale(fontSize);

  const resetForm = () => {
    setEditingId(null);
    setContent('');
    setColor(STICKY_PAPER_COLORS[0].hex);
    setPaperStyle('executive');
    setSizePreset('small_2x2');
    setFontSize('medium');
    setFontStyle('clean');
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
          <TouchableOpacity
            onPress={() => navigation.navigate('Notes')}
            accessibilityLabel="Open Voice Notes"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              paddingHorizontal: 10,
              paddingVertical: 7,
              borderRadius: 999,
              backgroundColor: theme.accentSoft,
              borderWidth: 1,
              borderColor: theme.accentBorder,
            }}
          >
            <Ionicons name="mic-outline" size={14} color={theme.accent} />
            <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>Voice</Text>
          </TouchableOpacity>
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
                backgroundColor: paperStyle === 'dark_slate' ? '#151923' : paperStyle === 'polaroid' ? '#FFFFFF' : colorMeta.hex,
                borderRadius: paperStyle === 'executive' ? 16 : paperStyle === 'polaroid' ? 18 : 14,
                borderLeftWidth: paperStyle === 'index_card' ? 6 : 1,
                borderLeftColor: paperStyle === 'index_card' ? colorMeta.band : paperStyle === 'dark_slate' ? `${colorMeta.band}66` : 'rgba(15,23,42,0.12)',
                borderWidth: paperStyle === 'polaroid' ? 4 : 1,
                borderColor: paperStyle === 'polaroid' ? colorMeta.edge : paperStyle === 'dark_slate' ? `${colorMeta.band}55` : 'rgba(15,23,42,0.12)',
              },
            ]}
          >
            <PaperNotePreviewDecoration paperStyle={paperStyle} colorMeta={colorMeta} />
            <TextInput
              ref={inputRef}
              multiline
              value={content}
              onChangeText={setContent}
              placeholder="Write a reminder or one item per line for a checklist..."
              placeholderTextColor={paperStyle === 'dark_slate' ? 'rgba(226,232,240,0.45)' : 'rgba(30,41,59,0.45)'}
              style={{
                minHeight: 84,
                textAlignVertical: paperStyle === 'polaroid' ? 'center' : 'top',
                textAlign: paperStyle === 'polaroid' ? 'center' : 'left',
                color: paperStyle === 'dark_slate' ? '#F8FAFC' : colorMeta.ink,
                fontSize: Math.round(13.5 * scale),
                fontWeight: fontStyle === 'handwritten' || paperStyle === 'polaroid' ? '700' : '600',
                fontFamily: fontStyle === 'handwritten' ? 'serif' : undefined,
              }}
            />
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

          {/* 5 Readable v4.0 Paper Formats */}
          <Text style={[styles.label, { color: theme.textMuted }]}>External Sticky Format (5 Readable Designs)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {PRIMARY_STICKY_STYLES.map((ps) => {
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
              const nStyle = note.paper_style || 'executive';
              const isDarkNote = nStyle === 'dark_slate';
              const nScale = getPaperFontScale(note.font_size || 'medium');
              return (
                <View
                  key={note.id}
                  style={[
                    styles.noteItem,
                    {
                      backgroundColor: isDarkNote ? '#151923' : nStyle === 'polaroid' ? '#FFFFFF' : note.color || meta.hex,
                      borderRadius: nStyle === 'executive' ? 16 : 14,
                      borderLeftWidth: nStyle === 'index_card' ? 5 : 1,
                      borderLeftColor: nStyle === 'index_card' ? meta.band : isDarkNote ? `${meta.band}66` : 'rgba(15,23,42,0.12)',
                      borderWidth: nStyle === 'polaroid' ? 3 : 1,
                      borderColor: nStyle === 'polaroid' ? meta.edge : isDarkNote ? `${meta.band}55` : 'rgba(15,23,42,0.12)',
                    },
                  ]}
                >
                  <PaperNotePreviewDecoration paperStyle={nStyle} colorMeta={meta} />
                  <View style={styles.noteHeaderRow}>
                    <Text style={{ fontSize: 9.5, fontWeight: '800', color: isDarkNote ? '#CBD5E1' : meta.ink, opacity: 0.78 }}>
                      {STICKY_PAPER_STYLES.find((p) => p.id === nStyle)?.short?.toUpperCase() || 'EXECUTIVE'} · {meta.name.toUpperCase()}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <TouchableOpacity
                        onPress={() => {
                          setStylePopupNote(note);
                          setPopupStyle({
                            sizePreset: note.size_preset || 'small_2x2',
                            paperStyle: nStyle,
                            roundness: 'rounded',
                            color: note.color || meta.hex,
                            fontSize: note.font_size || 'medium',
                            width: note.width || 0,
                            height: note.height || 124,
                          });
                        }}
                      >
                        <Ionicons name="options-outline" size={16} color={isDarkNote ? '#F8FAFC' : meta.ink} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleStartEdit(note)}>
                        <Ionicons name="create-outline" size={16} color={isDarkNote ? '#F8FAFC' : meta.ink} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() =>
                          Alert.alert('Delete Note?', 'Remove this sticky note permanently?', [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Delete', style: 'destructive', onPress: () => removeStickyNoteItem(note.id) },
                          ])
                        }
                      >
                        <Ionicons name="trash-outline" size={16} color={isDarkNote ? '#F8FAFC' : meta.ink} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <Text
                    style={{
                      color: isDarkNote ? '#F8FAFC' : meta.ink,
                      fontSize: Math.round(13 * nScale),
                      fontWeight: note.font_style === 'clean' ? '600' : '700',
                      fontFamily: note.font_style === 'handwritten' ? 'serif' : undefined,
                      textAlign: nStyle === 'polaroid' ? 'center' : 'left',
                      marginVertical: 6,
                    }}
                  >
                    {note.content || '(Empty note)'}
                  </Text>

                  <TouchableOpacity
                    onPress={() => handlePinNoteToHome(note)}
                    style={[styles.pinNoteBtn, { backgroundColor: meta.band }]}
                  >
                    <Ionicons name="pin" size={12} color="#FFFFFF" />
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#FFFFFF' }}>
                      Pin This Note to Home Screen
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <StickyStylePopup
        visible={Boolean(stylePopupNote)}
        onClose={() => setStylePopupNote(null)}
        styleValue={popupStyle}
        onChangeStyle={setPopupStyle}
        onPinToHome={async () => {
          const target = stylePopupNote;
          setStylePopupNote(null);
          if (target) {
            await editStickyNoteItem(target.id, {
              color: popupStyle.color,
              paper_style: popupStyle.paperStyle,
              size_preset: popupStyle.sizePreset,
              font_size: popupStyle.size || popupStyle.fontSize || 'medium',
              width: popupStyle.width,
              height: popupStyle.height,
            });
            await saveSettingValue(
              'sticky_widget_style_json',
              JSON.stringify(popupStyle)
            );
            await handlePinNoteToHome(target);
          }
        }}
        onDone={async () => {
          const target = stylePopupNote;
          setStylePopupNote(null);
          if (target) {
            await editStickyNoteItem(target.id, {
              color: popupStyle.color,
              paper_style: popupStyle.paperStyle,
              size_preset: popupStyle.sizePreset,
              font_size: popupStyle.size || popupStyle.fontSize || 'medium',
              width: popupStyle.width,
              height: popupStyle.height,
            });
            await saveSettingValue(
              'sticky_widget_style_json',
              JSON.stringify(popupStyle)
            );
            await refreshAllPinnedWidgetsFromDb();
            showToast('Sticky note style updated!');
          }
        }}
        theme={theme}
        accent={theme.accent}
      />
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
