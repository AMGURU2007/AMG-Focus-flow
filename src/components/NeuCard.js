import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { hexToRgba } from '../theme/tokens';

function NeuCardBase({
  children,
  theme,
  style,
  radius,
  padding,
  elevated = false,
  bordered = true,
}) {
  const cardStyle = theme.cardStyle || 'neumorphic';
  const resolvedRadius =
    radius !== undefined ? radius : Math.max(12, Math.min(28, Number(theme.cardRadius) || 22));
  const resolvedPadding = padding !== undefined ? padding : theme.cardPadding || 16;

  const surface =
    cardStyle === 'glass'
      ? theme.isDark
        ? hexToRgba(theme.surfaceElevated, 0.72)
        : 'rgba(255, 255, 255, 0.76)'
      : elevated
        ? theme.surfaceElevated
        : theme.surface;

  const showShadow = cardStyle === 'neumorphic' || (cardStyle === 'glass' && theme.borderGlow === 'vibrant');
  const shadowColor =
    cardStyle === 'glass' && theme.borderGlow === 'vibrant'
      ? theme.accent
      : theme.isDark
        ? '#000000'
        : theme.shadowDeep;

  const borderWidth =
    !bordered
      ? 0
      : cardStyle === 'glass' || theme.borderGlow === 'vibrant'
        ? 1.2
        : 1;

  return (
    <View
      style={[
        styles.outerShadow,
        {
          borderRadius: resolvedRadius,
          shadowColor: showShadow ? shadowColor : 'transparent',
          shadowOpacity: showShadow ? (cardStyle === 'glass' ? 0.35 : theme.isDark ? 0.52 : 0.42) : 0,
          shadowRadius: elevated ? 14 : 10,
          shadowOffset: { width: 3, height: 6 },
          elevation: Platform.OS === 'android' && showShadow ? (elevated ? 6 : 4) : 0,
        },
        style,
      ]}
    >
      <View
        style={[
          styles.innerHighlight,
          {
            backgroundColor: surface,
            borderRadius: resolvedRadius,
            padding: resolvedPadding,
            borderWidth,
            borderColor: theme.accentBorder || theme.border,
          },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const NeuCard = React.memo(NeuCardBase);
export default NeuCard;

const styles = StyleSheet.create({
  outerShadow: {
    backgroundColor: 'transparent',
  },
  innerHighlight: {
    overflow: 'hidden',
  },
});
