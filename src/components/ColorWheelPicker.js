import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

function hslToHex(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;

  if (hue < 60) {
    r = c; g = x; b = 0;
  } else if (hue < 120) {
    r = x; g = c; b = 0;
  } else if (hue < 180) {
    r = 0; g = c; b = x;
  } else if (hue < 240) {
    r = 0; g = x; b = c;
  } else if (hue < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }

  const toHex = (v) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToHsl(hex) {
  if (!hex || !/^#[0-9A-Fa-f]{6}$/.test(hex.trim())) {
    return { h: 12, s: 95, l: 60 };
  }
  const clean = hex.trim().slice(1);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
        break;
      case g:
        h = ((b - r) / d + 2) * 60;
        break;
      default:
        h = ((r - g) / d + 4) * 60;
        break;
    }
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

const SEGMENTS = 72;

function ColorWheelBase({ size = 164, color = '#FF5A36', onColorChange, theme }) {
  const initial = useMemo(() => hexToHsl(color), []);
  const [hue, setHue] = useState(initial.h);
  const [sat, setSat] = useState(Math.max(25, initial.s));
  const [light, setLight] = useState(Math.max(45, Math.min(82, initial.l)));
  const [sliderW, setSliderW] = useState(190);

  const hueRef = useRef(hue);
  const satRef = useRef(sat);
  const lightRef = useRef(light);
  const sliderWRef = useRef(sliderW);
  const rafRef = useRef(null);

  hueRef.current = hue;
  satRef.current = sat;
  lightRef.current = light;
  sliderWRef.current = sliderW;

  const r = size / 2;
  const cx = r;
  const cy = r;
  const maxPickR = r - 10;

  const emitColor = (h, s, l) => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      onColorChange && onColorChange(hslToHex(h, s, l));
    });
  };

  // Build static 72-wedge hue wheel once per size
  const wedges = useMemo(() => {
    const out = [];
    const step = (Math.PI * 2) / SEGMENTS;
    for (let i = 0; i < SEGMENTS; i += 1) {
      const a0 = i * step - Math.PI / 2;
      const a1 = (i + 1) * step - Math.PI / 2 + 0.012; // tiny overlap hides seams
      const x0 = cx + r * Math.cos(a0);
      const y0 = cy + r * Math.sin(a0);
      const x1 = cx + r * Math.cos(a1);
      const y1 = cy + r * Math.sin(a1);
      const deg = (i * 360) / SEGMENTS;
      out.push({
        key: i,
        d: `M ${cx} ${cy} L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`,
        fill: hslToHex(deg, 100, 52),
      });
    }
    return out;
  }, [size, cx, cy, r]);

  const handleWheelPoint = (lx, ly) => {
    const dx = lx - cx;
    const dy = ly - cy;
    const dist = Math.min(maxPickR, Math.sqrt(dx * dx + dy * dy));
    let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (angleDeg < 0) angleDeg += 360;
    const nextSat = Math.round((dist / maxPickR) * 100);
    const nextHue = Math.round(angleDeg);
    setHue(nextHue);
    setSat(nextSat);
    emitColor(nextHue, nextSat, lightRef.current);
  };

  const wheelResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => handleWheelPoint(e.nativeEvent.locationX, e.nativeEvent.locationY),
        onPanResponderMove: (e) => handleWheelPoint(e.nativeEvent.locationX, e.nativeEvent.locationY),
      }),
    [size]
  );

  const handleLightX = (lx) => {
    const ratio = Math.max(0, Math.min(1, lx / Math.max(1, sliderWRef.current)));
    // Range 45% (vivid rich) -> 82% (soft ultra-light pastel)
    const nextLight = Math.round(45 + ratio * 37);
    setLight(nextLight);
    emitColor(hueRef.current, satRef.current, nextLight);
  };

  const lightResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => handleLightX(e.nativeEvent.locationX),
        onPanResponderMove: (e) => handleLightX(e.nativeEvent.locationX),
      }),
    []
  );

  const liveHex = hslToHex(hue, sat, light);
  const thumbAngle = ((hue - 90) * Math.PI) / 180;
  const thumbDist = (sat / 100) * maxPickR;
  const thumbX = cx + thumbDist * Math.cos(thumbAngle);
  const thumbY = cy + thumbDist * Math.sin(thumbAngle);
  const lightRatio = Math.max(0, Math.min(1, (light - 45) / 37));

  return (
    <View style={styles.root}>
      <View style={styles.wheelRow}>
        <View style={{ width: size, height: size }} {...wheelResponder.panHandlers}>
          <Svg width={size} height={size}>
            <Defs>
              <RadialGradient id="satWash" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            {wedges.map((w) => (
              <Path key={w.key} d={w.d} fill={w.fill} />
            ))}
            <Circle cx={cx} cy={cy} r={r} fill="url(#satWash)" />
            <Circle
              cx={cx}
              cy={cy}
              r={r - 1}
              fill="none"
              stroke={theme.isDark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.12)'}
              strokeWidth="1.5"
            />
          </Svg>
          <View
            pointerEvents="none"
            style={[
              styles.wheelThumb,
              {
                left: thumbX - 12,
                top: thumbY - 12,
                backgroundColor: liveHex,
                borderColor: '#FFFFFF',
              },
            ]}
          />
        </View>

        <View style={styles.readoutCol}>
          <View
            style={[
              styles.previewSwatch,
              {
                backgroundColor: liveHex,
                borderColor: theme.isDark ? 'rgba(255,255,255,0.25)' : 'rgba(15,23,42,0.12)',
              },
            ]}
          />
          <Text style={[styles.hexText, { color: theme.text }]}>{liveHex}</Text>
          <Text style={[styles.hintText, { color: theme.textMuted }]}>
            Drag wheel to blend any accent
          </Text>
        </View>
      </View>

      {/* Brightness / Pastel Lightness Slider */}
      <View style={styles.sliderBlock}>
        <View style={styles.sliderLabels}>
          <Text style={[styles.sliderTitle, { color: theme.textMuted }]}>Vivid</Text>
          <Text style={[styles.sliderTitle, { color: theme.text, fontWeight: '800' }]}>
            Pastel Lightness ({light}%)
          </Text>
          <Text style={[styles.sliderTitle, { color: theme.textMuted }]}>Airy</Text>
        </View>
        <View
          style={styles.sliderTouch}
          onLayout={(e) => setSliderW(e.nativeEvent.layout.width)}
          {...lightResponder.panHandlers}
        >
          <Svg width={Math.max(40, sliderW)} height={14}>
            <Defs>
              <LinearGradient id="pastelGrad" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0%" stopColor={hslToHex(hue, sat, 45)} />
                <Stop offset="50%" stopColor={hslToHex(hue, sat, 64)} />
                <Stop offset="100%" stopColor={hslToHex(hue, sat, 82)} />
              </LinearGradient>
            </Defs>
            <Rect
              x="0"
              y="0"
              width={Math.max(40, sliderW)}
              height="14"
              rx="7"
              fill="url(#pastelGrad)"
            />
          </Svg>
          <View
            pointerEvents="none"
            style={[
              styles.sliderThumb,
              {
                left: Math.max(0, Math.min(sliderW - 22, lightRatio * sliderW - 11)),
                backgroundColor: liveHex,
                borderColor: '#FFFFFF',
              },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

const ColorWheelPicker = React.memo(ColorWheelBase);
export default ColorWheelPicker;

const styles = StyleSheet.create({
  root: {
    marginTop: 8,
    gap: 10,
  },
  wheelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  wheelThumb: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 3,
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  readoutCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  previewSwatch: {
    width: 52,
    height: 52,
    borderRadius: 18,
    borderWidth: 2,
  },
  hexText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  hintText: {
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 15,
  },
  sliderBlock: {
    gap: 4,
  },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sliderTitle: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  sliderTouch: {
    height: 24,
    justifyContent: 'center',
    position: 'relative',
  },
  sliderThumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2.5,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
  },
});
