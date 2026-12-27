import { registerRootComponent } from 'expo';
import { AppRegistry, Platform, TurboModuleRegistry } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';

import App from './App';
import QuickWidgetOverlayScreen from './src/widget/QuickWidgetOverlayScreen';

registerRootComponent(App);
AppRegistry.registerComponent('QuickWidgetOverlayScreen', () => QuickWidgetOverlayScreen);

// Register native Android Home-Screen Widget task handler.
// `AndroidWidget` is a React Native TurboModule (not an Expo module).
if (
  Platform.OS === 'android' &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient
) {
  try {
    const nativeWidget = TurboModuleRegistry.get('AndroidWidget');
    if (nativeWidget) {
      // eslint-disable-next-line global-require
      const {
        registerWidgetConfigurationScreen,
        registerWidgetTaskHandler,
      } = require('react-native-android-widget');
      // eslint-disable-next-line global-require
      const { widgetTaskHandler } = require('./src/widget/widgetTaskHandler');
      // eslint-disable-next-line global-require
      const WidgetConfigActivityScreen = require('./src/widget/WidgetConfigActivityScreen').default;
      registerWidgetTaskHandler(widgetTaskHandler);
      registerWidgetConfigurationScreen(WidgetConfigActivityScreen);
    }
  } catch (err) {
    console.warn('Android widget handler registration skipped:', err?.message);
  }
}
