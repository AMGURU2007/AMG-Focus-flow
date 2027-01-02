import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import NeuCard from './NeuCard';
import { setSetting } from '../db/database';
import StickyStylePopup from '../features/stickyNotes/StickyStylePopup';
import { STICKY_SIZE_PRESETS } from '../features/stickyNotes/stickySizePresets';
import {
  STICKY_PAPER_COLORS,
  STICKY_PAPER_STYLES,
  getPaperColorMeta,
} from '../widget/stickyPaperPresets';
import {
  pinAndroidWidget,
  refreshAllPinnedWidgetsFromDb,
} from '../widget/widgetBridge';

const BOARD_PAPER_STYLES = STICKY_PAPER_STYLES.filter((s) =>
  ['curled', 'pushpin', 'paperclip', 'torn', 'lined'].includes(s.id)
);

function getNaturalTilt(id) {
  const tilts = [-1.4, 1.1, -0.9, 1.5, -0.6, 1.0];
  return `${tilts[Math.abs(Number(id) || 0) % tilts.length]}deg`;
}

function fireHaptic(style = 'Light') {
  try {
    if (style === 'Medium') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  } catch {
    // ignore
  }
}

function DraggableStickyNote({
  note,
  idx,
  total,
  onUpdateNote,
  onDeleteNote,
  onMoveNote,
  onOpenStylePopup,
  onDragStart,
  onDragEnd,
}) {
  const meta = getPaperColorMeta(note.color);
  const ink = meta.ink;
  const isDone = Number(note.is_done) === 1;
  const isPinned = Number(note.is_pinned) === 1;
  const paperStyle = note.paper_style || 'curled';
  const restTilt = getNaturalTilt(note.id);

  // Controlled text state + debounced auto-save so edits never silently disappear
  const noteContentStr = String(note.content || '');
  const [localText, setLocalText] = useState(noteContentStr);
  const [prevPropContent, setPrevPropContent] = useState(noteContentStr);
  if (noteContentStr !== prevPropContent) {
    setPrevPropContent(noteContentStr);
    setLocalText(noteContentStr);
  }
  const saveTimerRef = useRef(null);

  const flushText = (val) => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (val !== noteContentStr) {
      onUpdateNote(note.id, { content: val });
    }
  };

  const handleChangeText = (val) => {
    setLocalText(val);
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      onUpdateNote(note.id, { content: val });
    }, 250);
  };

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  // Drag state stored in state so render never reads ref.current
  const baseX = Number(note.pos_x) || 0;
  const baseY = Number(note.pos_y) || 0;
  const [dragDelta, setDragDelta] = useState({ dx: 0, dy: 0 });
  const [liftScale] = useState(() => new Animated.Value(1));
  const [dragging, setDragging] = useState(false);

  // Resize state (persisted in SQLite `width` & `height`)
  const propWidth = Number(note.width) || 0;
  const propHeight = Math.max(96, Number(note.height) || 116);
  const [cardWidth, setCardWidth] = useState(propWidth);
  const [cardHeight, setCardHeight] = useState(propHeight);
  const [prevPropSize, setPrevPropSize] = useState({ w: propWidth, h: propHeight });
  const [resizing, setResizing] = useState(false);

  if (!resizing && (propWidth !== prevPropSize.w || propHeight !== prevPropSize.h)) {
    setPrevPropSize({ w: propWidth, h: propHeight });
    setCardWidth(propWidth);
    setCardHeight(propHeight);
  }

  const startW = cardWidth > 0 ? cardWidth : 280;
  const startH = cardHeight;

  const dragResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gs) =>
          Math.abs(gs.dx) > 3 || Math.abs(gs.dy) > 3,
        onPanResponderGrant: () => {
          setDragging(true);
          fireHaptic('Light');
          Animated.spring(liftScale, {
            toValue: 1.03,
            useNativeDriver: false,
            speed: 24,
          }).start();
          onDragStart?.();
        },
        onPanResponderMove: (_, gs) => {
          setDragDelta({ dx: gs.dx, dy: gs.dy });
        },
        onPanResponderRelease: (_, gs) => {
          const finalX = Math.max(-16, Math.min(180, Math.round(baseX + gs.dx)));
          const finalY = Math.max(-80, Math.min(260, Math.round(baseY + gs.dy)));
          setDragDelta({ dx: 0, dy: 0 });
          setDragging(false);
          fireHaptic('Light');
          Animated.spring(liftScale, {
            toValue: 1,
            useNativeDriver: false,
            speed: 20,
            bounciness: 6,
          }).start();
          onDragEnd?.();
          onUpdateNote(note.id, { pos_x: finalX, pos_y: finalY });
        },
        onPanResponderTerminate: () => {
          setDragDelta({ dx: 0, dy: 0 });
          setDragging(false);
          Animated.spring(liftScale, { toValue: 1, useNativeDriver: false }).start();
          onDragEnd?.();
        },
      }),
    [note.id, baseX, baseY, onUpdateNote, onDragStart, onDragEnd, liftScale]
  );

  const resizeResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          setResizing(true);
          fireHaptic('Light');
          onDragStart?.();
        },
        onPanResponderMove: (_, gs) => {
          const nw = Math.max(160, Math.min(340, Math.round(startW + gs.dx)));
          const nh = Math.max(96, Math.min(280, Math.round(startH + gs.dy)));
          setCardWidth(nw);
          setCardHeight(nh);
        },
        onPanResponderRelease: (_, gs) => {
          const nw = Math.max(160, Math.min(340, Math.round(startW + gs.dx)));
          const nh = Math.max(96, Math.min(280, Math.round(startH + gs.dy)));
          setResizing(false);
          fireHaptic('Medium');
          onDragEnd?.();
          onUpdateNote(note.id, { width: nw, height: nh });
        },
        onPanResponderTerminate: () => {
          setResizing(false);
          onDragEnd?.();
        },
      }),
    [note.id, startW, startH, onUpdateNote, onDragStart, onDragEnd]
  );

  const cycleColor = () => {
    fireHaptic('Light');
    const currentIdx = STICKY_PAPER_COLORS.findIndex((c) => c.hex === note.color);
    const next = STICKY_PAPER_COLORS[(currentIdx + 1) % STICKY_PAPER_COLORS.length];
    onUpdateNote(note.id, { color: next.hex });
  };

  const handlePinToHomeWidget = async () => {
    fireHaptic('Medium');
    await setSetting('pending_pin_sticky_note_id', String(note.id));
    await onUpdateNote(note.id, { is_pinned: 1 });
    const res = await pinAndroidWidget('StickyNoteWidget');
    if (!res.pinned) {
      Alert.alert(
        'Ready to Pin Note',
        "Long-press your phone's home screen → Widgets → AMG Focus Flow → 2×2 Sticky Note."
      );
    }
  };

  const borderRadius = paperStyle === 'torn' ? 6 : paperStyle === 'rounded' ? 24 : 12;

  return (
    <Animated.View
      style={[
        styles.noteCard,
        {
          backgroundColor: meta.hex,
          borderRadius,
          width: cardWidth > 0 ? cardWidth : '100%',
          minHeight: cardHeight,
          opacity: isDone ? 0.78 : 1,
          borderWidth: 1,
          borderColor: 'rgba(15, 23, 42, 0.12)',
          borderBottomWidth: 3,
          borderBottomColor: meta.edge || 'rgba(15, 23, 42, 0.16)',
          zIndex: dragging || resizing ? 50 : isPinned ? 18 : 2,
          shadowColor: '#0F172A',
          shadowOpacity: dragging || resizing ? 0.34 : 0.2,
          shadowRadius: dragging || resizing ? 14 : 7,
          shadowOffset: { width: 0, height: dragging || resizing ? 10 : 5 },
          elevation: dragging || resizing ? 14 : 5,
          transform: [
            { translateX: baseX + dragDelta.dx },
            { translateY: baseY + dragDelta.dy },
            { scale: liftScale },
            { rotate: dragging ? '-2.2deg' : restTilt },
          ],
        },
      ]}
    >
      {/* Top Paper Decoration (Realistic tape, metallic pin, silver paperclip, or torn edge) */}
      {paperStyle === 'pushpin' ? (
        <View style={[styles.pushpinDot, { backgroundColor: '#EF4444', borderWidth: 2, borderColor: '#FCA5A5', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 3, shadowOffset: { width: 0, height: 2 }, elevation: 4 }]} />
      ) : paperStyle === 'paperclip' ? (
        <View style={{ alignSelf: 'flex-end', marginTop: -6, marginRight: 8, backgroundColor: '#E2E8F0', paddingHorizontal: 4, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: '#94A3B8' }}>
          <Ionicons name="attach" size={14} color="#334155" />
        </View>
      ) : paperStyle === 'torn' ? (
        <View
          style={{
            height: 7,
            marginHorizontal: -11,
            marginBottom: 4,
            backgroundColor: meta.edge,
            borderBottomWidth: 1.2,
            borderStyle: 'dashed',
            borderBottomColor: 'rgba(15,23,42,0.18)',
          }}
        />
      ) : (
        <View
          style={[
            styles.adhesiveStrip,
            {
              backgroundColor: 'rgba(255,255,255,0.58)',
              width: 58,
              height: 11,
              borderRadius: 2,
              marginTop: -6,
              marginBottom: 5,
              borderWidth: 0.6,
              borderColor: 'rgba(15,23,42,0.1)',
              transform: [{ rotate: '-1deg' }],
            },
          ]}
        />
      )}

      {/* Top Drag / Controls Handle */}
      <View style={styles.noteTop}>
        <View style={styles.noteActions}>
          <TouchableOpacity
            onPress={() => {
              fireHaptic('Light');
              onUpdateNote(note.id, { is_done: !isDone });
            }}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            style={[
              styles.checkBox,
              { borderColor: ink, backgroundColor: isDone ? ink : 'transparent' },
            ]}
          >
            {isDone ? <Ionicons name="checkmark" size={11} color={meta.hex} /> : null}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handlePinToHomeWidget}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Ionicons name={isPinned ? 'pin' : 'pin-outline'} size={15} color={ink} />
          </TouchableOpacity>

          <TouchableOpacity onPress={cycleColor} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
            <Ionicons name="color-palette-outline" size={15} color={ink} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => onOpenStylePopup?.(note)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Ionicons name="options-outline" size={15} color={ink} />
          </TouchableOpacity>

          <View {...dragResponder.panHandlers} style={styles.dragHandle}>
            <Ionicons name="move" size={12} color={ink} />
            <Text style={{ fontSize: 9.5, fontWeight: '800', color: ink, opacity: 0.8 }}>
              Drag
            </Text>
          </View>
        </View>

        <View style={styles.noteActions}>
          <TouchableOpacity onPress={() => onMoveNote(idx, -1)}>
            <Ionicons name="arrow-up" size={13} color={ink} style={{ opacity: idx === 0 ? 0.3 : 0.9 }} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => onMoveNote(idx, 1)}>
            <Ionicons name="arrow-down" size={13} color={ink} style={{ opacity: idx === total - 1 ? 0.3 : 0.9 }} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => onDeleteNote(note.id)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Ionicons name="trash-outline" size={15} color="#991B1B" />
          </TouchableOpacity>
        </View>
      </View>

      {paperStyle === 'lined' ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 12,
            right: 12,
            top: 46,
            bottom: 16,
            justifyContent: 'space-evenly',
          }}
        >
          <View style={{ height: 1, backgroundColor: 'rgba(15,23,42,0.12)' }} />
          <View style={{ height: 1, backgroundColor: 'rgba(15,23,42,0.12)' }} />
          <View style={{ height: 1, backgroundColor: 'rgba(15,23,42,0.12)' }} />
          <View style={{ height: 1, backgroundColor: 'rgba(15,23,42,0.12)' }} />
        </View>
      ) : null}

      {paperStyle === 'curled' ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: 0,
            height: 0,
            borderStyle: 'solid',
            borderRightWidth: 18,
            borderTopWidth: 18,
            borderRightColor: 'rgba(15,23,42,0.12)',
            borderTopColor: 'transparent',
          }}
        />
      ) : null}

      <TextInput
        value={localText}
        onChangeText={handleChangeText}
        onBlur={() => flushText(localText)}
        onEndEditing={() => flushText(localText)}
        placeholder="Write a quick note or mini to-do..."
        placeholderTextColor="rgba(30,41,59,0.45)"
        multiline
        style={[
          styles.noteInput,
          {
            color: ink,
            minHeight: Math.max(46, cardHeight - 76),
          },
          isDone && { textDecorationLine: 'line-through', opacity: 0.65 },
        ]}
      />

      {/* Bottom Shape Strip + Corner Resize Handle */}
      <View style={styles.noteBottom}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {BOARD_PAPER_STYLES.map((st) => {
              const sel = paperStyle === st.id;
              return (
                <TouchableOpacity
                  key={st.id}
                  onPress={() => {
                    fireHaptic('Light');
                    onUpdateNote(note.id, { paper_style: st.id });
                  }}
                  style={[
                    styles.shapePill,
                    {
                      backgroundColor: sel ? ink : 'rgba(0,0,0,0.08)',
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 8.5,
                      fontWeight: '800',
                      color: sel ? meta.hex : ink,
                    }}
                  >
                    {st.short}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        <View {...resizeResponder.panHandlers} style={styles.resizeHandle}>
          <Ionicons name="resize-outline" size={14} color={ink} />
        </View>
      </View>

      {paperStyle === 'curled' ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: 0,
            height: 0,
            borderStyle: 'solid',
            borderRightWidth: 16,
            borderTopWidth: 16,
            borderRightColor: 'rgba(0,0,0,0.14)',
            borderTopColor: meta.fold,
          }}
        />
      ) : null}
    </Animated.View>
  );
}

export default function StickyNotesBoard({
  notes = [],
  theme,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onDragStart,
  onDragEnd,
  onOpenFullScreen,
}) {
  const [selectedColor, setSelectedColor] = useState(STICKY_PAPER_COLORS[0].hex);
  const [selectedStyle, setSelectedStyle] = useState('curled');
  const [selectedSizePreset, setSelectedSizePreset] = useState('small_2x2');
  const [isTearing, setIsTearing] = useState(false);
  const [stylePopupNote, setStylePopupNote] = useState(null);
  const [popupStyle, setPopupStyle] = useState({
    sizePreset: 'small_2x2',
    paperStyle: 'executive',
    roundness: 'rounded',
    color: STICKY_PAPER_COLORS[0].hex,
  });

  const activeSizeMeta =
    STICKY_SIZE_PRESETS.find((s) => s.id === selectedSizePreset) || STICKY_SIZE_PRESETS[0];

  const handleInstantCreate = async () => {
    fireHaptic('Light');
    try {
      await onCreateNote({
        content: '',
        color: selectedColor,
        paper_style: selectedStyle,
        font_size: activeSizeMeta.fontSize,
        font_style: 'handwritten',
        size_preset: activeSizeMeta.id,
        width: activeSizeMeta.id === 'small_2x2' ? 0 : activeSizeMeta.width,
        height: activeSizeMeta.height,
      });
      await refreshAllPinnedWidgetsFromDb();
    } catch {
      Alert.alert('Could not create note', 'Please try again.');
    }
  };

  const handlePinLatestNote = async () => {
    fireHaptic('Medium');
    if (notes[0]?.id) {
      await setSetting('pending_pin_sticky_note_id', String(notes[0].id));
      await onUpdateNote(notes[0].id, { is_pinned: 1 });
    }
    await refreshAllPinnedWidgetsFromDb();
    const res = await pinAndroidWidget('StickyNoteWidget');
    if (!res.pinned) {
      Alert.alert(
        'Pin Sticky Note Widget',
        "Long-press your phone's home screen → Widgets → AMG Focus Flow → 2×2 Sticky Note."
      );
    }
  };

  const activeMeta = getPaperColorMeta(selectedColor);
  const [peelY] = useState(() => new Animated.Value(0));
  const [peelRot] = useState(() => new Animated.Value(0));
  const [peelScale] = useState(() => new Animated.Value(1));
  const [peelOpacity] = useState(() => new Animated.Value(1));

  const hasDraggedNotes = notes.some(
    (n) => Math.abs(Number(n.pos_x) || 0) > 2 || Math.abs(Number(n.pos_y) || 0) > 2 || Number(n.width) > 0
  );

  const triggerTearOff = () => {
    if (isTearing) return;
    setIsTearing(true);
    fireHaptic('Medium');
    peelY.setValue(0);
    peelRot.setValue(0);
    peelScale.setValue(1);
    peelOpacity.setValue(1);

    Animated.sequence([
      Animated.parallel([
        Animated.timing(peelScale, {
          toValue: 1.06,
          duration: 140,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(peelRot, {
          toValue: -8,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(peelY, {
          toValue: 18,
          duration: 180,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(peelY, {
          toValue: 64,
          duration: 280,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(peelRot, {
          toValue: 4,
          duration: 280,
          useNativeDriver: true,
        }),
        Animated.timing(peelScale, {
          toValue: 0.96,
          duration: 280,
          useNativeDriver: true,
        }),
        Animated.timing(peelOpacity, {
          toValue: 0,
          duration: 280,
          useNativeDriver: true,
        }),
      ]),
    ]).start(async () => {
      try {
        await onCreateNote({
          content: '',
          color: selectedColor,
          paper_style: selectedStyle,
          font_size: activeSizeMeta.fontSize,
          font_style: 'handwritten',
          size_preset: activeSizeMeta.id,
          width: activeSizeMeta.id === 'small_2x2' ? 0 : activeSizeMeta.width,
          height: activeSizeMeta.height,
        });
        await refreshAllPinnedWidgetsFromDb();
      } catch {
        Alert.alert('Could not create note', 'Please try again.');
      }
      peelY.setValue(0);
      peelRot.setValue(0);
      peelScale.setValue(1);
      peelOpacity.setValue(1);
      setIsTearing(false);
    });
  };

  const padResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gs) =>
          gs.dy > 14 && Math.abs(gs.dy) > Math.abs(gs.dx),
        onPanResponderRelease: (_, gs) => {
          if (gs.dy > 24) triggerTearOff();
        },
      }),
    [selectedColor, selectedStyle, isTearing] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const moveNote = (idx, dir) => {
    const target = notes[idx + dir];
    const curr = notes[idx];
    if (!target || !curr) return;
    onUpdateNote(curr.id, { sort_order: target.sort_order });
    onUpdateNote(target.id, { sort_order: curr.sort_order });
  };

  const resetAllPositions = async () => {
    fireHaptic('Light');
    for (const n of notes) {
      if (Number(n.pos_x) !== 0 || Number(n.pos_y) !== 0 || Number(n.width) > 0) {
        await onUpdateNote(n.id, { pos_x: 0, pos_y: 0, width: 0, height: 116 });
      }
    }
  };

  const rotInterpolate = peelRot.interpolate({
    inputRange: [-10, 0, 10],
    outputRange: ['-10deg', '0deg', '10deg'],
  });

  return (
    <NeuCard theme={theme} style={{ marginBottom: 14, overflow: 'visible' }}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: theme.text }]}>Sticky Notes Pad</Text>
          <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
            Swipe down or tap + New · drag & resize corner
          </Text>
        </View>
        {hasDraggedNotes ? (
          <TouchableOpacity
            onPress={resetAllPositions}
            style={[styles.resetPill, { backgroundColor: theme.trackBg }]}
          >
            <Ionicons name="refresh" size={12} color={theme.accent} />
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.accent }}>
              Tidy
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Prominent Always-Visible + Add Sticky Note & Pin Sticky Note Buttons */}
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleInstantCreate}
          style={{
            flex: 1.15,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            paddingVertical: 9,
            borderRadius: 12,
            backgroundColor: theme.accent,
          }}
        >
          <Ionicons name="add-circle-outline" size={16} color="#FFFFFF" />
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' }}>
            + Add Sticky Note
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handlePinLatestNote}
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            paddingVertical: 9,
            borderRadius: 12,
            backgroundColor: theme.accentSoft,
            borderWidth: 1,
            borderColor: theme.accent,
          }}
        >
          <Ionicons name="pin" size={14} color={theme.accent} />
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.accent }}>
            Pin Sticky Note
          </Text>
        </TouchableOpacity>
      </View>

      {typeof onOpenFullScreen === 'function' ? (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onOpenFullScreen}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            paddingVertical: 7,
            borderRadius: 10,
            backgroundColor: theme.trackBg,
            marginBottom: 10,
          }}
        >
          <Ionicons name="expand-outline" size={13} color={theme.textMuted} />
          <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
            Open Full Sticky Notes Designer
          </Text>
        </TouchableOpacity>
      ) : null}

      {/* Explicit Sticky Note Size Controls (Small 2×2 / Medium 3×2 / Large 4×2) */}
      <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
        {STICKY_SIZE_PRESETS.map((sz) => {
          const sel = selectedSizePreset === sz.id;
          return (
            <TouchableOpacity
              key={sz.id}
              onPress={() => setSelectedSizePreset(sz.id)}
              style={{
                flex: 1,
                paddingVertical: 6,
                borderRadius: 10,
                alignItems: 'center',
                backgroundColor: sel ? theme.accent : theme.trackBg,
              }}
            >
              <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.textMuted }}>
                {sz.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Color selector strip */}
      <View style={styles.paletteRow}>
        {STICKY_PAPER_COLORS.map((c) => (
          <TouchableOpacity
            key={c.key}
            onPress={() => setSelectedColor(c.hex)}
            style={[
              styles.colorDot,
              {
                backgroundColor: c.hex,
                borderColor: selectedColor === c.hex ? theme.accent : 'rgba(0,0,0,0.12)',
              },
            ]}
          />
        ))}
      </View>

      {/* Default paper style selector for torn sheets */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {BOARD_PAPER_STYLES.map((st) => {
            const sel = selectedStyle === st.id;
            return (
              <TouchableOpacity
                key={st.id}
                onPress={() => setSelectedStyle(st.id)}
                style={[
                  styles.topStyleChip,
                  {
                    backgroundColor: sel ? theme.accent : theme.trackBg,
                  },
                ]}
              >
                <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.textMuted }}>
                  {st.short}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Realistic 3D-Layered Tear-Off Sticky Note Pad Stack */}
      <View style={styles.padStackWrap}>
        <View
          style={[
            styles.padBackLayer,
            { backgroundColor: activeMeta.edge, top: 10, left: 8, right: -4, opacity: 0.72 },
          ]}
        />
        <View
          style={[
            styles.padBackLayer,
            { backgroundColor: activeMeta.edge, top: 5, left: 4, right: 0, opacity: 0.88 },
          ]}
        />
        <Animated.View
          {...padResponder.panHandlers}
          style={[
            styles.padTopSheet,
            {
              backgroundColor: activeMeta.hex,
              borderRadius: selectedStyle === 'torn' ? 6 : selectedStyle === 'rounded' ? 22 : 12,
              opacity: isTearing ? peelOpacity : 1,
              transform: isTearing
                ? [{ translateY: peelY }, { rotateZ: rotInterpolate }, { scale: peelScale }]
                : [],
            },
          ]}
        >
          <View style={[styles.padAdhesive, { backgroundColor: activeMeta.edge }]} />
          <View style={styles.padContentRow}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: activeMeta.ink }}>
                {isTearing ? 'Peeling sheet...' : 'Fresh Sticky Sheet'}
              </Text>
              <Text style={{ fontSize: 10.5, color: activeMeta.ink, opacity: 0.72, marginTop: 1 }}>
                Swipe down or tap Tear Page
              </Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={triggerTearOff}
              style={[styles.tearBtn, { backgroundColor: activeMeta.ink }]}
            >
              <Ionicons name="add" size={14} color={activeMeta.hex} />
              <Text style={{ fontSize: 11, fontWeight: '800', color: activeMeta.hex }}>
                Tear Page
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>

      {notes.length === 0 ? (
        <View style={[styles.emptyPad, { backgroundColor: theme.trackBg }]}>
          <Ionicons name="document-text-outline" size={18} color={theme.textSoft} />
          <Text style={{ fontSize: 12, color: theme.textMuted }}>
            Tear a note off the pad above to stick, resize, and pin it.
          </Text>
        </View>
      ) : (
        <View style={styles.notesStack}>
          {notes.map((note, idx) => (
            <DraggableStickyNote
              key={note.id}
              note={note}
              idx={idx}
              total={notes.length}
              onUpdateNote={onUpdateNote}
              onDeleteNote={onDeleteNote}
              onMoveNote={moveNote}
              onOpenStylePopup={(target) => {
                setStylePopupNote(target);
                setPopupStyle({
                  sizePreset: target.size_preset || 'small_2x2',
                  paperStyle: target.paper_style || 'executive',
                  roundness: 'rounded',
                  color: target.color || STICKY_PAPER_COLORS[0].hex,
                  fontSize: target.font_size || 'medium',
                  width: target.width || 0,
                  height: target.height || 124,
                });
              }}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
            />
          ))}
        </View>
      )}

      <StickyStylePopup
        visible={Boolean(stylePopupNote)}
        onClose={() => setStylePopupNote(null)}
        styleValue={popupStyle}
        onChangeStyle={setPopupStyle}
        onPinToHome={async () => {
          const target = stylePopupNote;
          setStylePopupNote(null);
          if (target) {
            await onUpdateNote(target.id, {
              color: popupStyle.color,
              paper_style: popupStyle.paperStyle,
              size_preset: popupStyle.sizePreset,
              font_size: popupStyle.size || popupStyle.fontSize || 'medium',
              width: popupStyle.width,
              height: popupStyle.height,
              is_pinned: 1,
            });
            await setSetting('pending_pin_sticky_note_id', String(target.id));
            await setSetting('sticky_widget_style_json', JSON.stringify(popupStyle));
            await refreshAllPinnedWidgetsFromDb();
            const res = await pinAndroidWidget('StickyNoteWidget');
            if (!res.pinned) {
              Alert.alert(
                'Ready to Pin Note',
                "Long-press your phone's home screen → Widgets → AMG Focus Flow → 2×2 Sticky Note."
              );
            }
          }
        }}
        onDone={async () => {
          const target = stylePopupNote;
          setStylePopupNote(null);
          if (target) {
            await onUpdateNote(target.id, {
              color: popupStyle.color,
              paper_style: popupStyle.paperStyle,
              size_preset: popupStyle.sizePreset,
              font_size: popupStyle.size || popupStyle.fontSize || 'medium',
              width: popupStyle.width,
              height: popupStyle.height,
            });
            await setSetting('sticky_widget_style_json', JSON.stringify(popupStyle));
            await refreshAllPinnedWidgetsFromDb();
          }
        }}
        theme={theme}
        accent={theme.accent}
      />
    </NeuCard>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  title: { fontSize: 15, fontWeight: '800' },
  paletteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  colorDot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2 },
  topStyleChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  resetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  padStackWrap: {
    position: 'relative',
    marginBottom: 20,
    marginRight: 6,
  },
  padBackLayer: {
    position: 'absolute',
    bottom: -8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  padTopSheet: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  padAdhesive: {
    height: 10,
    width: '100%',
    opacity: 0.55,
  },
  padContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  tearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
  },
  emptyPad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
  },
  notesStack: { gap: 12, overflow: 'visible' },
  noteCard: {
    paddingHorizontal: 11,
    paddingBottom: 9,
    paddingTop: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.07)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
  },
  adhesiveStrip: {
    height: 5,
    width: 46,
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 5,
  },
  pushpinDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    alignSelf: 'center',
    marginBottom: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.65)',
  },
  noteTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  noteActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkBox: {
    width: 17,
    height: 17,
    borderRadius: 5,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dragHandle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.07)',
  },
  noteInput: {
    fontSize: 13,
    fontWeight: '600',
    textAlignVertical: 'top',
  },
  noteBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    gap: 8,
  },
  shapePill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  resizeHandle: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.08)',
  },
});
