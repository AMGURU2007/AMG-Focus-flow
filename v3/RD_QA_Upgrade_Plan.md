# AMG Focus Flow v3.0 — R&D, QA, Cognitive Productivity & Ultra-Low-RAM Master Plan

**Synced From Approved Plan:** `focusflow_v3_rd_qa_upgrade_plan.md`  
**Status:** Active Implementation (Core v3.0 Shipped + Smart Empty-State Modules Completed)  
**Protected Files (Untouched):** `src/services/cloudSyncService.js`, `src/config/cloudConfig.js`, `src/screens/DeveloperDashboardScreen.js`, `src/services/voiceEngine.js`

---

## Implementation Checklist

### Phase A — Ultra-Low-RAM & Dead-Code Surgery
- [x] Split `TimerTickContext` (`useTimerSeconds()`) out of `AppContext` (`src/context/AppContext.js`) so 1 Hz ticks only re-render `LiveTimerDigits`.
- [x] Remove 1 Hz `elapsedSeconds` dependency from Android widget bridge sync (`syncWidgetSnapshot` runs on state transitions & 60s minute ticks).
- [x] Enable `lazy: true`, `freezeOnBlur: true`, `unmountOnBlur: true` on secondary studio tabs + conditional `QuickAddModalScreen` in `App.js`.
- [x] Conditionally mount all modals across `HomeScreen`, `TasksScreen`, `StatsScreen`, and `SettingsScreen`.
- [x] Memoize `NeuCard.js` and bound `getAllWorkLogs(500)` (full logs read for CSV/JSON backup export).
- [x] Delete unused `src/services/voiceCaptureService.js` and duplicate `src/components/HomeCustomizerModal.js`.
- [x] Remove dead legacy layout constants in `src/theme/tokens.js` and dead duplicate widget/preset blocks in `SettingsScreen.js`.

### Phase B — Unified Theme Kit, AMOLED Mode & Water/Hydration Bar
- [x] Two-tab **Theme & Widget Studio** (`src/screens/WidgetStudioScreen.js`): **App Theme Kit** + **Home-Screen Widgets**.
- [x] **True AMOLED Pitch Black (`#000000`)** + Pearl White + Obsidian Dark + Auto System.
- [x] Unified **6 Accent Palettes + 60fps Circular Color Wheel**, Card Feel (`Neumorphic / Glass / Flat`), and Density (`Compact / Spacious`).
- [x] **3 Home Cockpit Modes**: *80h Internship & Deep Work*, *Student & Exam Prep*, *Zen Minimal*.
- [x] Restored **Long-Press Live On-Screen Theme Changer** on `HomeScreen.js` (swipe left/right to live-preview themes + inline wheel + Cancel/Apply).
- [x] **1-Tap `Water & Brain Hydration` liquid progress bar** (`glasses + ml`) on Home, Pomodoro breaks, and Stats.

### Phase C — Clean 5-Group One UI Settings & Restored v2.0 Tools
- [x] Refactored `src/screens/SettingsScreen.js` into 5 clean groups:
  1. Account & Multi-Device (Profile edit, QR Pair, Log Out, Switch Account)
  2. Theme Kit & Widget Studio (AMOLED/Dark/Light/Auto, Regional Calendar, Studio shortcuts, Replay Full App Tour)
  3. Focus Tracks & Targets (Restored full **Manage Focus Tracks** CRUD, Daily Focus Goal, Deep-Work Cap, Water Goal)
  4. Smart Daily Rituals & Alerts (1-tap preset chips for `05:00` Wake-Up, Routine Pre-Alerts, `18:00` Evening Check, `21:30` Night Reflection, Sound/Vibration test)
  5. Data, Backup & Security (Biometric Lock, **Export 80h Monthly CSV Timesheet**, **Offline JSON Backup/Restore** via `exportImportService.js`, Delete Account)

### Phase D — Human Thinking Kit (SQLite Schema v18)
- [x] **Top-3 MIT Star & Cognitive Load Meter** (`is_mit`, `cognitive_load`: `DEEP`/`LIGHT`) across `database.js`, `TaskFormModal.js`, `TasksScreen.js`, and `HomeScreen.js`.
- [x] **10-Second Brain Dump Parking** (`brain_dumps` table) during active timers with 1-tap `→ Task` conversion.
- [x] **Feynman 1-Line Post-Sprint Recall** prompt when stopping focus blocks or Pomodoro sprints (saved to `work_logs.note`).
- [x] **1-Tap Thinking Kit Frameworks** in `NotesScreen.js` (*First Principles*, *Feynman Concept Test*, *Decision Matrix*, *Lab / Debug Log*).

### Phase E — Smart Empty-State Modules & Safe Empty-Input Fallbacks
- [x] Reusable ultra-light `src/components/SmartStarterStrip.js` (0 extra deps, memoized).
- [x] **Home Now → Next Timeline** shows 1-tap starter modules (`Deep Work 90m`, `Study Sprint 50m`, `Morning Yoga 30m`, `Quick Revision`) when no tasks are scheduled today.
- [x] **TasksScreen** shows smart 1-tap starter tasks when Active Now / Upcoming lists are empty.
- [x] **TaskFormModal**, **QuickAddModalScreen**, and **QuickWidgetOverlayScreen** show 1-tap suggestion chips + smart time-aware auto-fill when submitted with an empty input (never dead-ends on empty submit).
- [x] **StickyNotesScreen** registers `sticky_board_header` tour target + provides 1-tap paper note starter templates (`Top 3 Focus`, `Formula Sheet`, `Call List`, `Exam Checklist`).
- [x] **FocusDashboardWidget** turns empty task states into interactive 1-tap action rows (`+ Add Task`, `Start 25m Sprint`) wired cleanly to deep links / timer actions.

### Phase G — Action-Reactive Vector Companions & 14 Theme Collections
- [x] Pure vector SVG engine (`src/services/companionSvgFactory.js`) + 60fps native-driver `Animated` actor (`src/components/CompanionMascot.js`) with zero raster image bloat.
- [x] 8 interactive companions reacting live to `focus`, `celebrate`/`heart`, `sad`, `break`, and `idle` actions: *Study Buddy*, *Royal Peacock*, *Sunny Smiley*, *Wisdom Saraswati*, *Calm Krishna*, *Courage Murugan*, *Night Owl*, and *Zen Lotus*.
- [x] Expanded `src/theme/tokens.js` to **14 Theme Palettes across 3 collections** (`Signature`, `Heritage`, `Nature & Focus`) + auto-paired companion themes.
- [x] Wired live inside `HomeScreen.js` (timer/header + long-press Live Theme Bar), `WidgetStudioScreen.js`, `FocusToolsModal.js`, and Android Home-Screen Widgets (`widgetBlocksService.js`, `widgetBridge.js`, `widgetTaskHandler.js`, `FocusDashboardWidget.js`).

### Phase F — QA Verification Gate
- [x] Zero stale imports of removed modules (`HomeCustomizerModal`, `voiceCaptureService`, legacy tokens).
- [x] `npx expo-doctor` — **20/20 checks passed**.
- [x] `npx expo export --platform android --clear` — **0 errors** (1,291 modules, 4.1 MB Hermes bundle).
