/**
 * CanvasBoard — interactive Canva-style drag surface for Widget Studio V2.
 * Features: per-size grid snapping, bounds clamping, drag-off-canvas removal,
 * devBus telemetry (drag.move / drag.drop / grid.bounds), and monitor grid-bounds flash.
 */
import React, { useMemo, useState } from 'react';
import {
  ImageBackground,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, G } from 'react-native-svg';

import CompanionMascot from '../../components/CompanionMascot';
import { devBus } from '../../dev/devBus';
import { cellToPx, evaluateDragPoint, getGridMetrics } from './gridMath';
import { WIDGET_SIZE_LIST, computeSafeCornerPadding } from './widgetSizeSpecs';

let dragRafPending = false;
let pendingDragPayload = null;
function emitDragMoveThrottled(payload) {
  pendingDragPayload = payload;
  if (dragRafPending) return;
  dragRafPending = true;
  requestAnimationFrame(() => {
    dragRafPending = false;
    if (pendingDragPayload) {
      devBus.emit('drag.move', pendingDragPayload);
    }
  });
}

function MiniRing({ ratio = 0.5, color = '#FF5A36', track = '#DCE2EC', text = '#0F172A', size = 34 }) {
  const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
  const pct = Math.round(clamped * 100);
  const stroke = 4.5;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circ} ${circ}`}
            strokeDashoffset={circ * (1 - clamped)}
            fill="none"
          />
        </G>
      </Svg>
      <Text style={{ position: 'absolute', fontSize: 8, fontWeight: '800', color: text }}>{pct}%</Text>
    </View>
  );
}

function DraggableGridNode({
  elKey,
  cell,
  metrics,
  editable = false,
  selected = false,
  accent = '#FF5A36',
  onSelect,
  onMoveEnd,
  onRemove,
  onBoundsChange,
  children,
}) {
  const [dragging, setDragging] = useState(false);
  const [delta, setDelta] = useState({ dx: 0, dy: 0 });
  const [itemSize, setItemSize] = useState({ w: 64, h: 28 });
  const [oob, setOob] = useState(false);

  const origin = cellToPx(cell?.col ?? 0, cell?.row ?? 0, metrics);
  const maxX = Math.max(metrics.pad, metrics.canvasW - metrics.pad - Math.min(itemSize.w, metrics.innerW * 0.7));
  const maxY = Math.max(metrics.pad, metrics.canvasH - metrics.pad - Math.min(itemSize.h, metrics.innerH * 0.6));
  const baseLeft = Math.max(metrics.pad, Math.min(maxX, origin.x));
  const baseTop = Math.max(metrics.pad, Math.min(maxY, origin.y));

  const responder = useMemo(
    () => {
      if (!editable) return null;
      return PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gs) => Math.abs(gs.dx) > 4 || Math.abs(gs.dy) > 4,
        onPanResponderGrant: () => {
          setDragging(true);
          setOob(false);
        },
        onPanResponderMove: (_, gs) => {
          setDelta({ dx: gs.dx, dy: gs.dy });
          const rawX = baseLeft + gs.dx;
          const rawY = baseTop + gs.dy;
          const ev = evaluateDragPoint(rawX, rawY, metrics, itemSize.w, itemSize.h);
          setOob(!ev.inBounds || ev.shouldRemove);
          onBoundsChange?.(ev.inBounds && !ev.shouldRemove);
          emitDragMoveThrottled({
            id: elKey,
            x: Math.round(rawX),
            y: Math.round(rawY),
            col: ev.col,
            row: ev.row,
            bounds: { w: Math.round(metrics.canvasW), h: Math.round(metrics.canvasH) },
            inBounds: ev.inBounds && !ev.shouldRemove,
          });
        },
        onPanResponderRelease: (_, gs) => {
          setDragging(false);
          setDelta({ dx: 0, dy: 0 });
          setOob(false);
          onBoundsChange?.(true);
          if (Math.abs(gs.dx) < 5 && Math.abs(gs.dy) < 5) {
            onSelect?.(elKey);
            return;
          }
          const rawX = baseLeft + gs.dx;
          const rawY = baseTop + gs.dy;
          const ev = evaluateDragPoint(rawX, rawY, metrics, itemSize.w, itemSize.h);
          if (ev.shouldRemove) {
            devBus.emit('drag.drop', { id: elKey, col: ev.col, row: ev.row, removed: true });
            onRemove?.(elKey);
            return;
          }
          devBus.emit('drag.drop', { id: elKey, col: ev.col, row: ev.row, removed: false });
          onMoveEnd?.(elKey, { col: ev.col, row: ev.row, x: ev.rx, y: ev.ry });
        },
        onPanResponderTerminate: () => {
          setDragging(false);
          setDelta({ dx: 0, dy: 0 });
          setOob(false);
          onBoundsChange?.(true);
        },
      });
    },
    [editable, elKey, baseLeft, baseTop, metrics, itemSize.w, itemSize.h, onSelect, onMoveEnd, onRemove, onBoundsChange]
  );

  return (
    <View
      {...(editable && responder ? responder.panHandlers : {})}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (Math.abs(width - itemSize.w) > 2 || Math.abs(height - itemSize.h) > 2) {
          setItemSize({ w: width, h: height });
        }
      }}
      style={[
        {
          position: 'absolute',
          left: Math.round(baseLeft + (editable ? delta.dx : 0)),
          top: Math.round(baseTop + (editable ? delta.dy : 0)),
          zIndex: dragging ? 40 : selected ? 25 : 10,
          opacity: oob ? 0.55 : dragging ? 0.9 : 1,
          transform: [{ scale: dragging ? 1.05 : 1 }],
        },
        editable && selected
          ? {
              borderRadius: 12,
              borderWidth: 1.5,
              borderColor: accent,
              padding: 1,
            }
          : null,
      ]}
    >
      {children}
    </View>
  );
}

const ELEMENT_LABELS = {
  showTimer: 'Clock',
  showVoiceMic: 'Voice Mic',
  showRing: 'Progress Ring',
  showTasks: 'Tasks',
  showSmiley: 'Companion',
  showStickyNote: 'Sticky Note',
  showWishes: 'Wishes',
};

function renderElIcon(iconOverrides, elKey, fallbackIon, size, color) {
  const ov = iconOverrides?.[elKey];
  if (ov?.type === 'emoji' && ov.value) {
    return <Text style={{ fontSize: size }}>{ov.value}</Text>;
  }
  const ionName = ov?.type === 'ion' && ov.value ? ov.value : fallbackIon;
  return <Ionicons name={ionName} size={size} color={color} />;
}

export default function CanvasBoard({
  editable = false,
  selectedElement = null,
  onSelectElement,
  iconOverrides = {},
  onOpenElementIcon,
  onOpenElementColor,
  onRemoveSelected,
  sizeSpec,
  onSelectSize,
  theme,
  palette,
  accent,
  radiusVal,
  usePhoto,
  bgPhotoUri,
  bgOverlayMode,
  bgOverlayOpacity,
  cells,
  isElementOn,
  onMoveElement,
  onRemoveElement,
  activeTimer,
  activeTaskLabel,
  primaryProg,
  wishLine,
  companionId,
  previewMood,
  onCycleMood,
  stickyStyle,
}) {
  const [canvasDims, setCanvasDims] = useState({
    w: sizeSpec.dims.width,
    h: sizeSpec.previewHeight,
  });
  const [dragInBounds, setDragInBounds] = useState(true);

  const metrics = useMemo(
    () => getGridMetrics(sizeSpec.id, canvasDims.w, canvasDims.h),
    [sizeSpec.id, canvasDims.w, canvasDims.h]
  );

  const monitorOn = devBus.isEnabled();
  const safePad = computeSafeCornerPadding(radiusVal, sizeSpec.padding);

  const handleLayout = (e) => {
    const w = Math.round(e.nativeEvent.layout.width);
    const h = Math.round(e.nativeEvent.layout.height);
    if (w > 0 && h > 0) {
      setCanvasDims({ w, h });
      const next = getGridMetrics(sizeSpec.id, w, h);
      devBus.emit('grid.bounds', {
        size: sizeSpec.id,
        cols: next.cols,
        rows: next.rows,
        cellPx: { w: Math.round(next.cellW), h: Math.round(next.cellH) },
      });
    }
  };

  return (
    <View
      style={[
        styles.stage,
        {
          backgroundColor: theme.isDark ? '#0B1120' : '#CBD5E1',
          borderColor: theme.accentBorder,
        },
      ]}
    >
      <View style={styles.sizeRow}>
        {WIDGET_SIZE_LIST.map((s) => {
          const sel = sizeSpec.id === s.id;
          return (
            <TouchableOpacity
              key={s.id}
              onPress={() => onSelectSize(s)}
              style={[
                styles.sizeChip,
                { backgroundColor: sel ? accent : 'rgba(255,255,255,0.22)' },
              ]}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: '800',
                  color: sel ? '#FFFFFF' : theme.isDark ? '#E2E8F0' : '#0F172A',
                }}
              >
                {s.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View
        onLayout={handleLayout}
        style={{
          width: sizeSpec.id === '2x2' ? 196 : '100%',
          height: sizeSpec.previewHeight,
          alignSelf: 'center',
          borderRadius: radiusVal,
          overflow: 'hidden',
          borderWidth: monitorOn ? 2 : 1,
          borderColor: monitorOn ? (dragInBounds ? '#38BDF8' : '#EF4444') : palette.border,
          backgroundColor: palette.bg,
        }}
      >
        {usePhoto ? (
          <ImageBackground
            source={{ uri: bgPhotoUri }}
            style={StyleSheet.absoluteFill}
            imageStyle={{ borderRadius: radiusVal }}
          >
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor:
                    bgOverlayMode === 'light'
                      ? `rgba(255,255,255,${bgOverlayOpacity})`
                      : `rgba(15,23,42,${bgOverlayOpacity})`,
                },
              ]}
            />
          </ImageBackground>
        ) : null}

        {/* Per-size grid guide lines — shown ONLY in Customize (editable) mode */}
        {editable ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {Array.from({ length: Math.max(0, metrics.rows - 1) }).map((_, idx) => (
              <View
                key={`h-${idx}`}
                style={[
                  styles.gridLineH,
                  {
                    top: Math.round(metrics.pad + (idx + 1) * metrics.cellH),
                    borderColor: monitorOn ? (dragInBounds ? '#38BDF8' : '#EF4444') : palette.border,
                  },
                ]}
              />
            ))}
            {Array.from({ length: Math.max(0, metrics.cols - 1) }).map((_, idx) => (
              <View
                key={`v-${idx}`}
                style={[
                  styles.gridLineV,
                  {
                    left: Math.round(metrics.pad + (idx + 1) * metrics.cellW),
                    borderColor: monitorOn ? (dragInBounds ? '#38BDF8' : '#EF4444') : palette.border,
                  },
                ]}
              />
            ))}
          </View>
        ) : null}

        {sizeSpec.id === '2x1' ? (
          <View
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: sizeSpec.padding + 4,
              paddingVertical: sizeSpec.padding,
              gap: 6,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '800', color: palette.textMain }}>
                {activeTaskLabel}
              </Text>
              <Text numberOfLines={1} style={{ fontSize: 9.5, fontWeight: '700', color: accent }}>
                {activeTimer ? 'Active' : `${primaryProg.loggedHours}h · Ready`}
              </Text>
            </View>
            {isElementOn('showVoiceMic') ? (
              <TouchableOpacity
                disabled={!editable}
                onPress={() => onSelectElement?.('showVoiceMic')}
                style={[
                  styles.pillCircle,
                  {
                    width: sizeSpec.actionBtnDp,
                    height: sizeSpec.actionBtnDp,
                    borderRadius: Math.round(sizeSpec.actionBtnDp / 2),
                    backgroundColor: palette.cardBg,
                    borderColor: editable && selectedElement === 'showVoiceMic' ? accent : palette.border,
                  },
                ]}
              >
                {renderElIcon(iconOverrides, 'showVoiceMic', 'mic-outline', sizeSpec.iconDp - 2, accent)}
              </TouchableOpacity>
            ) : null}
            <View
              style={[
                styles.pillCircle,
                {
                  width: sizeSpec.actionBtnDp,
                  height: sizeSpec.actionBtnDp,
                  borderRadius: Math.round(sizeSpec.actionBtnDp / 2),
                  backgroundColor: accent,
                  borderColor: accent,
                },
              ]}
            >
              <Ionicons name={activeTimer ? 'pause' : 'play'} size={sizeSpec.iconDp - 3} color="#FFFFFF" />
            </View>
            <View
              style={[
                styles.pillCircle,
                {
                  width: sizeSpec.actionBtnDp,
                  height: sizeSpec.actionBtnDp,
                  borderRadius: Math.round(sizeSpec.actionBtnDp / 2),
                  backgroundColor: palette.cardBg,
                  borderColor: palette.border,
                },
              ]}
            >
              <Ionicons name="add" size={sizeSpec.iconDp - 1} color={palette.textMain} />
            </View>
          </View>
        ) : (
          <>
            {isElementOn('showTimer') ? (
              <DraggableGridNode
                elKey="showTimer"
                cell={cells.showTimer}
                metrics={metrics}
                editable={editable}
                selected={selectedElement === 'showTimer'}
                accent={accent}
                onSelect={onSelectElement}
                onMoveEnd={onMoveElement}
                onRemove={onRemoveElement}
                onBoundsChange={setDragInBounds}
              >
                <View style={[styles.chip, { backgroundColor: palette.cardBg, borderColor: palette.border }]}>
                  {renderElIcon(iconOverrides, 'showTimer', 'time-outline', 12, accent)}
                  <Text style={{ fontSize: 10, fontWeight: '800', color: palette.textMain }}>
                    {activeTimer ? '01:12' : 'Ready'}
                  </Text>
                </View>
              </DraggableGridNode>
            ) : null}

            {isElementOn('showVoiceMic') ? (
              <DraggableGridNode
                elKey="showVoiceMic"
                cell={cells.showVoiceMic}
                metrics={metrics}
                editable={editable}
                selected={selectedElement === 'showVoiceMic'}
                accent={accent}
                onSelect={onSelectElement}
                onMoveEnd={onMoveElement}
                onRemove={onRemoveElement}
                onBoundsChange={setDragInBounds}
              >
                <View style={[styles.chip, { backgroundColor: accent, borderColor: accent }]}>
                  {renderElIcon(iconOverrides, 'showVoiceMic', 'mic', 12, '#FFFFFF')}
                  <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#FFFFFF' }}>Mic</Text>
                </View>
              </DraggableGridNode>
            ) : null}

            {isElementOn('showRing') ? (
              <DraggableGridNode
                elKey="showRing"
                cell={cells.showRing}
                metrics={metrics}
                editable={editable}
                selected={selectedElement === 'showRing'}
                accent={accent}
                onSelect={onSelectElement}
                onMoveEnd={onMoveElement}
                onRemove={onRemoveElement}
                onBoundsChange={setDragInBounds}
              >
                <View style={[styles.chip, { backgroundColor: palette.cardBg, borderColor: palette.border, padding: 4 }]}>
                  <MiniRing ratio={primaryProg.ratio} color={accent} text={palette.textMain} size={32} />
                </View>
              </DraggableGridNode>
            ) : null}

            {isElementOn('showTasks') ? (
              <DraggableGridNode
                elKey="showTasks"
                cell={cells.showTasks}
                metrics={metrics}
                editable={editable}
                selected={selectedElement === 'showTasks'}
                accent={accent}
                onSelect={onSelectElement}
                onMoveEnd={onMoveElement}
                onRemove={onRemoveElement}
                onBoundsChange={setDragInBounds}
              >
                <View style={[styles.chip, { backgroundColor: palette.cardBg, borderColor: palette.border, maxWidth: 156 }]}>
                  {iconOverrides?.showTasks ? (
                    renderElIcon(iconOverrides, 'showTasks', 'checkbox-outline', 11, accent)
                  ) : (
                    <Text style={{ fontSize: 9, fontWeight: '800', color: '#EF4444' }}>✕</Text>
                  )}
                  <Text numberOfLines={1} style={{ fontSize: 9.5, fontWeight: '700', color: palette.textMain, flexShrink: 1 }}>
                    {activeTaskLabel}
                  </Text>
                  <Text style={{ fontSize: 9, fontWeight: '800', color: '#10B981' }}>✓</Text>
                </View>
              </DraggableGridNode>
            ) : null}

            {isElementOn('showSmiley') ? (
              <DraggableGridNode
                elKey="showSmiley"
                cell={cells.showSmiley}
                metrics={metrics}
                editable={editable}
                selected={selectedElement === 'showSmiley'}
                accent={accent}
                onSelect={onSelectElement}
                onMoveEnd={onMoveElement}
                onRemove={onRemoveElement}
                onBoundsChange={setDragInBounds}
              >
                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={!editable}
                  onPress={() => {
                    onSelectElement?.('showSmiley');
                    onCycleMood?.();
                  }}
                  style={[styles.chip, { backgroundColor: palette.cardBg, borderColor: palette.border, padding: 3 }]}
                >
                  <CompanionMascot companionId={companionId} mood={previewMood} accent={accent} size={32} />
                </TouchableOpacity>
              </DraggableGridNode>
            ) : null}

            {isElementOn('showStickyNote') ? (
              <DraggableGridNode
                elKey="showStickyNote"
                cell={cells.showStickyNote}
                metrics={metrics}
                editable={editable}
                selected={selectedElement === 'showStickyNote'}
                accent={accent}
                onSelect={onSelectElement}
                onMoveEnd={onMoveElement}
                onRemove={onRemoveElement}
                onBoundsChange={setDragInBounds}
              >
                <View
                  style={[
                    styles.chip,
                    { backgroundColor: stickyStyle.color || '#FEF3C7', borderColor: '#D9770666' },
                  ]}
                >
                  {renderElIcon(iconOverrides, 'showStickyNote', 'document-text-outline', 11, '#92400E')}
                  <Text numberOfLines={1} style={{ fontSize: 9, fontWeight: '800', color: '#422006' }}>
                    Sticky Note
                  </Text>
                </View>
              </DraggableGridNode>
            ) : null}

            {isElementOn('showWishes') ? (
              <DraggableGridNode
                elKey="showWishes"
                cell={cells.showWishes}
                metrics={metrics}
                editable={editable}
                selected={selectedElement === 'showWishes'}
                accent={accent}
                onSelect={onSelectElement}
                onMoveEnd={onMoveElement}
                onRemove={onRemoveElement}
                onBoundsChange={setDragInBounds}
              >
                <View
                  style={{
                    maxWidth: Math.max(160, canvasDims.w - safePad * 2 - 8),
                    minHeight: sizeSpec.wishBanner?.minHeight || 26,
                    backgroundColor: palette.tickerBg,
                    borderColor: palette.border,
                    borderWidth: 1,
                    borderRadius: sizeSpec.wishBanner?.borderRadius || 10,
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  {iconOverrides?.showWishes
                    ? renderElIcon(iconOverrides, 'showWishes', 'sparkles-outline', 11, palette.tickerText)
                    : null}
                  <Text numberOfLines={2} style={{ fontSize: 9, fontWeight: '800', color: palette.tickerText, flexShrink: 1 }}>
                    {wishLine}
                  </Text>
                </View>
              </DraggableGridNode>
            ) : null}
          </>
        )}
      </View>

      {editable && selectedElement ? (
        <View style={styles.selectedBar}>
          <Text style={{ fontSize: 10, fontWeight: '800', color: theme.isDark ? '#E2E8F0' : '#0F172A', marginRight: 2 }}>
            {ELEMENT_LABELS[selectedElement] || 'Element'}:
          </Text>
          <TouchableOpacity
            onPress={() => onOpenElementIcon?.(selectedElement)}
            style={[styles.selChip, { backgroundColor: accent, borderColor: accent }]}
          >
            <Ionicons name="sparkles-outline" size={11} color="#FFFFFF" />
            <Text style={{ fontSize: 10, fontWeight: '800', color: '#FFFFFF' }}>Icon</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => onOpenElementColor?.(selectedElement)}
            style={[styles.selChip, { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }]}
          >
            <Ionicons name="color-palette-outline" size={11} color={accent} />
            <Text style={{ fontSize: 10, fontWeight: '800', color: theme.text }}>Color</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => onRemoveSelected?.(selectedElement)}
            style={[styles.selChip, { backgroundColor: theme.surfaceElevated, borderColor: '#EF444466' }]}
          >
            <Ionicons name="close-circle-outline" size={11} color="#EF4444" />
            <Text style={{ fontSize: 10, fontWeight: '800', color: '#EF4444' }}>Remove</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <Text
        style={{
          fontSize: 9.5,
          fontWeight: '700',
          color: theme.isDark ? '#94A3B8' : '#334155',
          marginTop: 5,
          textAlign: 'center',
        }}
      >
        {editable
          ? `Grid ${metrics.cols}×${metrics.rows} · Tap element for Icon/Color · Drag off to remove`
          : 'Pre-arranged layout · Tap Customize to drag, pick icons & edit style'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { marginHorizontal: 14, borderRadius: 20, padding: 10, borderWidth: 1 },
  sizeRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 8, flexWrap: 'wrap' },
  sizeChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  gridLineH: { position: 'absolute', left: 0, right: 0, borderTopWidth: 0.7, borderStyle: 'dashed', opacity: 0.45 },
  gridLineV: { position: 'absolute', top: 0, bottom: 0, borderLeftWidth: 0.7, borderStyle: 'dashed', opacity: 0.45 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 10, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 5 },
  pillCircle: { borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  selectedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
    flexWrap: 'wrap',
  },
  selChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
});
