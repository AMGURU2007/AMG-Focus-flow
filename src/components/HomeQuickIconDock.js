import React, { useMemo, useState } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { hexToRgba } from '../theme/tokens';

export const DEFAULT_DOCK_ORDER = [
  'scan',
  'task',
  'pomodoro',
  'themes',
  'widgets',
  'notes',
  'sticky',
  'reminder',
  'brain',
];

const DOCK_SHAPES = [
  { id: 'circle', label: 'Circle', radius: 999 },
  { id: 'squircle', label: 'Squircle', radius: 16 },
  { id: 'rounded', label: 'Rounded', radius: 10 },
  { id: 'pill', label: 'Pill', radius: 22 },
];

const DOCK_STYLES = [
  { id: 'accent', label: 'Accent' },
  { id: 'pastel', label: 'Pastel' },
  { id: 'glass', label: 'Glass' },
  { id: 'vibrant', label: 'Mix' },
];

const VIBRANT_COLORS = {
  scan: '#0EA5E9',
  task: '#FF5A36',
  pomodoro: '#10B981',
  themes: '#8B5CF6',
  widgets: '#2563EB',
  notes: '#F59E0B',
  sticky: '#EAB308',
  reminder: '#EC4899',
  brain: '#06B6D4',
};

function normalizeOrder(rawJson) {
  try {
    const parsed = JSON.parse(rawJson || '[]');
    if (Array.isArray(parsed) && parsed.length > 0) {
      const clean = parsed.filter((id) => DEFAULT_DOCK_ORDER.includes(id));
      for (const id of DEFAULT_DOCK_ORDER) {
        if (!clean.includes(id)) clean.push(id);
      }
      return clean;
    }
  } catch {
    // ignore malformed json
  }
  return [...DEFAULT_DOCK_ORDER];
}

function DraggableDockTile({
  item,
  index,
  total,
  shapeRadius,
  colorStyle,
  theme,
  editMode,
  onMove,
}) {
  const [dragX] = useState(() => new Animated.Value(0));
  const [dragging, setDragging] = useState(false);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => editMode,
        onMoveShouldSetPanResponder: (_, gs) =>
          editMode && (Math.abs(gs.dx) > 8 || Math.abs(gs.dy) > 8),
        onPanResponderGrant: () => {
          setDragging(true);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        },
        onPanResponderMove: (_, gs) => {
          dragX.setValue(gs.dx);
        },
        onPanResponderRelease: (_, gs) => {
          setDragging(false);
          Animated.spring(dragX, {
            toValue: 0,
            useNativeDriver: true,
            friction: 6,
          }).start();
          if (gs.dx >= 34 && index < total - 1) {
            Haptics.selectionAsync().catch(() => {});
            onMove(index, 1);
          } else if (gs.dx <= -34 && index > 0) {
            Haptics.selectionAsync().catch(() => {});
            onMove(index, -1);
          } else if (gs.dy >= 34 && index + 4 < total) {
            Haptics.selectionAsync().catch(() => {});
            onMove(index, 4);
          } else if (gs.dy <= -34 && index - 4 >= 0) {
            Haptics.selectionAsync().catch(() => {});
            onMove(index, -4);
          }
        },
        onPanResponderTerminate: () => {
          setDragging(false);
          Animated.spring(dragX, { toValue: 0, useNativeDriver: true }).start();
        },
      }),
    [editMode, index, total, onMove, dragX]
  );

  const baseColor =
    colorStyle === 'vibrant'
      ? VIBRANT_COLORS[item.id] || theme.accent
      : theme.accent;

  const isSolid = colorStyle === 'accent' || colorStyle === 'vibrant';
  const isPastel = colorStyle === 'pastel';
  const tileBg = isSolid
    ? baseColor
    : isPastel
      ? hexToRgba(baseColor, theme.isDark ? 0.24 : 0.14)
      : theme.surfaceElevated;
  const iconColor = isSolid ? '#FFFFFF' : baseColor;
  const borderCol = isSolid
    ? hexToRgba('#FFFFFF', 0.24)
    : colorStyle === 'glass'
      ? baseColor
      : hexToRgba(baseColor, 0.35);

  const isPill = shapeRadius === 22;

  return (
    <Animated.View
      {...(editMode ? responder.panHandlers : {})}
      style={[
        styles.gridCell,
        {
          transform: [{ translateX: dragX }, { scale: dragging ? 1.07 : 1 }],
          zIndex: dragging ? 20 : 1,
        },
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.82}
        onPress={editMode ? () => onMove(index, index < total - 1 ? 1 : -1) : item.onPress}
        style={[
          styles.tileWrap,
          isPill && {
            flexDirection: 'row',
            gap: 4,
            width: '100%',
            paddingHorizontal: 6,
            height: 44,
            borderRadius: 22,
            backgroundColor: tileBg,
            borderWidth: 1,
            borderColor: borderCol,
          },
        ]}
      >
        {isPill ? (
          <>
            <Ionicons name={item.icon} size={15} color={iconColor} />
            <Text
              style={[styles.pillLabel, { color: isSolid ? '#FFFFFF' : theme.text }]}
              numberOfLines={1}
            >
              {item.shortLabel}
            </Text>
          </>
        ) : (
          <>
            <View
              style={[
                styles.iconBox,
                {
                  borderRadius: shapeRadius,
                  backgroundColor: tileBg,
                  borderColor: borderCol,
                  borderWidth: colorStyle === 'glass' ? 1.5 : 1,
                },
              ]}
            >
              <Ionicons name={item.icon} size={21} color={iconColor} />
              {item.badge ? (
                <View style={[styles.badgeDot, { backgroundColor: isSolid ? '#0F172A' : theme.accent }]}>
                  <Text style={styles.badgeText}>{item.badge}</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.tileLabel, { color: theme.text }]} numberOfLines={1}>
              {item.shortLabel}
            </Text>
          </>
        )}

        {editMode ? (
          <View style={[styles.dragTag, { backgroundColor: theme.surfaceElevated, borderColor: theme.accent }]}>
            <Ionicons name="swap-horizontal" size={9} color={theme.accent} />
          </View>
        ) : null}
      </TouchableOpacity>
    </Animated.View>
  );
}

/**
 * Interactive 4x2 Homepage Quick-Action Icon Grid (ALL 8 options visible at once — zero hidden scroll!)
 * - 4 icons on top row, 4 icons on bottom row
 * - Drag or tap in Edit mode to swap order
 * - Customize shapes (Circle / Squircle / Rounded / Pill) & colors (Accent / Pastel / Glass / Mix)
 */
export default function HomeQuickIconDock({
  items = [],
  settings = {},
  theme,
  onSaveSetting,
}) {
  const [editMode, setEditMode] = useState(false);

  const order = useMemo(
    () => normalizeOrder(settings.home_dock_order_json),
    [settings.home_dock_order_json]
  );
  const shapeId = settings.home_dock_shape || 'squircle';
  const colorStyle = settings.home_dock_style || 'vibrant';
  const shapeMeta = DOCK_SHAPES.find((s) => s.id === shapeId) || DOCK_SHAPES[1];

  const orderedItems = useMemo(() => {
    const byId = {};
    for (const it of items) byId[it.id] = it;
    return order.map((id) => byId[id]).filter(Boolean);
  }, [items, order]);

  const handleMove = (fromIdx, delta) => {
    const toIdx = fromIdx + delta;
    if (toIdx < 0 || toIdx >= orderedItems.length) return;
    const nextOrder = orderedItems.map((it) => it.id);
    const [moved] = nextOrder.splice(fromIdx, 1);
    nextOrder.splice(toIdx, 0, moved);
    onSaveSetting('home_dock_order_json', JSON.stringify(nextOrder));
  };

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <Text style={[styles.caption, { color: theme.textMuted }]}>
          {editMode ? 'Tap or drag any icon to swap position' : 'QUICK ACTIONS (ALL 8)'}
        </Text>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setEditMode((v) => !v);
          }}
          style={[
            styles.customizeChip,
            {
              backgroundColor: editMode ? theme.accent : theme.trackBg,
              borderColor: editMode ? theme.accent : theme.accentBorderRecessed,
            },
          ]}
        >
          <Ionicons
            name={editMode ? 'checkmark' : 'options-outline'}
            size={12}
            color={editMode ? '#FFFFFF' : theme.accent}
          />
          <Text
            style={{
              fontSize: 10,
              fontWeight: '800',
              color: editMode ? '#FFFFFF' : theme.text,
            }}
          >
            {editMode ? 'Done' : 'Shapes & Order'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Clean 4×2 Wrapped Grid — ALL 8 options visible at once, zero horizontal scrolling */}
      <View style={styles.gridWrap}>
        {orderedItems.map((item, idx) => (
          <DraggableDockTile
            key={item.id}
            item={item}
            index={idx}
            total={orderedItems.length}
            shapeRadius={shapeMeta.radius}
            colorStyle={colorStyle}
            theme={theme}
            editMode={editMode}
            onMove={handleMove}
          />
        ))}
      </View>

      {editMode ? (
        <View
          style={[
            styles.editorBar,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder },
          ]}
        >
          <View style={styles.chipRow}>
            {DOCK_SHAPES.map((sh) => {
              const sel = shapeId === sh.id;
              return (
                <TouchableOpacity
                  key={sh.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onSaveSetting('home_dock_shape', sh.id);
                  }}
                  style={[
                    styles.miniChip,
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
          <View style={styles.chipRow}>
            {DOCK_STYLES.map((st) => {
              const sel = colorStyle === st.id;
              return (
                <TouchableOpacity
                  key={st.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onSaveSetting('home_dock_style', st.id);
                  }}
                  style={[
                    styles.miniChip,
                    {
                      backgroundColor: sel ? theme.accentSoft : theme.trackBg,
                      borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? theme.accent : theme.text }}>
                    {st.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  caption: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  customizeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  gridCell: {
    width: '23.5%',
    alignItems: 'center',
  },
  tileWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  iconBox: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOpacity: 0.14,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  tileLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 4,
    textAlign: 'center',
  },
  pillLabel: {
    fontSize: 10,
    fontWeight: '800',
    flexShrink: 1,
  },
  badgeDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  dragTag: {
    position: 'absolute',
    top: -4,
    left: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorBar: {
    marginTop: 9,
    borderRadius: 14,
    padding: 9,
    borderWidth: 1,
    gap: 6,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 6,
  },
  miniChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
});
