import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppProvider } from '../context/AppContext';
import WidgetStudioScreen from '../screens/WidgetStudioScreen';

/**
 * Native Android Widget Reconfiguration Activity screen.
 * Opened automatically when the user long-presses a widget on their
 * Samsung / Android home screen and taps "Settings".
 */
export default function WidgetConfigActivityScreen({ widgetInfo, renderWidget, setResult }) {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <WidgetStudioScreen
          widgetConfigMode={{ widgetInfo, renderWidget, setResult }}
        />
      </AppProvider>
    </SafeAreaProvider>
  );
}
