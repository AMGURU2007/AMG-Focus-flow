import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

function DonutChartBase({
  segments = [],
  size = 128,
  strokeWidth = 16,
  centerValue = '0h',
  centerLabel = 'Spent',
  theme,
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  const validSegments = (segments || []).filter((s) => Number(s.value) > 0);
  const total = validSegments.reduce((acc, s) => acc + Number(s.value), 0);

  let cumulativeOffset = 0;
  const gapPx = validSegments.length > 1 ? 6 : 0;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <G rotation="-90" origin={`${center}, ${center}`}>
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={theme.trackBg}
            strokeWidth={strokeWidth}
            fill="none"
          />
          {total > 0
            ? validSegments.map((seg, idx) => {
                const ratio = Number(seg.value) / total;
                const rawLength = ratio * circumference;
                const dashLength = Math.max(2, rawLength - gapPx);
                const strokeDasharray = `${dashLength} ${circumference}`;
                const strokeDashoffset = -cumulativeOffset;
                cumulativeOffset += rawLength;

                return (
                  <Circle
                    key={seg.key || `seg-${idx}`}
                    cx={center}
                    cy={center}
                    r={radius}
                    stroke={seg.color || theme.accent}
                    strokeWidth={strokeWidth - 2}
                    strokeLinecap="round"
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    fill="none"
                  />
                );
              })
            : null}
        </G>
      </Svg>
      <View style={styles.centerText}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.valueText, { color: theme.text, fontSize: size > 110 ? 20 : 15 }]}
        >
          {centerValue}
        </Text>
        {centerLabel ? (
          <Text numberOfLines={1} style={[styles.labelText, { color: theme.textMuted }]}>
            {centerLabel}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const DonutChart = React.memo(DonutChartBase);
export default DonutChart;

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerText: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  valueText: {
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  labelText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
});
