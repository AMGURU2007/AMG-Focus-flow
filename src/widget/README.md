# Android Home-Screen Widget (Phase 2 — Day 2)

This directory is intentionally isolated from the Phase 1 Expo Go runtime so **AMG Focus Flow** launches cleanly in Expo Go today without native module crashes.

## Target 4×3 Widget Layout
- **Top Row:** Active Track dot + uppercase name + live timer status (`01:15:22 · Active`) + circular coral Pause/Play button (`#FF5A36`).
- **Middle Left:** Multicolor donut ring showing primary monthly progress (`42.5 / 80h · Internship`).
- **Middle Right:** Top 3 recessed active-window task pills with 1-tap circular checkboxes.
- **Bottom Row:** Leisure Cap progress bar (`30m / 45m`) + `Focus` toggle switch.

## Phase 2 Activation Checklist
1. `npx expo install react-native-android-widget`
2. Add the `react-native-android-widget` config plugin to `app.json`.
3. Create `FocusFlowWidget.js` and `widgetTaskHandler.js` inside `src/widget/`.
4. Connect `syncWidgetSnapshot()` in `widgetBridge.js` to `requestWidgetUpdate()`.
5. Build a development build or standalone APK via `eas build --platform android --profile preview`.
