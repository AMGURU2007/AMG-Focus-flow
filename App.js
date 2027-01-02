import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { Ionicons } from '@expo/vector-icons';
import {
  DefaultTheme,
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import AppLogoIcon from './src/components/AppLogoIcon';
import AppTourOverlay from './src/components/AppTourOverlay';
import CelebrationBurst from './src/components/CelebrationBurst';
import ErrorBoundary from './src/components/ErrorBoundary';
import FloatingAiOrb from './src/components/FloatingAiOrb';
import NeuButton from './src/components/NeuButton';
import { AppProvider, useApp } from './src/context/AppContext';
import { authenticateUser } from './src/services/securityService';
import HomeScreen from './src/screens/HomeScreen';
import QuickAddModalScreen from './src/screens/QuickAddModalScreen';
import { pinAndroidWidget } from './src/widget/widgetBridge';
import { isFlagOn } from './src/config/featureFlags';
import SignInScreen from './src/screens/SignInScreen';
import OnboardingSlidesScreen from './src/screens/OnboardingSlidesScreen';
import WelcomeScreen from './src/screens/WelcomeScreen';

const getTasksScreen = () => require('./src/screens/TasksScreen').default;
const getCalendarScreen = () => require('./src/screens/CalendarScreen').default;
const getStatsScreen = () => require('./src/screens/StatsScreen').default;
const getSettingsScreen = () => require('./src/screens/SettingsScreen').default;
const getNotesScreen = () => require('./src/screens/NotesScreen').default;
const getStickyNotesScreen = () => require('./src/screens/StickyNotesScreen').default;
const getWidgetStudioScreen = () => require('./src/features/widgetStudio/StudioV2Screen').default;
const getThemeSettingsScreen = () => require('./src/screens/ThemeSettingsScreen').default;
const getAssistantScreen = () => require('./src/screens/AssistantScreen').default;

const Tab = createBottomTabNavigator();
const navigationRef = createNavigationContainerRef();

const TAB_ICONS = {
  Home: { active: 'home', inactive: 'home-outline' },
  Tasks: { active: 'checkbox', inactive: 'checkbox-outline' },
  Calendar: { active: 'calendar', inactive: 'calendar-outline' },
  Stats: { active: 'bar-chart', inactive: 'bar-chart-outline' },
  Settings: { active: 'settings', inactive: 'settings-outline' },
};

function NeuBottomTabBar({ state, navigation }) {
  const { theme, registerTourTarget } = useApp();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(10, insets.bottom);

  const currentRouteName = state.routes[state.index]?.name;
  if (
    currentRouteName === 'Notes' ||
    currentRouteName === 'WidgetStudio' ||
    currentRouteName === 'ThemeSettings' ||
    currentRouteName === 'StickyNotes' ||
    currentRouteName === 'Assistant'
  ) {
    return null;
  }

  const visibleRoutes = state.routes.filter((r) => Boolean(TAB_ICONS[r.name]));

  return (
    <View
      ref={(el) => registerTourTarget('bottom_nav_bar', el)}
      collapsable={false}
      style={{ backgroundColor: theme.bg }}
    >
      <View
        style={[
          styles.tabBarOuter,
          {
            backgroundColor: theme.surfaceElevated,
            borderTopColor: theme.accentBorder,
            borderLeftColor: theme.accentBorder,
            borderRightColor: theme.accentBorder,
            shadowColor: theme.isDark ? '#000000' : theme.shadowDeep,
            paddingBottom: bottomPad,
          },
        ]}
      >
        {visibleRoutes.map((route) => {
          const routeIndex = state.routes.findIndex((r) => r.key === route.key);
          const isFocused = state.index === routeIndex;
          const icons = TAB_ICONS[route.name] || { active: 'ellipse', inactive: 'ellipse-outline' };

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={route.name}
              onPress={onPress}
              activeOpacity={0.75}
              style={styles.tabItem}
            >
              <Ionicons
                name={isFocused ? icons.active : icons.inactive}
                size={24}
                color={isFocused ? theme.accent : theme.textMuted}
              />
              <View
                style={[
                  styles.tabDot,
                  { backgroundColor: isFocused ? theme.accent : 'transparent' },
                ]}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function MainShell() {
  const {
    isReady,
    bootError,
    retryBoot,
    hasProfile,
    hasSeenWelcome,
    completeWelcome,
    hasCompletedOnboarding,
    completeOnboarding,
    needsSignIn,
    devLoginVisible,
    devSession,
    pendingDeepLinkRoute,
    consumePendingDeepLinkRoute,
    tourVisible,
    celebration,
    completeTour,
    measureTourTarget,
    theme,
    settings,
    saveSettingValue,
    quickAddMode,
  } = useApp();
  const [locked, setLocked] = useState(false);
  const [checkedInitialLock, setCheckedInitialLock] = useState(false);
  const [activeRouteName, setActiveRouteName] = useState('Home');
  // Lazy require: only evaluated when __DEV__ or an authenticated developer session is active.
  const canShowDevMonitor = (__DEV__ || Boolean(devSession)) && isFlagOn(settings, 'dev_monitor');
  const DevMonitorOverlay = canShowDevMonitor ? require('./src/dev/DevMonitorOverlay').default : null;

  // Permanently sync OS window background to eliminate white corners in Dark Mode
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.bg).catch(() => {});
  }, [theme.bg]);

  const navTheme = useMemo(
    () => ({
      ...DefaultTheme,
      dark: theme.isDark,
      colors: {
        ...DefaultTheme.colors,
        primary: theme.accent,
        background: theme.bg,
        card: theme.surfaceElevated,
        text: theme.text,
        border: theme.accentBorder,
        notification: theme.accent,
      },
    }),
    [theme]
  );

  useEffect(() => {
    if (!pendingDeepLinkRoute) return;
    if (!isReady || needsSignIn || !hasCompletedOnboarding) return;
    if (navigationRef.isReady()) {
      navigationRef.navigate(pendingDeepLinkRoute);
      consumePendingDeepLinkRoute();
    }
  }, [pendingDeepLinkRoute, isReady, needsSignIn, hasCompletedOnboarding, consumePendingDeepLinkRoute]);

  // First-login automatic Home-Screen Widget pin prompt (waits until App Tour completes so it never interrupts Step 1)
  useEffect(() => {
    if (!isReady || needsSignIn || !hasCompletedOnboarding) return undefined;
    if (tourVisible || settings.has_completed_tour !== '1') return undefined;
    if (settings.has_prompted_home_widget === '1') return undefined;
    const t = setTimeout(async () => {
      try {
        await saveSettingValue('has_prompted_home_widget', '1');
        await pinAndroidWidget('FocusWidgetFull');
      } catch {
        // non-fatal
      }
    }, 650);
    return () => clearTimeout(t);
  }, [
    isReady,
    needsSignIn,
    hasCompletedOnboarding,
    tourVisible,
    settings.has_completed_tour,
    settings.has_prompted_home_widget,
    saveSettingValue,
  ]);

  useEffect(() => {
    if (!isReady || checkedInitialLock) return undefined;
    const id = setTimeout(() => {
      setCheckedInitialLock(true);
      if (settings.biometric_lock_enabled === 'true') {
        setLocked(true);
        authenticateUser('Unlock AMG Focus Flow').then((res) => {
          if (res.success) setLocked(false);
        });
      }
    }, 0);
    return () => clearTimeout(id);
  }, [isReady, checkedInitialLock, settings.biometric_lock_enabled]);

  if (bootError) {
    return (
      <View style={[styles.centerScreen, { backgroundColor: theme.bg }]}>
        <StatusBar style={theme.isDark ? 'light' : 'dark'} backgroundColor={theme.bg} />
        <View style={[styles.bootCard, { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }]}>
          <Ionicons name="alert-circle" size={40} color={theme.accent} />
          <Text style={[styles.bootTitle, { color: theme.text }]}>Could not open local database</Text>
          <Text style={[styles.bootSub, { color: theme.textMuted }]}>{bootError}</Text>
          <NeuButton label="Retry" variant="coral" theme={theme} onPress={retryBoot} style={{ marginTop: 18 }} />
        </View>
      </View>
    );
  }

  if (!isReady) {
    return (
      <View style={[styles.centerScreen, { backgroundColor: theme.bg }]}>
        <StatusBar style={theme.isDark ? 'light' : 'dark'} backgroundColor={theme.bg} />
        <AppLogoIcon size={92} theme={theme} />
        <Text style={[styles.splashTitle, { color: theme.text, marginTop: 14 }]}>AMG Focus Flow</Text>
        <Text style={[styles.splashSub, { color: theme.textMuted }]}>Preparing offline workspace...</Text>
        <ActivityIndicator size="small" color={theme.accent} style={{ marginTop: 20 }} />
      </View>
    );
  }

  if (devSession) {
    const DeveloperDashboardScreen = require('./src/screens/DeveloperDashboardScreen').default;
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <DeveloperDashboardScreen />
        {DevMonitorOverlay ? (
          <DevMonitorOverlay onClose={() => saveSettingValue('dev_monitor', '0')} />
        ) : null}
      </View>
    );
  }

  if (devLoginVisible) {
    const DeveloperLoginScreen = require('./src/screens/DeveloperLoginScreen').default;
    return <DeveloperLoginScreen />;
  }

  if (locked) {
    return (
      <View style={[styles.centerScreen, { backgroundColor: theme.bg }]}>
        <StatusBar style={theme.isDark ? 'light' : 'dark'} backgroundColor={theme.bg} />
        <View style={[styles.bootCard, { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }]}>
          <Ionicons name="lock-closed" size={38} color={theme.accent} />
          <Text style={[styles.bootTitle, { color: theme.text }]}>AMG Focus Flow Locked</Text>
          <Text style={[styles.bootSub, { color: theme.textMuted }]}>
            Authenticate with fingerprint, face, or passcode to continue.
          </Text>
          <NeuButton
            label="Unlock"
            variant="coral"
            theme={theme}
            onPress={async () => {
              const res = await authenticateUser('Unlock AMG Focus Flow');
              if (res.success) setLocked(false);
            }}
            style={{ marginTop: 20, width: '100%' }}
          />
        </View>
      </View>
    );
  }

  if (!hasSeenWelcome && !hasProfile) {
    return <WelcomeScreen theme={theme} onContinue={completeWelcome} />;
  }

  if (needsSignIn) {
    return <SignInScreen />;
  }

  if (!hasCompletedOnboarding) {
    return <OnboardingSlidesScreen onComplete={completeOnboarding} />;
  }

  const syncCurrentRoute = () => {
    try {
      const current = navigationRef.getCurrentRoute()?.name;
      if (current) setActiveRouteName(current);
    } catch {
      // ignore
    }
  };

  const showFloatingOrb =
    Boolean(TAB_ICONS[activeRouteName]) &&
    !quickAddMode &&
    !tourVisible &&
    !needsSignIn;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <NavigationContainer
        ref={navigationRef}
        theme={navTheme}
        onReady={syncCurrentRoute}
        onStateChange={syncCurrentRoute}
      >
        <StatusBar style={theme.isDark ? 'light' : 'dark'} backgroundColor={theme.bg} />
        <Tab.Navigator
          screenOptions={{
            headerShown: false,
            lazy: true,
            freezeOnBlur: true,
            sceneStyle: { backgroundColor: theme.bg },
            sceneContainerStyle: { backgroundColor: theme.bg },
          }}
          tabBar={(props) => <NeuBottomTabBar {...props} />}
        >
          <Tab.Screen name="Home" component={HomeScreen} />
          <Tab.Screen name="Tasks" getComponent={getTasksScreen} />
          <Tab.Screen name="Calendar" getComponent={getCalendarScreen} />
          <Tab.Screen name="Stats" getComponent={getStatsScreen} />
          <Tab.Screen name="Settings" getComponent={getSettingsScreen} />
          <Tab.Screen name="Notes" getComponent={getNotesScreen} options={{ unmountOnBlur: true }} />
          <Tab.Screen name="StickyNotes" getComponent={getStickyNotesScreen} options={{ unmountOnBlur: true }} />
          <Tab.Screen name="WidgetStudio" getComponent={getWidgetStudioScreen} options={{ unmountOnBlur: true }} />
          <Tab.Screen name="ThemeSettings" getComponent={getThemeSettingsScreen} options={{ unmountOnBlur: true }} />
          <Tab.Screen name="Assistant" getComponent={getAssistantScreen} options={{ unmountOnBlur: true }} />
        </Tab.Navigator>
      </NavigationContainer>

      <FloatingAiOrb
        visible={showFloatingOrb}
        theme={theme}
        onPress={() => {
          if (navigationRef.isReady()) {
            navigationRef.navigate('Assistant');
          }
        }}
        onLongPress={() => {
          if (navigationRef.isReady()) {
            navigationRef.navigate('Assistant', { autoListen: true });
          }
        }}
      />

      {quickAddMode ? <QuickAddModalScreen /> : null}

      <AppTourOverlay
        visible={tourVisible && !needsSignIn}
        navigationRef={navigationRef}
        measureTourTarget={measureTourTarget}
        theme={theme}
        onFinish={async () => {
          await completeTour();
          if (navigationRef.isReady()) {
            navigationRef.navigate('Home');
          }
        }}
      />

      <CelebrationBurst celebration={celebration} theme={theme} />

      {DevMonitorOverlay ? <DevMonitorOverlay onClose={() => saveSettingValue('dev_monitor', '0')} /> : null}
    </View>
  );
}

export default function App() {
  const [resetKey, setResetKey] = useState(0);

  return (
    <ErrorBoundary onReset={() => setResetKey((k) => k + 1)}>
      <SafeAreaProvider key={resetKey}>
        <AppProvider>
          <MainShell />
        </AppProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  centerScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  logoBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    marginBottom: 16,
    shadowColor: '#BEC8D8',
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  splashTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  splashSub: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 6,
  },
  bootCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
  },
  bootTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 12,
    textAlign: 'center',
  },
  bootSub: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 19,
  },
  tabBarOuter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 12,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: Platform.OS === 'android' ? 12 : 0,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  tabDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 4,
  },
});
