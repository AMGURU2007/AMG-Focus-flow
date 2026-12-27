/**
 * Expo Config Plugin:
 * 1. Injects an AppCompat-compatible translucent floating overlay theme (`Theme.App.QuickOverlay`)
 *    so `QuickWidgetOverlayActivity` (`ReactActivity` / `AppCompatActivity`) launches cleanly over
 *    the home-screen wallpaper without any non-AppCompat crash or cache-recovery dialog.
 * 2. Scopes MainActivity's `amgfocusflow` deep-link filter to main-app hosts (`screen`, `tasks`, `sticky-note`)
 *    so `amgfocusflow://quick/menu` routes strictly to `QuickWidgetOverlayActivity`.
 * 3. Ensures all 4 Android AppWidgetProvider `<receiver>` entries (`FocusWidgetPill`, `FocusWidgetCompact`,
 *    `FocusWidgetFull`, `StickyNoteWidget`) have `android:exported="true"` so every Android / Samsung One UI
 *    launcher can pin and update `2×1`, `4×2`, `4×3`, and `2×2` widgets reliably.
 */
const { withAndroidManifest, withAndroidStyles } = require('expo/config-plugins');

const ACTIVITY_NAME = 'expo.modules.usagestats.QuickWidgetOverlayActivity';
const MAIN_APP_HOSTS = ['screen', 'tasks', 'sticky-note'];

module.exports = function withQuickWidgetOverlay(config) {
  let nextConfig = withAndroidStyles(config, (cfg) => {
    const resources = cfg.modResults?.resources;
    if (!resources) return cfg;
    if (!Array.isArray(resources.style)) {
      resources.style = [];
    }
    const alreadyExists = resources.style.some(
      (s) => s?.$?.name === 'Theme.App.QuickOverlay'
    );
    if (!alreadyExists) {
      resources.style.push({
        $: {
          name: 'Theme.App.QuickOverlay',
          parent: 'Theme.AppCompat.DayNight.NoActionBar',
        },
        item: [
          { $: { name: 'android:windowIsTranslucent' }, _: 'true' },
          { $: { name: 'android:windowBackground' }, _: '@android:color/transparent' },
          { $: { name: 'android:windowContentOverlay' }, _: '@null' },
          { $: { name: 'android:windowNoTitle' }, _: 'true' },
          { $: { name: 'android:backgroundDimEnabled' }, _: 'true' },
          { $: { name: 'android:statusBarColor' }, _: '@android:color/transparent' },
          { $: { name: 'android:navigationBarColor' }, _: '@android:color/transparent' },
        ],
      });
    }
    return cfg;
  });

  nextConfig = withAndroidManifest(nextConfig, (cfg) => {
    const manifest = cfg.modResults;
    const app = manifest.manifest?.application?.[0];
    if (!app) return cfg;

    if (!Array.isArray(app.activity)) {
      app.activity = [];
    }

    // 1. Scope MainActivity's blanket `amgfocusflow` scheme filter to main-app hosts
    const mainActivity = app.activity.find((a) => {
      const name = a?.$?.['android:name'] || '';
      return name === '.MainActivity' || name.endsWith('.MainActivity');
    });

    if (mainActivity && Array.isArray(mainActivity['intent-filter'])) {
      mainActivity['intent-filter'].forEach((filter) => {
        if (!Array.isArray(filter.data)) return;
        const nextData = [];
        filter.data.forEach((d) => {
          const scheme = d?.$?.['android:scheme'];
          const host = d?.$?.['android:host'];
          if (scheme === 'amgfocusflow' && !host) {
            MAIN_APP_HOSTS.forEach((h) => {
              nextData.push({ $: { 'android:scheme': 'amgfocusflow', 'android:host': h } });
            });
          } else {
            nextData.push(d);
          }
        });
        filter.data = nextData;
      });
    }

    // 2. Ensure all AppWidgetProvider receivers have `android:exported="true"` for Android 12–15 pinning
    if (Array.isArray(app.receiver)) {
      app.receiver.forEach((rec) => {
        const filters = Array.isArray(rec?.['intent-filter']) ? rec['intent-filter'] : [];
        const isAppWidget = filters.some((f) =>
          Array.isArray(f?.action) &&
          f.action.some((act) => act?.$?.['android:name'] === 'android.appwidget.action.APPWIDGET_UPDATE')
        );
        if (isAppWidget && rec.$) {
          rec.$['android:exported'] = 'true';
        }
      });
    }

    // 3. Register QuickWidgetOverlayActivity with AppCompat translucent theme
    const attrs = {
      'android:name': ACTIVITY_NAME,
      'android:theme': '@style/Theme.App.QuickOverlay',
      'android:excludeFromRecents': 'true',
      'android:taskAffinity': '',
      'android:launchMode': 'singleTask',
      'android:exported': 'true',
      'android:windowSoftInputMode': 'adjustResize',
    };

    const intentFilter = {
      action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
      category: [
        { $: { 'android:name': 'android.intent.category.DEFAULT' } },
        { $: { 'android:name': 'android.intent.category.BROWSABLE' } },
      ],
      data: [
        { $: { 'android:scheme': 'amgfocusflow', 'android:host': 'quick' } },
        { $: { 'android:scheme': 'amgoverlay', 'android:host': 'quick' } },
      ],
    };

    const existing = app.activity.find((a) => a?.$?.['android:name'] === ACTIVITY_NAME);
    if (existing) {
      existing.$ = { ...existing.$, ...attrs };
      existing['intent-filter'] = [intentFilter];
    } else {
      app.activity.push({
        $: attrs,
        'intent-filter': [intentFilter],
      });
    }

    return cfg;
  });

  return nextConfig;
};
