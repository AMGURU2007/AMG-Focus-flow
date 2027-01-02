# AMG Focus Flow — UI Templates Proposal (Planning Only)

> **Date:** 2027-01-02  
> **Status:** Planning & Design only — **no app source code has been modified.**  
> **Stack (locked):** Expo SDK 58 · React Native 0.88 · React 19.3 · React Navigation 7 bottom-tabs (*not* Expo Router — keep as is per `docs/NEXT_EXECUTION_PLAN.md` §2.2) · `expo-sqlite` · `react-native-android-widget` 0.26.  
> **Next step after approval:** Pick one template (1–4) → generate standalone `docs/UI_DESIGN_SPEC.md` before writing any code.

---

## 1. Codebase Bloat & Speed Audit ("What to Cut to Make It Faster")

### Key Findings (From Live Tree & Import Scan)

- **Duplicate Widget Studio monolith:** Legacy `src/screens/WidgetStudioScreen.js` (51.7 KB) duplicates V2 (`src/features/widgetStudio/*`) — same 5 tabs (`Canvas` / `Elements` / `Photo & Crop` / `Style` / `Wishes`) and same state. It only switches to `StudioV2Screen` when feature flag `ff_studio_v2` is enabled (around line 202). If that flag is off in the live APK, users hit the legacy screen — a primary cause of inconsistent or "lost" controls. Importers: `App.js` and `src/widget/WidgetConfigActivityScreen.js`.
- **Heavy, always-eager `HomeScreen.js`:** 94.7 KB with ~30 `useState` hooks. Statically imports ~10 modals/panels (`AppTimersModal`, `FocusToolsModal` 25.6 KB, `ReminderFormModal`, `TaskFormModal` 19.6 KB, `ScheduleModeModal`, `RegionalCalendarPopupModal`, `ColorWheelPicker`, `StickyNotesBoard` 35.0 KB, `SmartReminderTimerCard`, `SmartStarterStrip`). Also still carries split-brain `cockpit_mode` alongside `audience_mode` (plan item P5).
- **Buried Camera/PDF schedule scanner:** `SettingsScreen.js` (68.6 KB) hides `runAiDocumentScan`, `AiPlanConfirmSheet`, `ImagePicker`, and `DocumentPicker` inside **section "6. Offline AI Pack (Optional)"** at the bottom — root cause of "no visible upload button".
- **Single monolithic `AppContext.js` (66.3 KB):** Any setting write re-renders every consumer across mounted screens.
- **Eager screen imports in `App.js`:** Statically imports all 14 screens including `DeveloperDashboardScreen.js` (46.1 KB) and `DeveloperLoginScreen.js` (16.4 KB), which only render during developer sessions.
- **Unreferenced modules inside `src/` import graph** (no importer found inside `src/` or `App.js`):
  - Candidates to audit against root `index.js` / `app.json` and prune/merge: `src/services/bluetoothTransferService.js` (4.3 KB), `src/services/culturalCalendarService.js` (14.6 KB — overlaps `holidays.js` + `wishesEngine.js`), `src/services/devTriggerEngine.js` (2.0 KB), `src/services/noteExportService.js` (3.7 KB), `src/services/voiceTranslationService.js` (5.5 KB).
  - Entry-registered / **NOT dead** (also unreferenced inside `src/` import graph, but wired from root entry / `app.json`): `src/widget/widgetTaskHandler.js`, `src/widget/QuickWidgetOverlayScreen.js`, `src/widget/WidgetConfigActivityScreen.js` → **KEEP**.
- **Two mascot renderers:** `src/assets/companionAssets.js` (22 static PNG `require()` calls) plus `src/services/companionSvgFactory.js` (18.1 KB, consumed by `widgetBlocksService.js` for Android widgets).
- **Semantic mode duplication:** `COCKPIT_MODES` in `src/theme/tokens.js` duplicates `AUDIENCE_MODES` semantics.
- **Split Notes experience:** Voice notes live in `src/screens/NotesScreen.js` (46.6 KB) while sticky notes live in `src/screens/StickyNotesScreen.js` (26.5 KB) + `src/components/StickyNotesBoard.js` (35.1 KB) across separate hidden routes.

### Keep / Merge / Delete / Split / Lazy Table

> **Note:** Impact numbers below are rough planning estimates (not benchmarked yet).

| # | File / Area | Size | Action | Why | Est. Impact (APK / RAM / Startup) | Risk to Cloud Sync / SQLite |
|---|---|---|---|---|---|---|
| 1 | `src/screens/WidgetStudioScreen.js` | 51.7 KB | **DELETE** | Duplicates V2; repoint `App.js` route `WidgetStudio` and `WidgetConfigActivityScreen.js` to `StudioV2Screen`, remove `ff_studio_v2` guard after parity is restored | Small APK (-50 KB JS), removes duplicate code path & flag confusion | **None** (shares existing settings keys) |
| 2 | `src/features/widgetStudio/*` (`StudioV2Screen`, `CanvasBoard`, `StudioDrawer`, `ElementsPalette`, `gridMath`, `photoCrop`, `widgetSizeSpecs`) | ~74 KB total | **KEEP** | Canonical modular Studio; add pre-arranged preview mode + Icon/Symbol picker + restored customization | Neutral (cleaner maintainability) | **None** |
| 3 | `src/screens/HomeScreen.js` | 94.7 KB | **SPLIT** | Extract sections to `src/features/home/*`; conditionally mount modals only when visible (`{visible ? <Modal /> : null}`); remove inline `ColorWheelPicker` panel (already in `ThemeSettings`) | RAM -5–15 MB on Home, faster initial mount | **None** (UI-only split) |
| 4 | `src/screens/SettingsScreen.js` | 68.6 KB | **SPLIT** | Split per settings group; **move** Camera/PDF scanner out of §6 into shared `src/features/scheduleImport/ScheduleScanSheet.js` | Faster Settings open; unlocks discoverability | **None** |
| 5 | `src/context/AppContext.js` | 66.3 KB | **SPLIT** | Split into `ThemeContext`, `SettingsContext`, `DataContext` with memoized values (keep `useApp()` facade for backwards compatibility) | Major reduction in wasted re-renders & jank | **None** (same actions/DB calls) |
| 6 | `App.js` static screen imports (`DeveloperDashboardScreen`, `DeveloperLoginScreen`, non-Home tabs) | 62.5 KB (dev screens alone) | **LAZY** | Use React Navigation `getComponent` for non-Home tabs; lazy `require()` for Developer screens only when `devSession` or `devLoginVisible` | Startup parse -10–25%, lower cold-start RAM | **None** |
| 7a | `bluetoothTransferService.js`, `devTriggerEngine.js`, `voiceTranslationService.js` | 11.8 KB | **DELETE** (after verify) | Unreferenced in `src/` import graph; verify no reference in root `index.js` / `app.json` first | Minor APK/bundle cleanup; fewer dead modules | **None** (verify first) |
| 7b | `noteExportService.js` | 3.7 KB | **MERGE** | Unreferenced in `src/`; merge useful helpers into Notes share/export action menu (or delete if unused) | Neutral / cleaner UX | **None** |
| 7c | `culturalCalendarService.js` | 14.6 KB | **MERGE** | Overlaps `holidays.js` + `wishesEngine.js`; fold unique helpers into `wishesEngine.js` / `holidays.js` | Minor bundle win (-14 KB JS) | **None** |
| 8 | `companionAssets.js` (22 PNGs) + `companionSvgFactory.js` (18.1 KB) | 18.1 KB JS + 22 PNGs | **MERGE / OPTIMIZE** | One asset strategy per surface: keep SVG factory for Android widgets; convert in-app PNGs to WebP and lazy-`require` by active `companionId` | Significant APK win (typically several MB from PNG→WebP; verify asset sizes) & lower decoded bitmap RAM | **None** |
| 9 | `COCKPIT_MODES` in `src/theme/tokens.js` | ~0.8 KB | **MERGE** | Unify into `AUDIENCE_MODES` via `resolveAudienceMode()`; keep one-way key mapping for existing `cockpit_mode` values | Eliminates split-brain bugs across Home/Settings | **Low** (additive/read-fallback mapping only) |
| 10 | `NotesScreen.js` (46.6 KB) + `StickyNotesScreen.js` (26.5 KB) | 73.1 KB | **MERGE** | Combine into one **Notes Hub** screen with `Sticky | Voice` tabs; keep route names `Notes` and `StickyNotes` as aliases opening the corresponding tab | Simpler navigation, shared export/search UI | **None** (same tables & route aliases) |
| 11 | `database.js` (76 KB), `cloudSyncService.js` (28.7 KB), `migrations/*`, `StatsScreen.js`, `DonutChart.js`, `LiquidBarChart.js`, `devAuthService.js`, `otpService.js`, `widgetTaskHandler.js`, `QuickWidgetOverlayScreen.js`, `WidgetConfigActivityScreen.js` | ~220 KB | **KEEP (LOCKED)** | Proven working core, cloud sync, analytics, dev portal, and native widget/overlay entry points | — | **Zero risk** (untouched) |
| 12 | `src/data/holidays.js` (10.9 KB), `src/data/quotes.js` (11.2 KB) | 22.1 KB | **KEEP (LAZY)** | Needed offline; lazy-load on first Home wish / Calendar / quote access instead of boot path | Minor startup parse win | **None** |
| 13 | `src/dev/DevMonitorOverlay.js`, `devBus.js`, `healthCheck.js` | ~15 KB | **KEEP** | Already lazy-required only when `__DEV__` or `devSession` + flag enabled | Zero cost in normal user sessions | **None** |

### Build-Level Wins (Verify in `app.json` / EAS Config)

- Confirm **Hermes** JS engine is enabled (bytecode precompilation cuts startup time & RAM).
- Add `expo-build-properties` on Android release builds: `enableProguardInReleaseBuilds: true` and `shrinkResources: true`.
- Ship **AAB** (Play App Bundle) or **per-ABI splits** so phones only install `arm64-v8a` native libs instead of all ABIs.
- Convert remaining large raster assets (companions, onboarding art) to **WebP**.

---

## 2. Offline RAG Feasibility Verdict (Should We Use RAG?)

### Reality Check on Mid-Range Android (4–8 GB RAM)

- On a 4–8 GB RAM Android device, the OS typically grants only **~1.5–3.0 GB** realistically to a foreground app before aggressive background killing / OOM pressure.
- Plan Step C's optional LiteRT-LM models already consume **~1.5–2.0 GB** runtime RAM for **Gemma E2B**, and **~3+ GB** for **E4B** (already gated to ≥ 6 GB devices).
- Adding a separate **on-device embedding model** costs another **~100–300 MB** RAM + model download size + CPU/battery during indexing.
- Bundling a dedicated native **vector database** library adds APK size and build complexity for very little benefit on a personal productivity dataset.
- **Data shape matters:** Tasks, classes, meetings, exams, reminders, and short sticky notes are compact structured rows with dates, subjects, and keywords. **Exact & keyword queries (`BM25`) outperform dense embeddings** for `"What is due tomorrow?"` or `"Digital Electronics exam date"`. Semantic embeddings only help meaningfully on long prose Q&A (e.g., multi-page syllabus/handbook PDFs).

### SQLite + FTS5 vs. Lightweight Local RAG

| Dimension | SQLite + FTS5 (BM25) | Lightweight Local RAG (Embeddings + Vector Store) |
|---|---|---|
| **APK size delta** | ~0 MB (built into SQLite; verify flag) | +50–300 MB (model + native runtime/libs) |
| **RAM overhead** | Negligible (< 5 MB) | ~100–300 MB on top of LLM (risky on 4 GB phones) |
| **Cold start impact** | Near zero | Noticeable (model load / index warm-up) |
| **Battery & CPU** | Negligible (fast indexed writes) | High during chunking & embedding PDFs/notes |
| **Structured data accuracy** (tasks, dates, roster, exams) | **Excellent** (exact tokens, dates, BM25 + SQL filters) | Fair (embeddings often blur dates, times & room codes) |
| **Long PDF / syllabus Q&A** | Good with chunked FTS5 ("lexical RAG") | Better for paraphrased/synonym questions |
| **Engineering complexity** | Low (pure SQL + additive migration) | High (native model mgmt, re-indexing, storage) |
| **Cloud Sync impact** | **None** — FTS5 tables are local-only derived indexes | **None** if local-only, but extra backup/sync bloat risk |

### Verdict: **HYBRID (No Always-On Vector DB)**

1. **Tier 1 — Core App (No AI Pack, Always On): SQLite + FTS5**
   - Add additive, local-only external-content **FTS5** virtual tables over `tasks`, `exams`, `recurring_schedule`, `sticky_notes`, and `voice_notes` with BM25 ranking.
   - Powers instant global search and **Assistant Tier 1** offline answers (e.g., *"What's due tomorrow?"*, *"Find my OS notes"*).
   - **Pre-flight check:** Verify FTS5 is compiled into `expo-sqlite` via `SELECT sqlite_compileoption_used('ENABLE_FTS5');` inside `healthCheck.js`; automatically fall back to parameterized `LIKE` queries if unavailable.
2. **Tier 2 — With Optional AI Pack Installed: Lexical RAG (FTS5 → Gemma)**
   - Chunk uploaded syllabus/PDF text into ~500-token chunks stored in a local FTS5 `doc_chunks` table (with page/heading metadata for citations).
   - On question → retrieve top-k chunks via BM25 → feed into Gemma LiteRT-LM prompt with source citations. **Zero embeddings required.**
3. **Opt-In Future Only (≥ 6 GB RAM, user toggle off by default):**
   - If real user testing shows synonym recall issues on large PDFs, optionally load a small quantized embedding model and store vectors as **`BLOB` inside SQLite** with brute-force cosine similarity (plenty fast for < 5,000 chunks) — still **no** separate vector database dependency.
4. **Hard "No":** No always-on embeddings, no background indexing daemons, and zero changes to existing synced tables.

---

## 3. Bug & Missing-Control Checklist (From Live APK Test)

| # | Issue Reported | Root Cause (Verified in Code) | Proposed Fix | Target Files (Future) | Acceptance Test |
|---|---|---|---|---|---|
| 1 | **Widget Studio not pre-arranged** (drag/grid always active) | `CanvasBoard.js` always attaches `PanResponder` handlers and renders grid lines; there is no locked preview vs. edit state | Add `isEditing` state (default **`false`**) in `StudioV2Screen.js`; pass `editable={isEditing}` to `CanvasBoard.js` (`false` = zero pan handlers, no grid lines, no remove zone). Always load `parseLayoutV2(...)` or clean `buildDefaultLayoutV2(sizeId)`. Header shows **"Customize"** ↔ **"Done"** (`Done` runs `persistAll()`). Preview mode shows only size chips, **Pin to Home**, and **Customize** (+ Reset to default inside Customize). | `StudioV2Screen.js`, `CanvasBoard.js`, `gridMath.js` | Open Widget Studio → renders a crisp, static, pre-arranged widget immediately; dragging does nothing until **Customize** is tapped. |
| 2 | **Lost & buried customization** (Style pushed to bottom) | V2 has `const [templateId] = useState(...)` with **no setter** (template picker lost); `ColorWheelPicker` is not used in Studio (only fixed harmonies); companion/mood only cycles on preview tap; `StudioDrawer` uses a bottom tab strip below a long `ScrollView` so Style feels buried | Restore: (a) **Template** picker, (b) **Custom Color** (`ColorWheelPicker` for accent/bg/text → `config.proColors`), (c) **Companion & Mood** picker, (d) **Layout presets** & **Shape**. Move tabs to a **compact sticky segmented strip directly under the preview** (drawer max ~45% height so controls fit without long scrolling). New tab set: **`Layout \| Elements \| Icons \| Style \| Photo \| Wishes`**. Surface `HomeQuickIconDock` shape (`Circle/Squircle/Rounded/Pill`) & color (`Accent/Pastel/Glass/Mix`) in Settings → Appearance. *(Verify on device whether any other legacy option is missed.)* | `StudioV2Screen.js`, `StudioDrawer.js`, `SettingsScreen.js` | Open Customize → every tab is visible immediately beneath the preview; Template, Color Wheel, Companion/Mood, Crop, and Style are all reachable in 1 tap with minimal scrolling. |
| 3 | **Missing Icon / Symbol Picker** | Element icons are hardcoded inside `PALETTE_ELEMENTS` (`ElementsPalette.js`); no picker UI exists | Build shared `src/features/widgetStudio/IconSymbolPicker.js` bottom sheet with two tabs: **Icons** (curated searchable Ionicons grid) and **Symbols / Emoji**. Persist `config.iconOverrides = { [elementKey]: { type: 'ion' \| 'emoji', value } }` inside existing `widget_config_json` (**no DB schema change**). Both `CanvasBoard.js` and `FocusDashboardWidget.js` read override with fallback. Entry points: tap any element in Customize mode → floating chip row **`Icon · Color · Remove`**, plus dedicated **`Icons`** drawer tab. Reuse for Home quick dock & `TRACK_ICON_OPTIONS`. | New `IconSymbolPicker.js`, `CanvasBoard.js`, `FocusDashboardWidget.js`, `StudioDrawer.js` | Tap an element in Customize → tap **Icon** → pick an Ionicon or emoji → preview and pinned Home widget both update identically. |
| 4a | **No visible Camera / PDF / Image Upload button** | Scanner (`runAiDocumentScan` + `AiPlanConfirmSheet` + `ImagePicker` / `DocumentPicker`) is buried inside `SettingsScreen.js` §6 | Extract shared `src/features/scheduleImport/ScheduleScanSheet.js`: pick source (**Camera** via `launchCameraAsync` / **Gallery** / **PDF** via `DocumentPicker`) → choose type (**College Timetable / Work Roster / Exam Schedule**) → `runAiDocumentScan` → `AiPlanConfirmSheet` editable preview → insert into `recurring_schedule` / `deadlines` / `exams`. If AI Pack is not installed, show **"Install AI Pack (optional)"** + **"Enter manually"** prefilled form (never dead-end). Surface 1-tap entry points: **Home header camera icon**, first **Quick Action (`Scan`)**, **Plan/Timetable header `Upload`**, plus Settings link. | New `ScheduleScanSheet.js`, `HomeScreen.js`, `TasksScreen.js`, `CalendarScreen.js`, `SettingsScreen.js` | From Home or Plan, tapping **Scan / Upload** opens the source sheet in 1 tap; works gracefully both with and without the AI Pack installed. |
| 4b | **No clear AI Assistant / Chatbot / Voice entry point** | No dedicated Assistant route exists; voice cleaner (`voiceCleaner.js`) only runs headless | Add hidden route **`Assistant`** (`AssistantScreen.js`): chat bubbles, suggestion chips, mic orb, and confirm cards before any DB write. Displays explicit **`Offline · Tier 1`** (FTS5 + `voiceCleaner` + `intentParser`) or **`Offline · Tier 2`** (Gemma LiteRT-LM) badge. Entry points: persistent header **sparkle/mic** icon on main tabs + center FAB / detached mic orb (per template), with **long-press = instant voice capture**. | New `src/screens/AssistantScreen.js`, `App.js` route, header/dock slots | From any main tab, Assistant is **1 tap away**; long-press mic jumps straight into voice capture and shows cleaned intent preview before saving. |
| 5 | **Voice Notes missing Original / Polished toggle** | `voiceCleaner.js` exists, but `NotesScreen.js` has no UI toggle to compare raw STT vs. cleaned output | Add segmented **`Original | Polished`** toggle per voice note card; store both strings (additive column or JSON field — finalize in `UI_DESIGN_SPEC.md`). | `NotesScreen.js` (or merged Notes Hub), `voiceEngine.js` | Record a messy voice note with fillers/self-correction → toggle smoothly between Original and Polished transcripts. |
| 6 | **Mode split brain (`cockpit_mode` vs. `audience_mode`)** | Home still reads legacy `cockpit_mode` alongside `audience_mode` | Replace all legacy reads with `resolveAudienceMode(settings)` and a single `ModeSwitcher` component. | `HomeScreen.js`, `audienceMode.js`, `SettingsScreen.js`, `OnboardingSlidesScreen.js` | Switching Student / Working Pro / Hybrid updates Home, Plan labels, and Settings immediately with no mismatch. |

### Locked — Do Not Modify
- Stats / Analysis calculations (`StatsScreen.js`, `DonutChart.js`, `LiquidBarChart.js`, `taskWindowEngine.computeDashboardAnalytics`).
- Cloud sync (`cloudSyncService.js`, `cloudConfig.js`, `docs/apps_script_dev_sync.gs`).
- Existing 18 SQLite tables (**additive migrations only**).
- **Developer Portal** (`DeveloperLoginScreen.js`, `DeveloperDashboardScreen.js`) — stays **hidden and locked** behind existing dev authentication; never shown in user Settings lists.

---

## 4. Four Complete Full-App UI Templates (Covering Every Screen)

### Shared Building Blocks & Theme Token Contract (All 4 Templates)

- **Shared overlays/components:**
  - `QuickActionSheet` — Scan Schedule, Ask AI, Voice Note, New Task, Sticky Note, Reminder.
  - `ScheduleScanSheet` — Camera / Gallery / PDF → Type → Parse → `AiPlanConfirmSheet` → Save (or manual fallback).
  - `AssistantScreen` — Chat + Voice Companion + `Offline · Tier 1 / Tier 2` badge + confirm cards.
  - `IconSymbolPicker` — Searchable Ionicons + Symbols/Emoji sheet.
  - `WishBanner` — Driven by `getDailyWish()` (weekday, festival, birthday/anniversary, toggleable).
  - `ModeBadge` — Student / Working Pro / Hybrid using `getAudienceLabels()` (`Classes & Exams` / `Meetings & Deadlines` / `Classes, Meetings & Deadlines`).
- **Existing tokens (`src/theme/tokens.js`):**
  - Surfaces & colors: `theme.bg`, `theme.surface`, `theme.surfaceElevated`, `theme.highlight`, `theme.accent`, `theme.accentSoft`, `theme.accentBorder`, `theme.text`, `theme.textMuted`, `theme.trackBg`, `theme.success`, `theme.warning`, `theme.danger`.
  - Styles & scales: `cardStyle` (`neumorphic` / `glass` / `flat`), `density` (`compact` = 12dp / `spacious` = 16dp padding), `RADIUS` (`sm: 12`, `md: 16`, `lg: 22`, `xl: 28`, `pill: 999`), `SPACING` (`xs: 6`, `sm: 10`, `md: 16`, `lg: 20`, `xl: 24`).
  - Full compatibility with all **4 base surfaces** (`system`, `light`, `dark`, `amoled`) and all **14 color themes** + custom hex.
- **Routes (unchanged + 1 new hidden route):** `Home`, `Tasks` (Plan), `Calendar`, `Stats`, `Settings`, `Notes`, `StickyNotes`, `WidgetStudio`, `ThemeSettings`, plus new hidden route `Assistant`.

---

### Template 1: Bento Focus

#### Design Vibe & Best Fit
- **Visual hierarchy:** Modular 2-column Bento grid of varied tile sizes (`2×1` banner, `1×1` KPI/countdown, `2×2` focus timer, tall tasks list) with clear focal anchoring on the live timer and next action.
- **Default tokens:** `cardStyle: 'neumorphic'`, `density: 'spacious'` (`16dp` pad), `RADIUS.lg` (`22dp`), subtle `accentBorder`, soft elevation shadows in light mode and crisp hairline borders in dark/AMOLED.
- **Dark / Light / AMOLED:** Light Pearl highlights soft neumorphic depth; Obsidian Dark relies on `surfaceElevated` + `accentBorder`; AMOLED switches `bg` to `#000000` with subtle `accentSoft` tile fills.
- **Best fit:** Students and visual planners who love glanceable dashboards and rich customization.

#### Navigation Structure
- **Bottom bar (5 slots):** `Home` | `Plan` | **`(+) Center FAB`** (raised accent circle → `QuickActionSheet`: Scan, Ask AI, Voice, Task, Sticky) | `Notes` | `Stats`.
- **Settings:** Tapped via user **Avatar** in Home header (top-left).
- **1-tap Upload & AI:** Home header right holds **`[📷 Scan]`** and **`[✦ AI]`** icons; center FAB also puts **Scan** and **Ask AI** as top actions (long-press FAB = instant voice capture).

#### 1.1 Onboarding / Mode Select
```
┌──────────────────────────────────┐
│  ● ● ○        AMG Focus Flow     │
│                                  │
│  How do you plan your day?       │
│  ┌────────────┐ ┌──────────────┐ │
│  │  [school]  │ │ [briefcase]  │ │
│  │  Student   │ │ Working Pro  │ │
│  │  Classes & │ │ Meetings &   │ │
│  │  Exams     │ │ Deadlines    │ │
│  └────────────┘ └──────────────┘ │
│  ┌────────────────────────────┐  │
│  │  [layers]  Hybrid Mode     │  │
│  │  Balance classes & work    │  │
│  └────────────────────────────┘  │
│                                  │
│  Name:   [ Alex               ]  │
│  Region: [ Tamil Nadu, India ▾]  │
│                                  │
│  ┌────────────────────────────┐  │
│  │ 📷 Scan timetable now      │  │
│  └────────────────────────────┘  │
│        [ Skip ]   [ Continue → ] │
└──────────────────────────────────┘
```
- **Layout spec:** 2-up bento cards for `Student` (`school-outline`) & `Working Pro` (`briefcase-outline`), wide bento card for `Hybrid` (`layers-outline`) with `accentBorder` glow on selection.
- Compact inline Name & Region inputs (`NeuRecessed` style using `theme.trackBg`).
- Optional **Scan timetable now** card opens `ScheduleScanSheet` (Camera / Gallery / PDF) immediately without blocking onboarding.
- Writes `audience_mode` (unified via `resolveAudienceMode`) + `user_name` + `user_state`/`user_country`.

#### 1.2 Home Dashboard
```
┌──────────────────────────────────┐
│ (A) Hi Alex  [Student]  [📷][✦] │
│ ┌──────────────────────────────┐ │
│ │ ✨ Happy Friday — Deep focus │ │  ← WishBanner
│ └──────────────────────────────┘ │
│ ┌──────────────┐ ┌─────────────┐ │
│ │  NOW / NEXT  │ │ EXAM / T-5  │ │
│ │  25:00  ▶    │ │ Digital Elec│ │
│ │  OS Lecture  │ │ 62% ready   │ │
│ └──────────────┘ └─────────────┘ │
│ ┌──────────────┐ ┌─────────────┐ │
│ │ TOP TASKS    │ │ STICKY NOTE │ │
│ │ ○ Lab report │ │ Buy graph   │ │
│ │ ○ Read Ch.4  │ │ paper @5pm  │ │
│ │ ● Quiz prep  │ │    [📌 Pin] │ │
│ └──────────────┘ └─────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ [⊞ Studio] [🎨 Theme] [⏰]   │ │
│ └──────────────────────────────┘ │
│ Home   Plan   ( + )  Notes Stats │
└──────────────────────────────────┘
```
- **Layout spec:** Header holds Avatar (→ Settings), `ModeBadge`, **Scan (`camera-outline`)**, and **AI (`sparkles-outline`)**.
- Full-width `WishBanner` (`theme.accentSoft`), 2×2 bento core: **Now/Next Timer** + **Exam/Sprint Countdown**, **Top Tasks** + **Sticky Preview** with 1-tap Pin.
- Bottom utility strip links to `WidgetStudio`, `ThemeSettings`, and Reminders; modals mount only when opened.
- Center raised `(+)` FAB uses `theme.accent`; tap opens `QuickActionSheet`, long-press launches instant voice capture.

#### 1.3 Plan (Tasks, Timetable & Exam/Sprint Planner)
```
┌──────────────────────────────────┐
│ Plan      [Student]  [📷 Upload] │
│ ┌────────┬───────────┬─────────┐ │
│ │ Tasks  │ Timetable │  Exams  │ │
│ └────────┴───────────┴─────────┘ │
│ Today · Fri 02 Jan     [+ Add]   │
│ ┌──────────────────────────────┐ │
│ │ 09:00  OS Lecture     Rm 204 │ │
│ │ 11:00  DBMS Lab       Lab 3  │ │
│ └──────────────────────────────┘ │
│ Upcoming Exams / Sprints         │
│ ┌──────────────┐ ┌─────────────┐ │
│ │ Digital Elec │ │ Algo Quiz   │ │
│ │ 5 days left  │ │ 9 days left │ │
│ └──────────────┘ └─────────────┘ │
│ ─ ─ Upload Flow (bottom sheet) ─ │
│ [1 Source: Cam | Gallery | PDF ] │
│ [2 Parsing… (Tier 2 or Manual) ] │
│ [3 Confirm editable rows → Save] │
│ Home   Plan   ( + )  Notes Stats │
└──────────────────────────────────┘
```
- **Layout spec:** Header right hosts prominent pill **`Upload`** button (`theme.accent`) launching `ScheduleScanSheet`.
- Segmented bar switches `Tasks | Timetable | Exams` (label auto-adapts to `Sprints` in Working Pro mode via `getAudienceLabels()`).
- Confirm sheet (`AiPlanConfirmSheet`) displays editable rows (title, day, start/end time, room/tag) with checkbox toggles before writing to `recurring_schedule` / `deadlines` / `exams`.
- Empty AI Pack path shows **"Install AI Pack (optional)"** + **"Add manually"** fallback.

#### 1.4 Widget Studio (Pre-Arranged Preview → Customize)
```
  PREVIEW MODE (default on open)       CUSTOMIZE MODE (after "Customize")
┌──────────────────────────────────┐ ┌──────────────────────────────────┐
│ ‹  Widget Studio    [Customize]  │ │ ‹  Widget Studio       [Done]    │
│  (2×1) (4×2) [4×3] (2×2)         │ │ ┌──────────────────────────────┐ │
│ ┌──────────────────────────────┐ │ │ │ ░░░░░ [Timer] ░░░ [Ring] ░░░ │ │
│ │  25:00  OS Lecture    (68%)  │ │ │ │ ░░░░░ [Tasks] ░░░ [Wish] ░░░ │ │
│ │  ○ Lab report   ○ Ch.4       │ │ │ └──────────────────────────────┘ │
│ │  ✨ Stay steady today!   [🎤] │ │ │  Selected: [Icon][Color][Remove] │
│ └──────────────────────────────┘ │ │ [Lay|Elem|Icons|Style|Photo|Wish]│
│                                  │ │ ┌──────────────────────────────┐ │
│  Clean default layout loaded.    │ │ │ (Color wheel / Crop / Icons) │ │
│  Drag disabled until Customize.  │ │ │ [Reset to default]           │ │
│ ┌──────────────────────────────┐ │ │ └──────────────────────────────┘ │
│ │        📌 Pin to Home        │ │ │ Sheet: [Icons(search)|Emoji]     │
│ └──────────────────────────────┘ │ └──────────────────────────────────┘
```
- **Layout spec:** Opens **locked** (`isEditing = false`): static pre-arranged preview, size chips (`2×1 / 4×2 / 4×3 / 2×2`), **Pin to Home**, and **Customize**.
- Tapping **Customize** switches button to **Done**, enables grid lines, drag/snap/drop-to-remove, and shows sticky **compact top tab strip** right under the preview: **`Layout | Elements | Icons | Style | Photo | Wishes`**.
- Tapping any element pops floating chip bar **`Icon · Color · Remove`** (`Icon` opens `IconSymbolPicker`; `Color` opens `ColorWheelPicker`).
- `Photo` tab runs exact aspect-ratio smart crop (`photoCrop.js`); `Layout` includes Template picker + Reset to default arrangement.

#### 1.5 Sticky Notes & Voice Notes
```
┌──────────────────────────────────┐
│ Notes            [+ New] [✦ AI] │
│ ┌───────────────┬──────────────┐ │
│ │    Sticky     │    Voice     │ │
│ └───────────────┴──────────────┘ │
│ ┌──────────────┐ ┌─────────────┐ │
│ │ [S] Buy pen  │ │ [M] OS ch.4 │ │
│ │ & lab sheets │ │ key points  │ │
│ │     [Style]  │ │   [📌 Pin]  │ │
│ └──────────────┘ └─────────────┘ │
│ Voice Notes (when Voice tab)     │
│ ┌──────────────────────────────┐ │
│ │ 0:34  "Submit lab tomorrow"  │ │
│ │ [Original | ●Polished] [▶]   │ │
│ │ Polished: Submit OS lab Fri  │ │
│ └──────────────────────────────┘ │
│        ( 🎤 Hold to record )     │
│ Home   Plan   ( + )  Notes Stats │
└──────────────────────────────────┘
```
- **Layout spec:** Unified **Notes Hub** (keeps route aliases `Notes` & `StickyNotes`).
- Sticky tab: 2-column bento pastel board with S (`2×2`) / M (`3×2`) / L (`4×2`) size presets, `StickyStylePopup`, and 1-tap Pin.
- Voice tab: each card has **`Original | Polished`** toggle comparing raw STT vs. `voiceCleaner.js` output + play/share/export (`noteExportService` merged).

#### 1.6 AI Assistant / Chatbot & Voice Companion
```
┌──────────────────────────────────┐
│ ‹ Assistant [Offline · Tier 1]   │
│ ┌──────────────────────────────┐ │
│ │ 🤖 Hi! Ask about your day,   │ │
│ │    exams, or scan a schedule.│ │
│ └──────────────────────────────┘ │
│               ┌────────────────┐ │
│               │ Due tomorrow?  │ │
│               └────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ 2 items due Sat 03 Jan:      │ │
│ │ • OS Lab report (Urgent)     │ │
│ │ • DBMS Quiz Ch.3             │ │
│ │ [Add Reminder]  [Open Plan]  │ │
│ └──────────────────────────────┘ │
│ [Due tomorrow?][Plan exam week]  │
│ [Scan timetable]                 │
│ ┌───────────────────────┬──────┐ │
│ │ Ask or type…          │  🎤  │ │
│ └───────────────────────┴──────┘ │
└──────────────────────────────────┘
```
- **Layout spec:** Explicit badge shows **`Offline · Tier 1`** (FTS5 + `voiceCleaner` + `intentParser`) or **`Offline · Tier 2`** (Gemma LiteRT-LM when installed).
- AI-proposed writes (tasks, timetable rows, study blocks) render as **Confirm Cards** — nothing mutates SQLite until the user taps **Save**.
- Horizontal suggestion chips above composer; mic orb handles press/hold voice capture with live cleaned preview.

#### 1.7 Stats / Analysis *(Logic Locked — Reskin Only)*
```
┌──────────────────────────────────┐
│ Stats                 [Week ▾]   │
│ ┌──────────────┐ ┌─────────────┐ │
│ │  ┌────────┐  │ │  12d 🔥     │ │
│ │  │  74%   │  │ │  Streak     │ │
│ │  └────────┘  │ │  8.5h week  │ │
│ └──────────────┘ └─────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ Liquid Bars (Mon–Sun)        │ │
│ │  ▁  ▃  ▅  ▇  ▆  ▄  ▂        │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ Focus Heatmap                │ │
│ │ ░▒▓█▓▒░  ▒▓█▓▒░  ░▒█▓▒       │ │
│ └──────────────────────────────┘ │
│ Home   Plan   ( + )  Notes Stats │
└──────────────────────────────────┘
```
- **Layout spec:** Existing `StatsScreen.js`, `DonutChart.js`, `LiquidBarChart.js`, and `computeDashboardAnalytics()` remain **100% locked**.
- Reskinned strictly in Bento `RADIUS.lg` neumorphic tiles using `theme.accent` and `theme.liquidStops`.

#### 1.8 Settings *(Developer Portal Remains Hidden & Locked)*
```
┌──────────────────────────────────┐
│ ‹ Settings                       │
│ ┌──────────────────────────────┐ │
│ │ (A) Alex · student@local     │ │  ← Account
│ └──────────────────────────────┘ │
│ APPEARANCE                       │
│ ┌──────────────┐ ┌─────────────┐ │
│ │ 🎨 Theme Kit │ │ ⊞ Widget    │ │
│ │ Coral · Light│ │   Studio    │ │
│ └──────────────┘ └─────────────┘ │
│ • Companion & Mood               │
│ • Home Dock Shape & Color        │
│ MODE & RITUALS                   │
│ • Mode (Student / Work / Hybrid) │
│ • Work Hours & Daily Wishes      │
│ • Notifications & Smart Rituals  │
│ DATA & AI                        │
│ • Schedule Import & AI Pack      │
│ • Security & Biometric Lock      │
│ • About AMG Focus Flow           │
└──────────────────────────────────┘
```
- **Layout spec:** Top bento row for Account, Theme Kit, and Widget Studio; grouped rows below for Companion, Home Dock shape/color, Mode & Work Hours, Daily Wishes, Notifications, Schedule Import & optional AI Pack, Security, and About.
- **No Developer Portal entry** in user Settings (stays hidden/locked behind existing dev authentication).

---

### Template 2: One UI Clean Card

#### Design Vibe & Best Fit
- **Visual hierarchy:** Samsung One UI-inspired layout — **top ~30% calm collapsing header** holds big greeting/title + context; **bottom ~70% thumb zone** holds full-width single-column cards and grouped list containers.
- **Default tokens:** `cardStyle: 'flat'`, `density: 'spacious'` (`16dp` pad), `RADIUS.xl` (`28dp`), clean `theme.border` separators, generous vertical rhythm.
- **Dark / Light / AMOLED:** Light Pearl feels crisp and airy; Obsidian & AMOLED use `#000000` / `#14161B` backgrounds with flat elevated `#11151E` / `#252932` grouped cards — virtually zero shadow overhead.
- **Best fit:** One-handed phone users, simplicity-first fans, and fast everyday reliability.

#### Navigation Structure
- **Bottom bar (4 tabs):** `Home` | `Plan` | `Notes` | `Stats`.
- **Settings:** Gear icon in top header right.
- **1-tap Upload & AI:** Prominent rounded pill bar in Home header area **`[ 📷 Scan ] [ ✦ AI ]`** (also echoed as compact icons in Plan & Notes headers).

#### 2.1 Onboarding / Mode Select
```
┌──────────────────────────────────┐
│                                  │
│         Welcome to               │
│       AMG Focus Flow             │  ← Large top title area
│      Pick your daily mode        │
│                                  │
│ ┌──────────────────────────────┐ │
│ │ [school] Student          ●  │ │
│ │ Classes, exams & study plans │ │
│ ├──────────────────────────────┤ │
│ │ [briefcase] Working Pro   ○  │ │
│ │ Meetings, sprints & hours    │ │
│ ├──────────────────────────────┤ │
│ │ [layers] Hybrid           ○  │ │
│ │ Both school & work together  │ │
│ └──────────────────────────────┘ │
│  Name:   [ Alex               ]  │
│  Region: [ Tamil Nadu, India ▾]  │
│  [ 📷 Scan timetable (optional) ]│
│  [          Get Started        ] │
└──────────────────────────────────┘
```
- **Layout spec:** Single One UI grouped card (`RADIUS.xl`) holding all 3 mode rows with crisp hairline dividers and radio indicator on the right (easy right-thumb reach).
- Top ~30% breathing room keeps options comfortably in the lower half of tall screens.
- Optional **Scan timetable** pill button directly above the full-width primary CTA.

#### 2.2 Home Dashboard
```
┌──────────────────────────────────┐
│                       [⚙]        │
│      Good Morning, Alex          │  ← Collapsing One UI title
│    [Student] · ✨ Happy Friday   │  ← ModeBadge + WishBanner
│       [ 📷 Scan ]  [ ✦ AI ]      │
│                                  │
│ ┌──────────────────────────────┐ │
│ │ NOW · 25:00  OS Lecture  [▶] │ │
│ │ Next: DBMS Lab @ 11:00       │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ Top Tasks               [+ ] │ │
│ │ ○ OS Lab report              │ │
│ │ ○ Read Chapter 4             │ │
│ ├──────────────────────────────┤ │
│ │ Exam Countdown: 5d left      │ │
│ │ Digital Electronics (62%)    │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ 📌 Sticky: Buy graph paper   │ │
│ └──────────────────────────────┘ │
│  Home     Plan     Notes   Stats │
└──────────────────────────────────┘
```
- **Layout spec:** Large collapsing header displays greeting, `ModeBadge`, compact `WishBanner` line, and **2-button pill bar** `[📷 Scan] [✦ AI]` (always 1 tap away).
- Single-column stacked `RADIUS.xl` cards: Now/Next focus card, combined Top Tasks + Exam/Sprint card, and single-row Sticky preview card (tap → Notes Hub).
- All interactive rows stay in the lower 70% thumb zone with ≥ 48dp touch targets.

#### 2.3 Plan (Tasks, Timetable & Exam/Sprint Planner)
```
┌──────────────────────────────────┐
│               [📷 Upload] [✦]    │
│          Your Schedule           │
│     Classes & Exams · Fri 02     │
│                                  │
│   [ Tasks ] [Timetable] [Exams]  │
│ ┌──────────────────────────────┐ │
│ │ 09:00  OS Lecture · Rm 204   │ │
│ ├──────────────────────────────┤ │
│ │ 11:00  DBMS Lab · Lab 3      │ │
│ ├──────────────────────────────┤ │
│ │ 14:00  Mentor Sync · Online  │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ Digital Elec · 5d left  62%  │ │
│ └──────────────────────────────┘ │
│ ─ ─ Upload Flow (bottom sheet) ─ │
│ Cam/Gallery/PDF → Parse → Edit   │
│ rows & Save (or manual fallback) │
│  Home     Plan     Notes   Stats │
└──────────────────────────────────┘
```
- **Layout spec:** Collapsing title adapts label automatically via `getAudienceLabels()` (`Classes & Exams` / `Meetings & Deadlines` / `Hybrid`).
- Single grouped card per day/section; right-aligned **`Upload`** pill triggers `ScheduleScanSheet` → `AiPlanConfirmSheet` with editable checkboxes before insert.
- Bottom floating **`+ Add`** pill optional when scrolled down.

#### 2.4 Widget Studio (Pre-Arranged Preview → Customize)
```
  PREVIEW MODE (default on open)       CUSTOMIZE MODE (after "Customize")
┌──────────────────────────────────┐ ┌──────────────────────────────────┐
│ ‹                     [Customize]│ │ ‹   Editing 4×3          [Done]  │
│          Widget Studio           │ │ ┌──────────────────────────────┐ │
│    (2×1) (4×2) [4×3] (2×2)       │ │ │ ··· Timer ··· Ring ···       │ │
│ ┌──────────────────────────────┐ │ │ │ ··· Tasks ··· Wish ··· [🎤]  │ │
│ │ 25:00  OS Lecture     (68%)  │ │ │ └──────────────────────────────┘ │
│ │ ○ Lab report   ○ Ch.4        │ │ │ Chip: [ Icon · Color · Remove ]  │
│ │ ✨ Stay steady today!   [🎤] │ │ │ [Lay|Elem|Icons|Style|Photo|Wish]│
│ └──────────────────────────────┘ │ │ ┌──────────────────────────────┐ │
│  Preview locked · clean default  │ │ │ Grouped controls (flat card) │ │
│ ┌──────────────────────────────┐ │ │ │ • Template  • Color Wheel    │ │
│ │        Pin to Home           │ │ │ │ • Companion • Crop • Reset   │ │
│ └──────────────────────────────┘ │ │ └──────────────────────────────┘ │
└──────────────────────────────────┘ └──────────────────────────────────┘
```
- **Layout spec:** Preview mode uses One UI breathing room with a **single full-width Pin button** and header **Customize** CTA; zero drag handles until Customize is tapped.
- Customize mode places a compact sticky segmented strip directly under the preview: **`Layout | Elements | Icons | Style | Photo | Wishes`**.
- Tapping an element shows the **`Icon · Color · Remove`** pill above the tab strip; `Icon` opens `IconSymbolPicker`. Flat grouped cards keep scrolling minimal.

#### 2.5 Sticky Notes & Voice Notes
```
┌──────────────────────────────────┐
│                    [+ New] [✦]   │
│          Notes & Voice           │
│     [ Sticky ]     [ Voice ]     │
│ ┌──────────────────────────────┐ │
│ │ [S] Buy graph paper & pens   │ │
│ │                        [Pin] │ │
│ ├──────────────────────────────┤ │
│ │ [M] OS Ch.4 revision points  │ │
│ │                [Style] [Pin] │ │
│ └──────────────────────────────┘ │
│ Voice Tab Card:                  │
│ ┌──────────────────────────────┐ │
│ │ 0:34 · Fri 09:12       [ ▶ ] │ │
│ │ ( Original | ● Polished )    │ │
│ │ Submit OS lab report Friday  │ │
│ └──────────────────────────────┘ │
│  Home     Plan     Notes   Stats │
└──────────────────────────────────┘
```
- **Layout spec:** Full-width grouped cards separated by clean hairlines; thumb-friendly right-aligned `Pin` / `Style` / `▶` controls.
- Voice cards embed a crisp pill toggle **`Original | Polished`** directly beneath the timestamp; sticky presets S/M/L inside `StickyStylePopup`.

#### 2.6 AI Assistant / Chatbot & Voice Companion
```
┌──────────────────────────────────┐
│ ‹  Assistant  [Offline · Tier 1] │
│ ┌──────────────────────────────┐ │
│ │ Ask about tasks, exams, or   │ │
│ │ upload a timetable photo.    │ │
│ └──────────────────────────────┘ │
│               ┌────────────────┐ │
│               │ Plan exam week │ │
│               └────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ Draft 5-day plan (confirm):  │ │
│ │ • Sat: OS Ch.1–2 (2h)        │ │
│ │ • Sun: Digital Elec (2h)     │ │
│ │ [ Reject ]     [ Save Plan ] │ │
│ └──────────────────────────────┘ │
│ (Due tomorrow?) (Scan timetable) │
│ ┌───────────────────────┬──────┐ │
│ │ Message assistant…    │  🎤  │ │
│ └───────────────────────┴──────┘ │
└──────────────────────────────────┘
```
- **Layout spec:** Flat high-contrast bubbles (`theme.surfaceElevated` vs. `theme.accentSoft`), `Offline · Tier 1 / Tier 2` status chip in header.
- Bottom-anchored composer and suggestion pills sit comfortably in the One UI thumb zone; confirm cards require explicit tap before DB writes.

#### 2.7 Stats / Analysis *(Logic Locked — Reskin Only)*
```
┌──────────────────────────────────┐
│             Insights             │
│           This Week ▾            │
│ ┌──────────────────────────────┐ │
│ │    ( 74% )    8.5h focused   │ │
│ │               12-day streak  │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │  ▁  ▃  ▅  ▇  ▆  ▄  ▂  Bars   │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │  ░▒▓█▓▒░  ▒▓█▓▒░  Heatmap    │ │
│ └──────────────────────────────┘ │
│  Home     Plan     Notes   Stats │
└──────────────────────────────────┘
```
- **Layout spec:** Logic locked identically to existing `StatsScreen.js`; full-width `RADIUS.xl` flat grouped cards with generous spacing.

#### 2.8 Settings *(Developer Portal Remains Hidden & Locked)*
```
┌──────────────────────────────────┐
│ ‹           Settings             │
│ ┌──────────────────────────────┐ │
│ │ (A) Alex · Account & Sync  › │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ Appearance & Theme         › │ │
│ ├──────────────────────────────┤ │
│ │ Companion & Mood           › │ │
│ ├──────────────────────────────┤ │
│ │ Home Dock Style & Color    › │ │
│ ├──────────────────────────────┤ │
│ │ Widget Studio              › │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ Mode, Work Hours & Wishes  › │ │
│ ├──────────────────────────────┤ │
│ │ Notifications & Rituals    › │ │
│ ├──────────────────────────────┤ │
│ │ Schedule Import & AI Pack  › │ │
│ ├──────────────────────────────┤ │
│ │ Security & Biometric Lock  › │ │
│ ├──────────────────────────────┤ │
│ │ About AMG Focus Flow       › │ │
│ └──────────────────────────────┘ │
└──────────────────────────────────┘
```
- **Layout spec:** Classic One UI grouped card sections with subtle dividers and right chevrons — zero clutter, fast scanability.
- **No Developer Portal item** exposed here (stays hidden & locked).

---

### Template 3: Floating Dock Minimal

#### Design Vibe & Best Fit
- **Visual hierarchy:** Ultra-calm **Zen Minimal** canvas with generous whitespace, single primary focus card per viewport, and zero heavy chrome.
- **Default tokens:** `cardStyle: 'flat'` (subtle `'glass'` on floating dock only), `density: 'compact'` (`12dp` pad inside cards, wide outer margins), `RADIUS.xl` / `RADIUS.pill`.
- **Dark / Light / AMOLED:** **AMOLED-first** (`#000000` background, whisper-thin `accentBorder`, glowing `accent` mic orb); equally clean in Light Pearl (`#EEF0F4`).
- **Best fit:** Minimalists, deep-focus workers, and lower-RAM devices prioritizing raw speed and lowest render cost.

#### Navigation Structure
- **No full-width tab bar.** Floating pill dock centered near bottom: **`( Home | Plan | Notes | Stats )`** + detached circular **`( 🎤/✦ )` AI Mic Orb** to its right.
  - Tap orb → opens **`Assistant`**.
  - Long-press orb → instant voice capture (`voiceCleaner` + `intentParser`).
  - Swipe up on pill dock → opens `QuickActionSheet` (Scan, Ask AI, Voice, Task, Sticky, Reminder).
- **1-tap Upload & Settings:** Home header left holds **`[📷]`** (Scan — first icon); header right holds **`[⚙]`** (Settings).

#### 3.1 Onboarding / Mode Select
```
┌──────────────────────────────────┐
│                                  │
│         AMG Focus Flow           │
│       Calm, offline, fast.       │
│                                  │
│  ┌────────────────────────────┐  │
│  │  [school]    Student       │  │
│  └────────────────────────────┘  │
│  ┌────────────────────────────┐  │
│  │  [briefcase] Working Pro   │  │
│  └────────────────────────────┘  │
│  ┌────────────────────────────┐  │
│  │  [layers]    Hybrid        │  │
│  └────────────────────────────┘  │
│                                  │
│  Alex · Tamil Nadu, India ▾      │
│                                  │
│      📷 Scan timetable first     │
│          ( Continue → )          │
└──────────────────────────────────┘
```
- **Layout spec:** Wide open spacing, 3 clean bordered mode pills, minimal text, inline editable name/region line, text link to `ScheduleScanSheet`, floating pill **Continue** button.

#### 3.2 Home Dashboard
```
┌──────────────────────────────────┐
│ [📷]        [Student]       [⚙] │
│                                  │
│  ✨ Happy Friday — Steady pace   │  ← Quiet wish line
│                                  │
│ ┌──────────────────────────────┐ │
│ │            25:00             │ │
│ │          OS Lecture          │ │
│ │          ( Start )           │ │
│ └──────────────────────────────┘ │
│                                  │
│  NEXT UP                         │
│  ○ OS Lab report        [T-5d]   │
│  ○ Read Chapter 4                │
│                                  │
│  📌 Buy graph paper              │
│                                  │
│   ╭────────────────────╮  ╭──╮   │
│   │ ⌂  ◫  ✎  ◔         │  │✦ │   │
│   ╰────────────────────╯  ╰──╯   │
└──────────────────────────────────┘
```
- **Layout spec:** Minimal top bar: **Scan** icon first on left, `ModeBadge` center, **Settings** gear right.
- Quiet single-line `WishBanner`, large hero timer card with centered numeral and single pill button, uncluttered 2-row task preview with exam countdown chip, 1-line sticky snippet.
- Floating pill dock (`Home | Plan | Notes | Stats`) uses minimal icons with zero extra elevation; detached circular **`✦/🎤` orb** floats right.

#### 3.3 Plan (Tasks, Timetable & Exam/Sprint Planner)
```
┌──────────────────────────────────┐
│ [📷]         Plan           [⚙] │
│    Tasks  ·  Timetable  ·  Exams │
│                                  │
│  09:00  OS Lecture        Rm 204 │
│  ──────────────────────────────  │
│  11:00  DBMS Lab          Lab 3  │
│  ──────────────────────────────  │
│  ○  OS Lab report         Urgent │
│  ○  Digital Elec · 5d left  62%  │
│                                  │
│  [+ Add]                         │
│ ─ ─ Upload Flow (bottom sheet) ─ │
│ Cam/Gallery/PDF → Parse → Edit   │
│ confirm list → Save              │
│                                  │
│   ╭────────────────────╮  ╭──╮   │
│   │ ⌂  ◫  ✎  ◔         │  │✦ │   │
│   ╰────────────────────╯  ╰──╯   │
└──────────────────────────────────┘
```
- **Layout spec:** Text-only hairline-separated rows (ultra-fast FlatList rendering, minimal View nesting).
- Header left camera icon opens `ScheduleScanSheet` immediately; underline tabs switch `Tasks · Timetable · Exams/Sprints`.

#### 3.4 Widget Studio (Pre-Arranged Preview → Customize)
```
  PREVIEW MODE (default on open)       CUSTOMIZE MODE (after "Customize")
┌──────────────────────────────────┐ ┌──────────────────────────────────┐
│ ‹                     [Customize]│ │ ‹                         [Done] │
│   2×1   4×2   [4×3]   2×2        │ │ ┌──────────────────────────────┐ │
│                                  │ │ │ ·· Timer ·· Ring ·· Tasks ·· │ │
│ ┌──────────────────────────────┐ │ │ │ ·· Wish  ·· [🎤]  ·········· │ │
│ │ 25:00  OS Lecture     (68%)  │ │ │ └──────────────────────────────┘ │
│ │ ○ Lab report   ○ Ch.4        │ │ │  [Icon] [Color] [Remove]       │
│ │ ✨ Stay steady today!   [🎤] │ │ │  Lay · Elem · Icon · Sty · Pho │
│ └──────────────────────────────┘ │ │  ───────────────────────────── │
│                                  │ │  (Focused single control row)  │
│                                  │ │  [Reset]          [Pick Photo] │
│           ( Pin Widget )         │ │  Sheet: IconSymbolPicker       │
└──────────────────────────────────┘ └──────────────────────────────────┘
```
- **Layout spec:** Pure canvas focus with zero chrome in preview mode; pre-arranged default layout locked until **Customize** is tapped.
- Customize mode adds compact text tab bar (`Layout · Elements · Icons · Style · Photo · Wishes`) directly below preview; tapping an element surfaces `Icon · Color · Remove` pills.

#### 3.5 Sticky Notes & Voice Notes
```
┌──────────────────────────────────┐
│ [+]       Sticky · Voice    [⚙] │
│                                  │
│  ┌────────────────────────────┐  │
│  │ Buy graph paper & pens [S] │  │
│  └────────────────────────────┘  │
│  ┌────────────────────────────┐  │
│  │ 0:34 · Voice note    [ ▶ ] │  │
│  │ Orig | ●Polished           │  │
│  │ Submit OS lab report Fri   │  │
│  └────────────────────────────┘  │
│                                  │
│   ╭────────────────────╮  ╭──╮   │
│   │ ⌂  ◫  ✎  ◔         │  │🎤│   │
│   ╰────────────────────╯  ╰──╯   │
└──────────────────────────────────┘
```
- **Layout spec:** Clean stacked cards, minimal icon badges for S/M/L sticky presets and Pin; inline **`Orig | Polished`** toggle on voice notes.
- Note: while on Notes tab, the floating orb visually hints `🎤` for 1-tap recording (tap = Assistant, long-press = instant record).

#### 3.6 AI Assistant / Chatbot & Voice Companion
```
┌──────────────────────────────────┐
│ ‹  Assistant   · Offline Tier 1  │
│                                  │
│  You                             │
│  What's due tomorrow?            │
│                                  │
│  Assistant                       │
│  2 items due Sat 03 Jan:         │
│  • OS Lab report (Urgent)        │
│  • DBMS Quiz Ch.3                │
│  [Add reminder]  [Open plan]     │
│                                  │
│  · Plan exam week  · Scan sheet  │
│  ──────────────────────────────  │
│  Ask anything…            ( 🎤 ) │
└──────────────────────────────────┘
```
- **Layout spec:** Editorial message layout (no heavy bubble boxes — fastest text rendering & maximum AMOLED contrast).
- Inline confirm actions before any DB write; explicit `Offline Tier 1 / Tier 2` indicator in header.

#### 3.7 Stats / Analysis *(Logic Locked — Reskin Only)*
```
┌──────────────────────────────────┐
│           Stats · Week ▾         │
│             ( 74% )              │
│       8.5h focus · 12d streak    │
│                                  │
│   ▁  ▃  ▅  ▇  ▆  ▄  ▂            │
│   ░▒▓█▓▒░  ▒▓█▓▒░  ░▒█▓▒         │
│                                  │
│   ╭────────────────────╮  ╭──╮   │
│   │ ⌂  ◫  ✎  ◔         │  │✦ │   │
│   ╰────────────────────╯  ╰──╯   │
└──────────────────────────────────┘
```
- **Layout spec:** Identical locked stats logic rendered directly against the calm canvas with thin dividers instead of nested cards.

#### 3.8 Settings *(Developer Portal Remains Hidden & Locked)*
```
┌──────────────────────────────────┐
│ ‹  Settings                      │
│  Account & Sync                › │
│  Theme & AMOLED                › │
│  Companion & Dock              › │
│  Widget Studio                 › │
│  Mode, Work Hours & Wishes     › │
│  Notifications & Rituals       › │
│  Schedule Import & AI Pack     › │
│  Security & Lock               › │
│  About                         › │
└──────────────────────────────────┘
```
- **Layout spec:** Clean single-line list with hairline dividers — lowest render cost, quickest scan.
- **No Developer Portal row** visible to users (stays hidden & locked).

---

### Template 4: Split Action Cockpit

#### Design Vibe & Best Fit
- **Visual hierarchy:** High-efficiency **two-zone split screen** — top **~40% "Now Cockpit"** pinned summary (active timer, next class/meeting, exam/sprint countdown, wish ticker); bottom **~60% scrollable action list**; persistent **Action Rail** pinned right above the tab bar.
- **Default tokens:** `cardStyle: 'glass'`, `borderGlow: 'vibrant'` (toned to `'subtle'` on light mode), `density: 'compact'` (`12dp` pad), `RADIUS.md` (`16dp`).
- **Dark / Light / AMOLED:** Built for vivid Obsidian Dark & AMOLED glow accents; light mode softens glass tint using `theme.surfaceElevated` + `theme.accentBorder`.
- **Best fit:** Working Pros, Hybrid users, and power users who want maximum live context and **every** core action 1 tap away without opening sheets.

#### Navigation Structure
- **Persistent Action Rail** (5 compact chips pinned above tab bar on Home/Plan/Notes): **`[ 📷 Scan ] [ ✦ AI ] [ 🎤 Voice ] [ + Task ] [ 📌 Sticky ]`**.
- **Bottom tab bar (5 tabs):** `Home` | `Plan` | `Notes` | `Stats` | `Settings`.
- **1-tap Upload & AI:** Always visible on the Action Rail (`Scan` and `AI` + dedicated `Voice` button) with zero hunting.

#### 4.1 Onboarding / Mode Select
```
┌──────────────────────────────────┐
│ AMG Focus Flow · Cockpit Setup   │
│ ┌──────────────────────────────┐ │
│ │  Preview: [Student] T-5d     │ │
│ │  NOW: 25:00  │ NEXT: Lab 11  │ │
│ └──────────────────────────────┘ │
│ SELECT PROFILE                   │
│ [school] Student      [active]   │
│ [briefcase] Working Pro          │
│ [layers] Hybrid                  │
│ Name: [ Alex ] Region: [ TN/IN ] │
│ [ 📷 Import Timetable / Roster ] │
│ ┌──────────────────────────────┐ │
│ │       Launch Cockpit →       │ │
│ └──────────────────────────────┘ │
└──────────────────────────────────┘
```
- **Layout spec:** Live mini-cockpit preview at top updates instantly as you toggle `Student / Working Pro / Hybrid` (`getAudienceLabels()`).
- Direct `Import Timetable / Roster` button opens `ScheduleScanSheet` immediately during setup.

#### 4.2 Home Dashboard
```
┌──────────────────────────────────┐
│ ┌─ NOW COCKPIT (~40%) ─────────┐ │
│ │ [Hybrid]  ✨ Happy Friday    │ │
│ │  25:00 ▶  │ OS Lecture @09   │ │
│ │  T-5d Exam│ 62% ready        │ │
│ └──────────────────────────────┘ │
│ ┌─ SCROLL LIST (~60%) ─────────┐ │
│ │ TODAY'S QUEUE                │ │
│ │ ○ Lab report         [Urgent]│ │
│ │ ○ Client sync prep   [Work]  │ │
│ │ ○ Read Chapter 4     [Quick] │ │
│ │ PINNED: Buy graph paper  [📌]│ │
│ │ [⊞ Widget Studio] [🎨 Theme] │ │
│ └──────────────────────────────┘ │
│ [📷Scan][✦AI][🎤Voice][+Task][📌]│  ← Action Rail
│ Home   Plan   Notes  Stats  Sett │
└──────────────────────────────────┘
```
- **Layout spec:** Top 40% stays pinned while bottom 60% scrolls (`compact` density, `glass` card, `accentBorder` glow).
- Priority tags use `PRIORITY_MATRIX_TAGS` colors (`urgent`, `deep_work`, `quick_5m`).
- Persistent Action Rail gives **instant 1-tap access** to Scan, AI, Voice, Task, and Sticky at all times.

#### 4.3 Plan (Tasks, Timetable & Exam/Sprint Planner)
```
┌──────────────────────────────────┐
│ ┌─ PLAN COCKPIT ───────────────┐ │
│ │ Next: DBMS Lab (11:00)  Rm 3 │ │
│ │ Exams: 2  │  Sprints: 1      │ │
│ └──────────────────────────────┘ │
│ [ Tasks ] [Timetable] [Exams/Sp] │
│ 09:00 OS Lecture          Rm 204 │
│ 11:00 DBMS Lab            Lab 3  │
│ 15:00 Sprint Standup      Meet   │
│ ─ ─ Upload Flow (bottom sheet) ─ │
│ [Cam|Gallery|PDF] → Parse → Edit │
│ rows & Save (or manual fallback) │
│ [📷Scan][✦AI][🎤Voice][+Task][📌]│
│ Home   Plan   Notes  Stats  Sett │
└──────────────────────────────────┘
```
- **Layout spec:** Top cockpit strip summarizes next slot + Exam/Sprint counts; tapping **`📷 Scan`** on the Action Rail opens `ScheduleScanSheet` from any sub-tab.
- High-density rows fit ~6–8 items above the rail without clutter.

#### 4.4 Widget Studio (Pre-Arranged Preview → Customize)
```
  PREVIEW MODE (default on open)       CUSTOMIZE MODE (after "Customize")
┌──────────────────────────────────┐ ┌──────────────────────────────────┐
│ ‹  Widget Studio    [Customize]  │ │ ‹  Customize 4×3         [Done]  │
│  (2×1) (4×2) [4×3] (2×2)         │ │ ┌──────────────────────────────┐ │
│ ┌──────────────────────────────┐ │ │ │ [Timer]  [Ring]  [Tasks]     │ │
│ │ 25:00  OS Lecture     (68%)  │ │ │ │ [Wish]   [🎤]    [Sticky]    │ │
│ │ ○ Lab report   ○ Ch.4        │ │ │ └──────────────────────────────┘ │
│ │ ✨ Stay steady today!   [🎤] │ │ │ Chip: [Icon] [Color] [Remove]    │
│ └──────────────────────────────┘ │ │ [Lay|Elem|Icons|Style|Photo|Wish]│
│  Status: Pre-arranged (locked)   │ │ ┌──────────────────────────────┐ │
│  [ 📌 Pin to Home ]              │ │ │ Template · ColorWheel · Crop   │ │
│                                  │ │ │ Companion · Reset to default   │ │
│ Home   Plan   Notes  Stats  Sett │ │ └──────────────────────────────┘ │
└──────────────────────────────────┘ └──────────────────────────────────┘
```
- **Layout spec:** Fits naturally into the split model — top half is locked live preview (pre-arranged, drag disabled), bottom half holds controls once **Customize** is tapped.
- Compact sticky tab bar **`Layout | Elements | Icons | Style | Photo | Wishes`** sits at the split seam so Style & Icon Picker are never buried.

#### 4.5 Sticky Notes & Voice Notes
```
┌──────────────────────────────────┐
│ ┌─ NOTES COCKPIT ──────────────┐ │
│ │ Sticky: 4 (1 pinned)         │ │
│ │ Voice:  3 notes    [🎤 Rec]  │ │
│ └──────────────────────────────┘ │
│ [ Sticky ]  [ Voice ]            │
│ ┌──────────────┐ ┌─────────────┐ │
│ │ [S] Buy pen  │ │ [L] Sprint  │ │
│ │        [Pin] │ │ goals [Sty] │ │
│ └──────────────┘ └─────────────┘ │
│ Voice: 0:34 [Orig | ●Polished] ▶ │
│ [📷Scan][✦AI][🎤Voice][+Task][📌]│
│ Home   Plan   Notes  Stats  Sett │
└──────────────────────────────────┘
```
- **Layout spec:** Top summary shows sticky/voice counts + quick record button; bottom area hosts 2-column sticky grid (S/M/L + `StickyStylePopup` + Pin) or Voice list with **`Original | Polished`** toggle.

#### 4.6 AI Assistant / Chatbot & Voice Companion
```
┌──────────────────────────────────┐
│ ┌─ ASSISTANT [Offline · T1/T2] ┐ │
│ │ Context: 2 due tmrw · 1 exam │ │
│ └──────────────────────────────┘ │
│  You: Move DBMS lab prep to 6pm  │
│ ┌──────────────────────────────┐ │
│ │ Confirm Edit:                │ │
│ │ DBMS Lab Prep → Fri 18:00    │ │
│ │ [ Cancel ]   [ Apply Edit ]  │ │
│ └──────────────────────────────┘ │
│ [Due tmrw?][Plan week][Scan PDF] │
│ ┌───────────────────────┬──────┐ │
│ │ Command or question…  │  🎤  │ │
│ └───────────────────────┴──────┘ │
└──────────────────────────────────┘
```
- **Layout spec:** Context header summarizes live DB counts feeding Tier 1 FTS5 / Tier 2 Gemma prompts; Action Rail hides inside the chat composer view so keyboard space stays roomy.
- Structured Confirm Cards guard all SQLite writes.

#### 4.7 Stats / Analysis *(Logic Locked — Reskin Only)*
```
┌──────────────────────────────────┐
│ ┌─ ANALYTICS COCKPIT ──────────┐ │
│ │  74% Goal │ 8.5h │ 12d 🔥    │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ Donut + Liquid Bars (locked) │ │
│ │  ▁  ▃  ▅  ▇  ▆  ▄  ▂         │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ Heatmap: ░▒▓█▓▒░  ▒▓█▓▒░     │ │
│ └──────────────────────────────┘ │
│ Home   Plan   Notes  Stats  Sett │
└──────────────────────────────────┘
```
- **Layout spec:** Logic locked; compact top KPI strip + glass-styled charts using `theme.accent` and `theme.liquidStops`.

#### 4.8 Settings *(Developer Portal Remains Hidden & Locked)*
```
┌──────────────────────────────────┐
│ Settings                         │
│ • Account & Cloud Sync         › │
│ • Appearance & Glass Glow      › │
│ • Companion & Home Dock Style  › │
│ • Widget Studio                › │
│ • Mode, Work Hours & Wishes    › │
│ • Notifications & Rituals      › │
│ • Schedule Import & AI Pack    › │
│ • Security & Biometric Lock    › │
│ • About AMG Focus Flow         › │
│ Home   Plan   Notes  Stats  Sett │
└──────────────────────────────────┘
```
- **Layout spec:** Compact flat rows with right chevrons, direct `Settings` tab on the 5-tab bar.
- **No Developer Portal item** in user Settings (remains hidden & locked).

---

## 5. Side-by-Side Comparison Table

| Criteria | Template 1: Bento Focus | Template 2: One UI Clean Card | Template 3: Floating Dock Minimal | Template 4: Split Action Cockpit |
|---|---|---|---|---|
| **Speed / Render Cost** | ★★★☆☆ (mixed tiles + shadows) | ★★★★☆ (flat cards, low overdraw) | ★★★★★ (fewest views, AMOLED-light) | ★★★☆☆ (glass blur + persistent rail) |
| **Simplicity** | ★★★★☆ (visual, familiar) | ★★★★★ (clearest hierarchy) | ★★★★☆ (clean, slight dock learning) | ★★★☆☆ (power-user dense) |
| **One-Handed Use** | ★★★★☆ (center FAB helps) | ★★★★★ (built for thumb zone) | ★★★★☆ (floating orb near thumb) | ★★★☆☆ (top cockpit requires reach) |
| **Customization Access** | ★★★★★ (rich tiles + Studio/Theme) | ★★★★☆ (clean grouped controls) | ★★★☆☆ (intentionally restrained) | ★★★★☆ (split Studio fits neatly) |
| **Upload / AI Reach (taps)** | **1 tap** (header + FAB) | **1 tap** (header pills) | **1 tap** (header Cam + Orb AI) | **1 tap** (persistent Action Rail) |
| **Info Density** | High (2-col bento) | Medium (1-col spacious) | Low (Zen focus) | Very High (split cockpit) |
| **Best Audience** | Students & visual customizers | Everyone / Samsung / simplicity | Minimalists & 4 GB RAM devices | Working Pro / Hybrid power users |
| **Implementation Effort** | Medium (reuses `NeuCard` well) | Low–Medium (simplest layout math) | Medium (custom floating dock/orb) | Medium–High (split height & rail) |

### Recommendation
- **Pick Template 2 (`One UI Clean Card`) as the default** if you want the fastest path to a super-clean, thumb-friendly, lag-free APK that feels great on mid-range Android devices.
- **Pick Template 1 (`Bento Focus`)** if visual customization and a rich student/widget-lover identity are your #1 priority.
- *(Templates 3 and 4 remain strong alternatives if you prefer AMOLED minimalism or Working Pro cockpit density.)*

> **Next step:** Reply with **`1`**, **`2`**, **`3`**, or **`4`** (and mention any small tweaks you want merged across templates), and I will generate the standalone **`docs/UI_DESIGN_SPEC.md`** before touching any app code.
