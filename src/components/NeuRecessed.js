import React from 'react';
import { StyleSheet, View } from 'react-native';

export default function NeuRecessed({
  children,
  theme,
  style,
  radius = 16,
  padding = 6,
}) {
  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.trackBg,
          borderRadius: radius,
          padding,
          borderWidth: 1,
          borderColor: theme.accentBorderRecessed || theme.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
});
