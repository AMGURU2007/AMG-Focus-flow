import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppProvider } from '../context/AppContext';
import StudioV2Screen from '../features/widgetStudio/StudioV2Screen';

/**
 * Native Android Widget Reconfiguration Activity screen.
 * Opened automatically when the user long-presses a widget on their
 * Samsung / Android home screen and taps "Settings".
 */
export default function WidgetConfigActivityScreen({ widgetInfo, renderWidget, setResult }) {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <StudioV2Screen
          widgetConfigMode={{ widgetInfo, renderWidget, setResult }}
        />
      </AppProvider>
    </SafeAreaProvider>
  );
}
