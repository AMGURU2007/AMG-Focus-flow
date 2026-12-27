import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { getContrastTextColor } from '../theme/tokens';

export default function NeuButton({
  children,
  label,
  onPress,
  theme,
  variant = 'default',
  size = 'md',
  circular = false,
  diameter = 48,
  disabled = false,
  style,
  textStyle,
  activeOpacity = 0.82,
}) {
  const isCoral = variant === 'coral';
  const isGhost = variant === 'ghost';

  const bgColor = isCoral
    ? theme.accent
    : isGhost
      ? 'transparent'
      : theme.surfaceElevated;

  const borderStyle = isCoral
    ? {
        borderWidth: 1,
        borderTopColor: theme.accentLight,
        borderLeftColor: theme.accentLight,
        borderBottomColor: theme.accentDeep,
        borderRightColor: theme.accentDeep,
      }
    : isGhost
      ? { borderWidth: 0 }
      : {
          borderWidth: 1,
          borderColor: theme.accentBorder || theme.border,
        };

  const sizeStyle = circular
    ? { width: diameter, height: diameter, borderRadius: diameter / 2, paddingHorizontal: 0, paddingVertical: 0 }
    : size === 'sm'
      ? { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14 }
      : size === 'lg'
        ? { paddingHorizontal: 20, paddingVertical: 14, borderRadius: 18 }
        : { paddingHorizontal: 16, paddingVertical: 11, borderRadius: 16 };

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={activeOpacity}
      style={[
        styles.button,
        sizeStyle,
        borderStyle,
        {
          backgroundColor: bgColor,
          opacity: disabled ? 0.5 : 1,
          shadowColor: isCoral ? theme.accent : theme.shadowDeep,
          shadowOpacity: isGhost ? 0 : isCoral ? 0.45 : theme.isDark ? 0.5 : 0.4,
          shadowRadius: isCoral ? 10 : 6,
          shadowOffset: { width: 0, height: isCoral ? 5 : 3 },
          elevation: isGhost || Platform.OS !== 'android' ? 0 : isCoral ? 6 : 3,
        },
        style,
      ]}
    >
      {children || (
        <Text
          style={[
            styles.label,
            {
              color: isCoral ? getContrastTextColor(theme.accent) : theme.text,
              fontSize: size === 'sm' ? 13 : 14,
            },
            textStyle,
          ]}
        >
          {label}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  label: {
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
