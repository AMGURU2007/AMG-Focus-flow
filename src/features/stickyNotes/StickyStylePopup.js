/**
 * Reusable compact Sticky Note customization popup:
 * Size Preset (2×2 / 3×2 / 4×2), Paper Style, Shape, Pastel Color, 1-tap Pin to Home Screen.
 */
import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import NeuButton from '../../components/NeuButton';
import {
  STICKY_PAPER_COLORS,
  STICKY_PAPER_STYLES,
} from '../../widget/stickyPaperPresets';
import {
  STICKY_SHAPE_PRESETS,
  STICKY_SIZE_PRESETS,
} from './stickySizePresets';

const POPUP_PAPER_STYLES = STICKY_PAPER_STYLES.filter((s) =>
  ['executive', 'index_card', 'polaroid', 'dark_slate', 'pushpin'].includes(s.id)
);

export default function StickyStylePopup({
  visible,
  onClose,
  styleValue = {},
  onChangeStyle,
  onPinToHome,
  onDone,
  theme,
  accent,
  title = 'Sticky Note Style',
}) {
  const activeAccent = accent || theme?.accent || '#FF5A36';
  const curSize = styleValue.sizePreset || 'small_2x2';
  const curPaper = styleValue.paperStyle || 'executive';
  const curShape = styleValue.roundness || 'rounded';
  const curColor = styleValue.color || STICKY_PAPER_COLORS[0].hex;

  const update = (patch) => {
    if (typeof onChangeStyle === 'function') {
      onChangeStyle({ ...styleValue, ...patch });
    }
  };

  return (
    <Modal visible={Boolean(visible)} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={20} color={theme.text} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.subLabel, { color: theme.textMuted }]}>Size Preset</Text>
          <View style={styles.row}>
            {STICKY_SIZE_PRESETS.map((sz) => {
              const sel = curSize === sz.id;
              return (
                <TouchableOpacity
                  key={sz.id}
                  onPress={() =>
                    update({
                      sizePreset: sz.id,
                      size: sz.fontSize,
                      width: sz.width,
                      height: sz.height,
                    })
                  }
                  style={[
                    styles.chip,
                    {
                      flex: 1,
                      backgroundColor: sel ? activeAccent : theme.trackBg,
                      borderColor: sel ? activeAccent : theme.accentBorderRecessed,
                    },
                  ]}
                >
                  <Text style={[styles.chipTxt, { color: sel ? '#FFFFFF' : theme.text }]}>
                    {sz.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.subLabel, { color: theme.textMuted }]}>Paper Style</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {POPUP_PAPER_STYLES.map((ps) => {
                const sel = curPaper === ps.id;
                return (
                  <TouchableOpacity
                    key={ps.id}
                    onPress={() => update({ paperStyle: ps.id })}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: sel ? activeAccent : theme.trackBg,
                        borderColor: sel ? activeAccent : theme.accentBorderRecessed,
                      },
                    ]}
                  >
                    <Text style={[styles.chipTxt, { color: sel ? '#FFFFFF' : theme.text }]}>
                      {ps.short}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          <Text style={[styles.subLabel, { color: theme.textMuted }]}>Shape</Text>
          <View style={styles.row}>
            {STICKY_SHAPE_PRESETS.map((sh) => {
              const sel = curShape === sh.id;
              return (
                <TouchableOpacity
                  key={sh.id}
                  onPress={() => update({ roundness: sh.id })}
                  style={[
                    styles.chip,
                    {
                      flex: 1,
                      backgroundColor: sel ? activeAccent : theme.trackBg,
                      borderColor: sel ? activeAccent : theme.accentBorderRecessed,
                    },
                  ]}
                >
                  <Text style={[styles.chipTxt, { color: sel ? '#FFFFFF' : theme.text }]}>
                    {sh.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.subLabel, { color: theme.textMuted }]}>Pastel Color</Text>
          <View style={styles.colorRow}>
            {STICKY_PAPER_COLORS.map((c) => {
              const sel = String(curColor).toUpperCase() === c.hex.toUpperCase();
              return (
                <TouchableOpacity
                  key={c.key}
                  onPress={() => update({ color: c.hex })}
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: c.hex,
                      borderWidth: sel ? 2.5 : 1,
                      borderColor: sel ? activeAccent : 'rgba(15,23,42,0.2)',
                    },
                  ]}
                />
              );
            })}
          </View>

          <View style={styles.footer}>
            <NeuButton
              label="Pin to Home Screen"
              variant="coral"
              size="sm"
              theme={theme}
              onPress={onPinToHome}
              style={{ flex: 1 }}
            />
            <NeuButton label="Done" size="sm" theme={theme} onPress={onDone || onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.5)',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  card: {
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: { fontSize: 15, fontWeight: '800' },
  subLabel: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginBottom: 5,
  },
  row: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipTxt: { fontSize: 10, fontWeight: '800' },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  swatch: { width: 28, height: 28, borderRadius: 14 },
  footer: { flexDirection: 'row', gap: 8 },
});
