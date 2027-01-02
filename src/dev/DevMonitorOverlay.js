/**
 * DevMonitorOverlay — draggable translucent dev panel (§3.4).
 * Tabs: Drag · Events · Health. Lazily required from App.js only when dev_monitor === '1'.
 */
import React, { useEffect, useState } from 'react';
import {
  Animated,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { devBus } from './devBus';
import { runHealthCheck } from './healthCheck';

const W = 240;
const H = 190;
const TABS = ['Drag', 'Events', 'Health'];
const CH_COLORS = {
  drag: '#38BDF8',
  grid: '#A78BFA',
  db: '#FBBF24',
  widget: '#34D399',
  notif: '#F472B6',
  sync: '#60A5FA',
  voice: '#FB923C',
};
const STATUS_COLORS = { PASS: '#34D399', WARN: '#FBBF24', FAIL: '#F87171' };

function colorFor(ch) {
  return CH_COLORS[String(ch).split('.')[0]] || '#E5E7EB';
}

function fmtTime(t) {
  const d = new Date(t);
  return `${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

function short(data) {
  try {
    const s = JSON.stringify(data);
    return s && s.length > 90 ? `${s.slice(0, 90)}…` : s || '';
  } catch {
    return '';
  }
}

export default function DevMonitorOverlay({ onClose }) {
  const [tab, setTab] = useState('Events');
  const [collapsed, setCollapsed] = useState(false);
  const [events, setEvents] = useState([]);
  const [health, setHealth] = useState([]);
  const [running, setRunning] = useState(false);
  const [pos] = useState(() => new Animated.ValueXY({ x: 12, y: 80 }));

  // Enable bus only while mounted.
  useEffect(() => {
    devBus.setEnabled(true);
    return () => devBus.setEnabled(false);
  }, []);

  // Batched refresh at max 10 fps, only while expanded.
  useEffect(() => {
    if (collapsed) return undefined;
    let lastLen = -1;
    let lastT = 0;
    const id = setInterval(() => {
      const snap = devBus.snapshot();
      const tail = snap[snap.length - 1];
      if (snap.length === lastLen && (tail?.t || 0) === lastT) return;
      lastLen = snap.length;
      lastT = tail?.t || 0;
      setEvents(snap);
    }, 100);
    return () => clearInterval(id);
  }, [collapsed]);

  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4,
      onPanResponderGrant: () => {
        pos.extractOffset();
      },
      onPanResponderMove: Animated.event([null, { dx: pos.x, dy: pos.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: () => {
        pos.flattenOffset();
      },
    })
  );

  const runAll = async () => {
    setRunning(true);
    setHealth([]);
    try {
      const res = await runHealthCheck();
      setHealth(res);
    } catch (err) {
      setHealth([{ status: 'FAIL', area: 'HC', detail: err?.message || String(err) }]);
    } finally {
      setRunning(false);
    }
  };

  const lastOf = (ch) => {
    for (let i = events.length - 1; i >= 0; i -= 1) {
      if (events[i].ch === ch) return events[i];
    }
    return null;
  };

  const renderDrag = () => {
    const move = lastOf('drag.move');
    const drop = lastOf('drag.drop');
    const grid = lastOf('grid.bounds');
    const d = move?.data || {};
    const b = d.bounds || {};
    const boxW = 90;
    const boxH = b.w && b.h ? Math.max(20, Math.min(70, (boxW * b.h) / b.w)) : 50;
    const dotX = b.w ? Math.max(0, Math.min(boxW - 6, (d.x / b.w) * boxW)) : 0;
    const dotY = b.h ? Math.max(0, Math.min(boxH - 6, (d.y / b.h) * boxH)) : 0;
    return (
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          {move ? (
            <>
              <Text style={styles.line}>id {String(d.id ?? '-')}</Text>
              <Text style={styles.line}>
                x {Math.round(d.x ?? 0)} y {Math.round(d.y ?? 0)}
              </Text>
              <Text style={styles.line}>
                col {d.col ?? '-'} row {d.row ?? '-'}
              </Text>
              <Text style={[styles.line, { color: d.inBounds === false ? '#F87171' : '#34D399' }]}>
                {d.inBounds === false ? 'OUT OF BOUNDS' : 'in bounds'}
              </Text>
            </>
          ) : (
            <Text style={styles.muted}>No drag.move yet</Text>
          )}
          {drop ? <Text style={styles.line}>drop {short(drop.data)}</Text> : null}
          {grid ? <Text style={styles.line}>grid {short(grid.data)}</Text> : null}
        </View>
        <View
          style={[
            styles.miniGrid,
            { width: boxW, height: boxH, borderColor: d.inBounds === false ? '#F87171' : '#64748B' },
          ]}
        >
          {move ? <View style={[styles.dot, { left: dotX, top: dotY }]} /> : null}
        </View>
      </View>
    );
  };

  const renderEvents = () => {
    const last = events.slice(-20).reverse();
    if (!last.length) return <Text style={styles.muted}>No events yet</Text>;
    return last.map((e, i) => (
      <Text key={`${e.t}-${i}`} style={styles.line} numberOfLines={2}>
        <Text style={styles.muted}>{fmtTime(e.t)} </Text>
        <Text style={{ color: colorFor(e.ch), fontWeight: '800' }}>{e.ch} </Text>
        {short(e.data)}
      </Text>
    ));
  };

  const renderHealth = () => (
    <View>
      <TouchableOpacity style={styles.runBtn} onPress={runAll} disabled={running}>
        <Text style={styles.runTxt}>{running ? 'Running…' : 'Run All Checks'}</Text>
      </TouchableOpacity>
      {health.map((r, i) => (
        <Text key={`${r.area}-${i}`} style={styles.line} numberOfLines={3}>
          <Text style={{ color: STATUS_COLORS[r.status] || '#E5E7EB', fontWeight: '800' }}>
            {r.status}{' '}
          </Text>
          <Text style={{ fontWeight: '700' }}>{r.area} </Text>
          {r.detail}
        </Text>
      ))}
    </View>
  );

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[
          styles.panel,
          collapsed ? styles.panelCollapsed : null,
          { transform: pos.getTranslateTransform() },
        ]}
      >
        <View style={styles.header} {...pan.panHandlers}>
          <Text style={styles.title}>DEV</Text>
          {!collapsed
            ? TABS.map((t) => (
                <TouchableOpacity key={t} onPress={() => setTab(t)} style={styles.tabBtn}>
                  <Text style={[styles.tabTxt, tab === t ? styles.tabActive : null]}>{t}</Text>
                </TouchableOpacity>
              ))
            : null}
          <View style={{ flex: 1 }} />
          <TouchableOpacity onPress={() => setCollapsed((c) => !c)} hitSlop={8}>
            <Text style={styles.icon}>{collapsed ? '▢' : '–'}</Text>
          </TouchableOpacity>
          {onClose ? (
            <TouchableOpacity onPress={onClose} hitSlop={8} style={{ marginLeft: 8 }}>
              <Text style={styles.icon}>✕</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        {!collapsed ? (
          <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 6 }}>
            {tab === 'Drag' ? renderDrag() : tab === 'Events' ? renderEvents() : renderHealth()}
          </ScrollView>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: W,
    height: H,
    borderRadius: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.35)',
    overflow: 'hidden',
    elevation: 30,
    zIndex: 9999,
  },
  panelCollapsed: { width: 110, height: 30 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    height: 30,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
  },
  title: { color: '#F97316', fontSize: 11, fontWeight: '900', marginRight: 6 },
  tabBtn: { paddingHorizontal: 5, paddingVertical: 4 },
  tabTxt: { color: '#94A3B8', fontSize: 10.5, fontWeight: '700' },
  tabActive: { color: '#F8FAFC', textDecorationLine: 'underline' },
  icon: { color: '#E2E8F0', fontSize: 13, fontWeight: '800' },
  body: { flex: 1, paddingHorizontal: 8, paddingTop: 4 },
  line: { color: '#E2E8F0', fontSize: 9.5, lineHeight: 13, fontFamily: 'monospace' },
  muted: { color: '#64748B', fontSize: 9.5 },
  miniGrid: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 4 },
  dot: { position: 'absolute', width: 6, height: 6, borderRadius: 3, backgroundColor: '#38BDF8' },
  runBtn: {
    backgroundColor: '#F97316',
    borderRadius: 8,
    paddingVertical: 6,
    alignItems: 'center',
    marginBottom: 6,
  },
  runTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
});
