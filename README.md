# AMG Focus Flow

**Offline-first React Native (Expo) productivity, focus, exam prep & cognitive thinking app** with exact-size Android home-screen widgets, realistic paper sticky notes, and live voice dictation.

**Developer:** Guruprasath A M · Made in India  
**Package:** `com.amg.focusflow` · **Expo SDK:** `58.0.0`

## Highlights
- **Ultra-Low-RAM Engine:** Decoupled `TimerTickContext` (no 1 Hz full-app re-renders or widget IPC spam), lazy/frozen tabs, conditionally mounted modals, and bounded SQLite history queries.
- **Unified Theme & Widget Studio (`WidgetStudioScreen`):**
  - **App Theme Kit:** `Auto / Pearl White / Obsidian Dark / True AMOLED Pitch Black (#000000)`, 6 curated palettes + 60fps circular color wheel, card style & density controls, plus **3 Home Cockpit Modes** (*Deep Work*, *Exam Mode*, *Zen Minimal*).
  - **Home-Screen Widgets (`react-native-android-widget`):** Exact-size providers (`FocusWidgetPill` 2×1, `FocusWidgetCompact` 4×2, `FocusWidgetFull` 4×3, `StickyNoteWidget` 2×2), premium One UI / iOS surfaces (`Frosted Obsidian`, `Minimal Ivory`, `Glassmorphism Aura`, `Exam Focus Card`, `Pastel Calm`, `Custom Photo`), and a translucent `+ Add` quick-input overlay.
- **Long-Press Live Theme Changer:** Long-press anywhere on Home to swipe and preview themes in real time with `Cancel` / `Apply`.
- **Human Thinking & Hydration Kit:**
  - **Top-3 MITs** & **Cognitive Load Capacity Meter** (`⚡ Deep` vs `🍃 Light`)
  - **10s Brain Dump Parking** with 1-tap `→ Task` conversion
  - **Feynman 1-Line Post-Sprint Recall** saved directly to `work_logs.note`
  - **1-Tap Thinking Frameworks** in Notes (*First Principles*, *Feynman Concept Test*, *Decision Matrix*, *Lab / Debug Log*)
  - **💧 Water & Brain Hydration** tracker (`glasses + ml`) on Home & Pomodoro breaks
  - **Smart Empty-State Modules** (`SmartStarterStrip`) with 1-tap starter templates
- **5-Group One UI Settings:** Account & QR Device Pairing, Theme Kit & Widget Studio, Focus Tracks & Daily Targets, Smart Daily Rituals & Alerts (`05:00` wake-up, routine pre-alerts, `18:00` check, `21:30` night reflection), and Offline Data/Backup (80h CSV timesheet export, JSON backup/restore, Biometric lock).
- **100% Offline-First:** All private tasks, work logs, exams, reminders, sticky notes, and voice notes stay strictly on-device in SQLite (`expo-sqlite`).

## Local Development
```bash
npm install
npx expo start
```

## Verification & Preview APK Build
```bash
npx expo-doctor
npx expo export --platform android --clear
eas build -p android --profile preview
```

See [v3/RD_QA_Upgrade_Plan.md](./v3/RD_QA_Upgrade_Plan.md) for the full v3.0 architecture, R&D benchmark, and QA checklist.
