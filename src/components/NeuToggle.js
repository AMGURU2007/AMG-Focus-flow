import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function NeuToggle({
  value,
  onValueChange,
  theme,
  showLabels = true,
  width = 58,
  height = 30,
  disabled = false,
  style,
}) {
  const thumbSize = height - 6;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={disabled}
      onPress={() => onValueChange && onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: !!value, disabled }}
      style={[
        styles.track,
        {
          width,
          height,
          borderRadius: height / 2,
          backgroundColor: value ? theme.accent : theme.trackBg,
          borderWidth: 1,
          borderTopColor: value ? theme.accentDeep : theme.shadow,
          borderLeftColor: value ? theme.accentDeep : theme.shadow,
          borderBottomColor: value ? theme.accentLight : theme.highlight,
          borderRightColor: value ? theme.accentLight : theme.highlight,
          opacity: disabled ? 0.55 : 1,
          justifyContent: value ? 'flex-end' : 'flex-start',
        },
        style,
      ]}
    >
      {showLabels ? (
        <Text
          style={[
            styles.microLabel,
            {
              color: value ? '#FFFFFF' : theme.textMuted,
              left: value ? 8 : undefined,
              right: value ? undefined : 7,
            },
          ]}
        >
          {value ? 'ON' : 'OFF'}
        </Text>
      ) : null}
      <View
        style={[
          styles.thumb,
          {
            width: thumbSize,
            height: thumbSize,
            borderRadius: thumbSize / 2,
            backgroundColor: value ? '#FFFFFF' : theme.surfaceElevated,
            shadowColor: theme.isDark ? '#000' : theme.shadowDeep,
            elevation: Platform.OS === 'android' ? 3 : 0,
          },
        ]}
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 3,
    position: 'relative',
  },
  microLabel: {
    position: 'absolute',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  thumb: {
    shadowOpacity: 0.35,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
});
