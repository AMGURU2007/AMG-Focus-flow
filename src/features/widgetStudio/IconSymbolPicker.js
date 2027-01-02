/**
 * IconSymbolPicker — Bottom sheet modal with searchable Ionicons grid & Symbols/Emoji tab.
 * Overrides persist inside `widget_config_json` under `config.iconOverrides` (zero DB migration).
 */
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export const CURATED_IONICONS = [
  { name: 'checkbox-outline', tags: 'task check todo done' },
  { name: 'checkmark-circle-outline', tags: 'task done complete' },
  { name: 'list-outline', tags: 'list tasks plan' },
  { name: 'time-outline', tags: 'clock timer focus' },
  { name: 'timer-outline', tags: 'stopwatch pomodoro focus' },
  { name: 'alarm-outline', tags: 'reminder alert wake' },
  { name: 'mic-outline', tags: 'voice mic record speak' },
  { name: 'mic', tags: 'voice mic solid' },
  { name: 'sparkles-outline', tags: 'wish ai magic motivate' },
  { name: 'flame-outline', tags: 'streak fire energy' },
  { name: 'flash-outline', tags: 'quick deep work bolt' },
  { name: 'pie-chart-outline', tags: 'ring progress stats' },
  { name: 'bar-chart-outline', tags: 'graph growth stats' },
  { name: 'happy-outline', tags: 'smiley mood companion' },
  { name: 'heart-outline', tags: 'love mood favorite' },
  { name: 'document-text-outline', tags: 'sticky note memo' },
  { name: 'bookmark-outline', tags: 'pin save study' },
  { name: 'school-outline', tags: 'student exam college' },
  { name: 'book-outline', tags: 'study read syllabus' },
  { name: 'briefcase-outline', tags: 'work pro office' },
  { name: 'calendar-outline', tags: 'schedule timetable date' },
  { name: 'bulb-outline', tags: 'idea note brain' },
  { name: 'rocket-outline', tags: 'sprint goal launch' },
  { name: 'trophy-outline', tags: 'win goal reward' },
  { name: 'leaf-outline', tags: 'zen calm yoga' },
  { name: 'sunny-outline', tags: 'morning wish day' },
  { name: 'moon-outline', tags: 'night sleep dark' },
  { name: 'star-outline', tags: 'important priority' },
  { name: 'flag-outline', tags: 'milestone deadline' },
  { name: 'code-slash-outline', tags: 'code dev tech' },
  { name: 'fitness-outline', tags: 'health gym water' },
  { name: 'water-outline', tags: 'hydrate water drink' },
  { name: 'musical-notes-outline', tags: 'music focus audio' },
  { name: 'headset-outline', tags: 'study audio focus' },
  { name: 'compass-outline', tags: 'guide direction' },
  { name: 'layers-outline', tags: 'hybrid stack' },
];

export const CURATED_SYMBOLS = [
  '✨', '🔥', '⚡', '🎯', '✅', '⏱️',
  '🎙️', '📝', '📌', '📚', '🎓', '💼',
  '🧠', '💡', '🚀', '🏆', '🌟', '❤️',
  '😊', '🧘', '🌿', '☀️', '🌙', '🔔',
  '📅', '📊', '🗒️', '🔖', '🎨', '💎',
  '🪷', '🦚', '🎧', '💧', '💪', '🌈',
];

/**
 * Fallback Unicode symbol mapping for Android RemoteViews (FocusDashboardWidget)
 * where Ionicons font is unavailable.
 */
export const ION_TO_WIDGET_GLYPH = {
  'checkbox-outline': '☑',
  'checkmark-circle-outline': '✓',
  'list-outline': '☰',
  'time-outline': '⏱',
  'timer-outline': '⏲',
  'alarm-outline': '⏰',
  'mic-outline': '🎙',
  mic: '🎤',
  'sparkles-outline': '✨',
  'flame-outline': '🔥',
  'flash-outline': '⚡',
  'pie-chart-outline': '◔',
  'bar-chart-outline': '📊',
  'happy-outline': '☺',
  'heart-outline': '♥',
  'document-text-outline': '📝',
  'bookmark-outline': '🔖',
  'school-outline': '🎓',
  'book-outline': '📚',
  'briefcase-outline': '💼',
  'calendar-outline': '📅',
  'bulb-outline': '💡',
  'rocket-outline': '🚀',
  'trophy-outline': '🏆',
  'leaf-outline': '🌿',
  'sunny-outline': '☀',
  'moon-outline': '☾',
  'star-outline': '★',
  'flag-outline': '⚑',
  'code-slash-outline': '</>',
  'fitness-outline': '💪',
  'water-outline': '💧',
  'musical-notes-outline': '♪',
  'headset-outline': '🎧',
  'compass-outline': '🧭',
  'layers-outline': '◫',
};

export function resolveWidgetOverrideGlyph(override) {
  if (!override || typeof override !== 'object' || !override.value) return null;
  if (override.type === 'emoji') {
    return String(override.value).trim() || null;
  }
  if (override.type === 'ion') {
    return ION_TO_WIDGET_GLYPH[override.value] || null;
  }
  return null;
}

export default function IconSymbolPicker({
  visible,
  onClose,
  theme,
  accent,
  elementLabel = 'Element',
  currentOverride = null,
  onSelect,
  onReset,
}) {
  const [tab, setTab] = useState(currentOverride?.type === 'emoji' ? 'emoji' : 'ion');
  const [query, setQuery] = useState('');

  const filteredIcons = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CURATED_IONICONS;
    return CURATED_IONICONS.filter(
      (it) => it.name.toLowerCase().includes(q) || it.tags.includes(q)
    );
  }, [query]);

  return (
    <Modal visible={Boolean(visible)} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.accentBorder,
            },
          ]}
          onPress={() => {}}
        >
          <View style={[styles.handle, { backgroundColor: theme.border }]} />
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.text }]}>
                Pick Icon · {elementLabel}
              </Text>
              <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                Applies to Studio preview &amp; Home screen widget
              </Text>
            </View>
            {currentOverride ? (
              <TouchableOpacity
                onPress={() => {
                  onReset?.();
                  onClose?.();
                }}
                style={[styles.resetBtn, { backgroundColor: theme.trackBg, borderColor: theme.accentBorder }]}
              >
                <Text style={{ fontSize: 10.5, fontWeight: '800', color: accent }}>Reset</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: theme.trackBg }]}
            >
              <Ionicons name="close" size={16} color={theme.text} />
            </TouchableOpacity>
          </View>

          <View style={[styles.segRow, { backgroundColor: theme.trackBg, borderColor: theme.border }]}>
            {[
              { id: 'ion', label: 'Icons' },
              { id: 'emoji', label: 'Symbols / Emoji' },
            ].map((t) => {
              const active = tab === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => setTab(t.id)}
                  style={[styles.segBtn, active && { backgroundColor: accent }]}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '800',
                      color: active ? '#FFFFFF' : theme.textMuted,
                    }}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {tab === 'ion' ? (
            <>
              <View style={[styles.searchBox, { backgroundColor: theme.trackBg, borderColor: theme.border }]}>
                <Ionicons name="search-outline" size={14} color={theme.textMuted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search icons (timer, mic, star, study…)"
                  placeholderTextColor={theme.textSoft}
                  style={[styles.searchInput, { color: theme.text }]}
                />
                {query ? (
                  <TouchableOpacity onPress={() => setQuery('')}>
                    <Ionicons name="close-circle" size={14} color={theme.textMuted} />
                  </TouchableOpacity>
                ) : null}
              </View>
              <ScrollView style={styles.gridScroll} showsVerticalScrollIndicator={false}>
                <View style={styles.grid}>
                  {filteredIcons.map((item) => {
                    const selected =
                      currentOverride?.type === 'ion' && currentOverride?.value === item.name;
                    return (
                      <TouchableOpacity
                        key={item.name}
                        onPress={() => {
                          onSelect?.({ type: 'ion', value: item.name });
                          onClose?.();
                        }}
                        style={[
                          styles.cell,
                          {
                            backgroundColor: selected ? theme.accentSoft : theme.trackBg,
                            borderColor: selected ? accent : theme.border,
                          },
                        ]}
                      >
                        <Ionicons
                          name={item.name}
                          size={20}
                          color={selected ? accent : theme.text}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </>
          ) : (
            <ScrollView style={styles.gridScroll} showsVerticalScrollIndicator={false}>
              <View style={styles.grid}>
                {CURATED_SYMBOLS.map((sym) => {
                  const selected =
                    currentOverride?.type === 'emoji' && currentOverride?.value === sym;
                  return (
                    <TouchableOpacity
                      key={sym}
                      onPress={() => {
                        onSelect?.({ type: 'emoji', value: sym });
                        onClose?.();
                      }}
                      style={[
                        styles.cell,
                        {
                          backgroundColor: selected ? theme.accentSoft : theme.trackBg,
                          borderColor: selected ? accent : theme.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 19 }}>{sym}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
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
    maxHeight: '72%',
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
    marginBottom: 10,
  },
  title: { fontSize: 14.5, fontWeight: '800' },
  resetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segRow: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 3,
    borderWidth: 1,
    marginBottom: 10,
  },
  segBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: 999,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 12, fontWeight: '600', paddingVertical: 0 },
  gridScroll: { maxHeight: 260 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'flex-start',
    paddingBottom: 8,
  },
  cell: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
