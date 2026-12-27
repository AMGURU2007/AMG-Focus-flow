import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

function LiquidBarChartBase({
  data = [],
  height = 148,
  goalRatio = 0.78,
  theme,
  highlightToday = true,
}) {
  const [width, setWidth] = useState(290);
  const safeData =
    data.length > 0
      ? data
      : ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label) => ({
          label,
          minutes: 0,
          fillRatio: 0,
          isToday: false,
        }));

  const count = safeData.length;
  const topPad = 14;
  const bottomPad = 26;
  const trackHeight = Math.max(40, height - topPad - bottomPad);
  const barWidth = Math.min(28, Math.max(16, (width - 24) / (count * 1.95)));
  const slotWidth = width / count;

  // Goal dashed line sits at ~78% of track height so bars can exceed goal gracefully
  const clampedGoal = Math.min(0.88, Math.max(0.45, goalRatio));
  const goalY = topPad + trackHeight * (1 - clampedGoal);

  const stops = theme.liquidStops || ['#FF9270', '#FF5A36', '#E64422'];
  const gradientId = `liquidAccent-${theme.colorThemeKey || 'coral'}`;

  return (
    <View
      style={styles.wrapper}
      onLayout={(e) => {
        const nextWidth = Math.floor(e.nativeEvent.layout.width);
        if (nextWidth > 40 && nextWidth !== width) {
          setWidth(nextWidth);
        }
      }}
    >
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={stops[0]} stopOpacity="1" />
            <Stop offset="45%" stopColor={stops[1]} stopOpacity="1" />
            <Stop offset="100%" stopColor={stops[2]} stopOpacity="1" />
          </LinearGradient>
          <LinearGradient id="liquidGloss" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
            <Stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.08" />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>
        </Defs>

        {safeData.map((item, idx) => {
          const cx = slotWidth * idx + slotWidth / 2;
          const x = cx - barWidth / 2;
          const ratio = Math.max(0, Math.min(1, Number(item.fillRatio || 0)));
          const actualFillH =
            ratio <= 0
              ? 0
              : Math.min(
                  trackHeight,
                  Math.max(barWidth * 0.7, trackHeight * Math.min(1.18, ratio) * clampedGoal)
                );
          const fillY = topPad + trackHeight - actualFillH;

          return (
            <React.Fragment key={`${item.label}-${idx}`}>
              {/* Recessed Capsule Track */}
              <Rect
                x={x}
                y={topPad}
                width={barWidth}
                height={trackHeight}
                rx={barWidth / 2}
                ry={barWidth / 2}
                fill={theme.trackBg}
                stroke={theme.isDark ? theme.border : theme.shadow}
                strokeWidth="1"
              />
              {/* Inner highlight edge */}
              <Rect
                x={x + 1}
                y={topPad + 1}
                width={barWidth - 2}
                height={trackHeight - 2}
                rx={(barWidth - 2) / 2}
                ry={(barWidth - 2) / 2}
                fill="none"
                stroke={theme.highlight}
                strokeOpacity={theme.isDark ? 0.25 : 0.65}
                strokeWidth="0.8"
              />
              {/* Glossy Coral Liquid Bar */}
              {actualFillH > 0 ? (
                <>
                  <Rect
                    x={x + 1.5}
                    y={fillY + 1}
                    width={barWidth - 3}
                    height={Math.max(8, actualFillH - 2)}
                    rx={(barWidth - 3) / 2}
                    ry={(barWidth - 3) / 2}
                    fill={`url(#${gradientId})`}
                  />
                  {/* Specular highlight strip */}
                  <Rect
                    x={x + 4}
                    y={fillY + 4}
                    width={Math.max(3, (barWidth - 8) * 0.45)}
                    height={Math.max(4, actualFillH - 10)}
                    rx={3}
                    ry={3}
                    fill="url(#liquidGloss)"
                  />
                </>
              ) : null}
              <SvgText
                x={cx}
                y={height - 6}
                fontSize="12"
                fontWeight={highlightToday && item.isToday ? '800' : '600'}
                fill={highlightToday && item.isToday ? theme.accent : theme.textMuted}
                textAnchor="middle"
              >
                {item.label}
              </SvgText>
            </React.Fragment>
          );
        })}

        {/* Dashed Daily Goal Line drawn on top so it reads clearly across capsules */}
        <Line
          x1={8}
          y1={goalY}
          x2={width - 8}
          y2={goalY}
          stroke={theme.isDark ? '#94A3B8' : '#A0AEC0'}
          strokeWidth="1.2"
          strokeDasharray="4,4"
          strokeOpacity="0.8"
        />
      </Svg>
    </View>
  );
}

const LiquidBarChart = React.memo(LiquidBarChartBase);
export default LiquidBarChart;

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
});
