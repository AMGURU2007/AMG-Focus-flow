# AMG Focus Flow — Next Execution Plan (Single Source of Truth)

> Stack (verified from `package.json`): Expo SDK **58** · React Native 0.88 · React 19.3 · `expo-sqlite` · `react-native-android-widget` 0.26 · React Navigation 7 bottom-tabs (NOT Expo Router — keep as is, see §2).
> Companion spec: [`docs/PROJECT_SPEC.md`](./PROJECT_SPEC.md). Sync backend: [`docs/apps_script_dev_sync.gs`](./apps_script_dev_sync.gs).
> Rule for every future run: **read this file's referenced section + the listed target files only.**

---

## 1. Current Codebase Audit & Simultaneous Health-Check Checklist

### 1.1 Working & Locked (DO NOT TOUCH unless a listed bug requires it)

| Area | Files | Lock reason |
|---|---|---|
| Navigation shell (tabs + hidden routes `Notes`, `StickyNotes`, `WidgetStudio`, `ThemeSettings`) | `App.js` | Stable boot/lock/onboarding gating; only add **one** lazy mount line for Dev Monitor (§3). |
| Google Apps Script cloud sync + dev accounts + user registry | `src/services/cloudSyncService.js`, `src/config/cloudConfig.js`, `docs/apps_script_dev_sync.gs`, `database.js` sync fns (`getPending*`, `mark*Synced`, `mergeRemote*`) | Working end-to-end. |
| Analysis / Stats page | `src/screens/StatsScreen.js`, `DonutChart.js`, `LiquidBarChart.js`, `taskWindowEngine.computeDashboardAnalytics` | Working. |
| Existing SQLite tables (18) | `src/db/database.js` L120–300 (`tracks`, `tasks`, `work_logs`, `app_settings`, `reminders`, `sticky_notes`, `widget_note_map`, `exams`, `exam_topics`, `voice_notes`, …) | **Additive migrations only** — never rename/drop columns. |
| Widget task handler core loop (zero-cache fresh DB read per event) | `src/widget/widgetTaskHandler.js` | Correct architecture; extend click actions only. |
| Dev auth / OTP / Developer Dashboard | `devAuthService.js`, `otpService.js`, `DeveloperDashboardScreen.js` | Working. |
| Theme tokens, Neu* components | `src/theme/tokens.js`, `src/components/Neu*.js` | Shared by everything. |

### 1.2 Broken / Pending

| # | Item | Status | Evidence / Target files |
|---|---|---|---|
| P1 | **Canva-style Widget Studio** (drag canvas + palette + 5-tab drawer) | Partial: `DraggableCanvasNode` + `snapToGrid(0.05)` exist in one 53 KB monolith; no grid-bounds clamp, no drag-off-to-remove, tabs still long-scroll | `src/screens/WidgetStudioScreen.js` |
| P2 | **`2×1` / `4×2` icon & corner-curve scaling** | Pending: icons clip, wish banner hits rounded corners | `src/widget/FocusDashboardWidget.js`, `FOCUS_WIDGET_FALLBACK_DIMS` in `src/widget/widgetBridge.js` |
| P3 | **Sticky Notes** (board drag, size presets S/M/L, pin-to-home mapping) | Partial: board + widget exist; presets 3×2/4×2 and style popup pending | `src/components/StickyNotesBoard.js`, `src/screens/StickyNotesScreen.js`, `src/widget/StickyNoteWidget.js`, `stickyPaperPresets.js` |
| P4 | **Daily Wishes** | Engine works (`getDailyWish`); Studio "Wishes" tab + Settings toggle + ticker mode pending | `src/utils/wishesEngine.js`, `src/data/holidays.js` |
| P5 | **Student / Working Pro / Hybrid mode** | Split-brain: Home uses legacy `cockpit_mode` (`internship`/`zen`/`student`) AND `audience_mode`; spec tables `recurring_schedule`, `deadlines`, `study_plan_blocks` **do not exist** | `HomeScreen.js` L229/L327–333, `database.js`, `SettingsScreen.js`, `OnboardingSlidesScreen.js` |
| P6 | **Tier 1 Self-Correcting Voice** | Raw STT works (`voiceEngine.commitFinalChunk`); no filler removal / self-correction ("no, I mean…") / intent→destination parsing | `src/services/voiceEngine.js`, `src/widget/QuickWidgetOverlayScreen.js` |
| P7 | **Phase 2 LiteRT-LM pack** | Not started (no native module, no downloader) | new `modules/litert-lm/`, `plugins/withLiteRtLm.js` |
| P8 | Possible mojibake in widget labels (`Â·`, `Ã—`) | **Verify** — may be PowerShell display only; check picker labels on device | `app.json` widget `label`s, `WidgetStudioScreen.js` L70–71 |

### 1.3 Simultaneous Verification (one flow, zero APK rebuilds for JS changes)

JS-only changes hot-reload through the existing **dev client** (`expo-dev-client` is installed). Rebuild the APK **only** when `app.json`, `plugins/`, or native modules change.

**Add once (Step A):** `src/dev/healthCheck.js` exporting `runHealthCheck()` → returns & logs `[HC] PASS|FAIL <area> <detail>` for:

| Area | Check (read-mostly, self-cleaning) |
|---|---|
| DB | `initDatabase()`; `SELECT name FROM sqlite_master` contains all 18 tables; write+delete a `__hc__` row in `app_settings` |
| Cloud Sync | `getPendingSyncCounts()` resolves; `cloudConfig` URL present; optional ping (skip offline → `WARN`) |
| Widgets | `refreshAllPinnedWidgetsFromDb()` resolves; `buildWidgetSnapshot` for `2x1`/`4x2`/`4x3` fallback dims returns no NaN sizes |
| Sticky Notes | `getStickyNotes()` + `getWidgetNoteMap()` — every mapping points to an existing note (orphan = FAIL) |
| Notifications | `Notifications.getPermissionsAsync()` + `getAllScheduledNotificationsAsync()` count vs. `reminders` with `notification_id` |
| Voice | `isNativeSpeechAvailable()` |

**Single command (PowerShell, two panes or one chained):**
```powershell
npx expo lint; npx expo start --dev-client
# second terminal — filtered live results:
adb logcat -s ReactNativeJS:V | Select-String "\[HC\]|\[DEV\]"
```
Trigger: Dev Monitor overlay → **"Run All Checks"** button (§3). Pass criteria: 0 `FAIL` lines.

**Manual 90-second device pass (after each step):**
1. Pin `2×1`, `4×2`, `4×3`, Sticky widgets → no clipping at default + 1 resize.
2. Tap ✓ / ✕ on 4×3 → Home list updates within 1 s (Monitor shows `widget.refresh`).
3. Drag 3 Studio elements, drop one off-canvas → removed; Monitor coords stay inside bounds.
4. Create reminder 1 min ahead → fires; Monitor shows `notif.schedule`.
5. Toggle airplane off → Monitor shows `sync.ok`.

---

## 2. Safe Folder Structure & Non-Breaking UI Upgrade Strategy

### 2.1 Placement

```
src/
  features/                    # NEW — all new UI lives here, feature-flagged
    widgetStudio/
      StudioV2Screen.js        # composed screen (canvas + palette + drawer)
      CanvasBoard.js           # drag surface, grid, bounds clamp, drop-to-remove
      ElementsPalette.js       # horizontal chips
      StudioDrawer.js          # 5 tabs: Canvas | Elements | PhotoCrop | Style | Wishes
      gridMath.js              # pure fns: snap, clamp, px<->ratio, per-size cell grids
      photoCrop.js             # extracted from WidgetStudioScreen L356–400
      widgetSizeSpecs.js       # SINGLE table of 2x1/4x2/4x3/2x2 dims, icon dp, padding, radius
    stickyNotes/
      StickyStylePopup.js
      stickySizePresets.js
    audienceMode/
      audienceMode.js          # resolveAudienceMode(settings) — maps legacy cockpit_mode
      ModeSwitcher.js
    voice/
      voiceCleaner.js          # Tier 1 pure-JS cleaner (§5.3)
      intentParser.js
    aiPack/                    # Phase 2 only (JS side)
      aiPackManager.js         # download/verify/delete .litertlm
      plannerPrompts.js
  dev/                         # NEW — dev-only, tree-shaken from UI when off
    devBus.js
    DevMonitorOverlay.js
    healthCheck.js
  config/featureFlags.js       # NEW — reads app_settings keys ff_*
  db/migrations/               # NEW — additive, idempotent
    001_audience_tables.js     # recurring_schedule, deadlines, study_plan_blocks
modules/litert-lm/             # Phase 2 local Expo module (Kotlin)
plugins/withLiteRtLm.js        # Phase 2 config plugin
```

### 2.2 Non-breaking rules
1. **Strangler pattern:** `WidgetStudioScreen.js` gets a 3-line guard at the top: `if (isFlagOn(settings,'ff_studio_v2')) return <StudioV2Screen .../>;` — legacy code stays untouched as fallback until V2 is verified, then deleted in one commit.
2. **Route names unchanged** (`WidgetStudio`, `StickyNotes`, …) so deep links, tour targets and `pendingDeepLinkRoute` keep working. Do **not** migrate to Expo Router in this cycle (AGENTS.md default does not match this repo; migration = separate project).
3. **Settings keys reused** (`widget_config_json`, `widget_shape`, `widget_bg_photo_uri`, `show_wishes`, `audience_mode`, `sticky_widget_style_json`). V2 layout stored as **new key** `widget_layout_v2_json` → widgets read V2 if present else legacy config.
4. **DB:** new tables via `db/migrations/*` called at the end of `initDatabase()` (one line). `CREATE TABLE IF NOT EXISTS` / guarded `ALTER TABLE ADD COLUMN` only. Cloud sync untouched (new tables are local-only).
5. **Widget sizing single source:** `widgetSizeSpecs.js` consumed by both `FocusDashboardWidget.js` and Studio preview → preview == home screen.

### 2.3 Context-sharing ignore list (`.claudeignore` / `.geminiignore` / upload-safe)

```
node_modules/
android/
ios/
.expo/
dist/
build/
*.apk
*.aab
*.png
*.jpg
*.webp
*.ttf
*.litertlm
package-lock.json
assets/
src/data/holidays.js
src/data/quotes.js
src/assets/companionAssets.js
src/services/companionSvgFactory.js
.env*
src/config/otpConfig.js
```
Upload-safe core bundle (≈ what an agent needs): `docs/NEXT_EXECUTION_PLAN.md`, `docs/PROJECT_SPEC.md`, `app.json`, `package.json`, + the step's target files listed in §6.
Never upload: `otpConfig.js`, `cloudConfig.js` secrets, `.env*`.

---

## 3. Lightweight Built-In Track / Drag Monitor

### 3.1 Design goals
- **Zero cost when hidden:** overlay component is not mounted; `devBus.emit()` is a single boolean check (`if (!enabled) return;`) → no allocations.
- Enabled only when `__DEV__ || settings.dev_monitor === '1'` (Settings → Developer toggle, or 5-tap on Home logo).

### 3.2 `src/dev/devBus.js` (≈40 lines)
```js
let enabled = false; const buf = []; const subs = new Set(); const MAX = 60;
export const devBus = {
  setEnabled(v) { enabled = !!v; if (!v) buf.length = 0; },
  emit(ch, data) { if (!enabled) return;
    buf.push({ t: Date.now(), ch, data }); if (buf.length > MAX) buf.shift();
    subs.forEach((f) => f(ch, data)); },
  subscribe(f) { subs.add(f); return () => subs.delete(f); },
  snapshot: () => buf.slice(),
};
```

### 3.3 Channels & one-line emit points

| Channel | Payload | Emit location (1 line each) |
|---|---|---|
| `drag.move` | `{id, x, y, col, row, bounds:{w,h}, inBounds}` | `features/widgetStudio/CanvasBoard.js` `onPanResponderMove` (throttle 1/frame via `requestAnimationFrame` flag) |
| `drag.drop` | `{id, col, row, removed}` | `CanvasBoard.js` release |
| `grid.bounds` | `{size, cols, rows, cellPx}` | `CanvasBoard.js` `onLayout` |
| `db.write` | `{sql:first 40 chars, ms}` | `database.js` — wrap internal run helper (or `setSetting`, `createTask`, `updateStickyNote`) |
| `widget.refresh` | `{names, reason, ms}` | `widgetBridge.refreshAllPinnedWidgetsFromDb` + `widgetTaskHandler` render |
| `notif.schedule` | `{id, at, title}` | `notificationService.js` schedule/cancel fns |
| `sync.status` | `{state:'start'|'ok'|'fail', pending}` | `cloudSyncService.js` |
| `voice.clean` | `{raw, cleaned, intent}` | `features/voice/voiceCleaner.js` |

### 3.4 `src/dev/DevMonitorOverlay.js`
- Mounted in `App.js` after `<CelebrationBurst/>`: `{devMonitorOn ? <DevMonitorOverlay/> : null}` using lazy `require` so the module isn't even evaluated when off.
- UI: draggable translucent 220×160 pill, `pointerEvents="box-none"`; 3 tabs **Drag** (live x/y/col/row + mini grid outline) · **Events** (last 20 lines, color by channel) · **Health** (button → `runHealthCheck()` results).
- Updates batched at max 10 fps via `setInterval` reading `devBus.snapshot()` only while visible.
- Studio canvas draws grid-bound outline + red flash when `inBounds=false` **only** when monitor enabled.

---

## 4. Multi-Model Routing Classifier (Task → Best Model)

> "Helium / Lightweight" = any fast low-cost tier (e.g., Gemini Flash / Flash-Lite, Claude Haiku). Rule: **Opus only for multi-file stateful edits or hard bugs.**

| # | Task | Owner | Why | Est. cost |
|---|---|---|---|---|
| 1 | Extract `gridMath.js`, `photoCrop.js`, `widgetSizeSpecs.js` from Studio monolith | **Claude Sonnet** | Surgical refactor, moderate | $$ |
| 2 | `CanvasBoard` drag/snap/bounds/drop-to-remove state logic | **Claude Opus** | Complex gesture + state | $$$ |
| 3 | `2×1`/`4×2` icon & corner-curve fixes in `FocusDashboardWidget.js` | **Claude Sonnet** + **Gemini** screenshot review | Layout edit + multimodal verification | $$ |
| 4 | Dev Monitor (`devBus`, overlay, emit lines) | **Claude Sonnet** | Multi-file but simple | $$ |
| 5 | `healthCheck.js` | **Lightweight** (draft) → Sonnet review | Boilerplate | $ |
| 6 | Sticky Notes presets + style popup | **Claude Sonnet** | UI + DB mapping | $$ |
| 7 | Audience mode unification + migration `001_audience_tables` | **Claude Opus** | Cross-cutting state (Context, Home, Settings, DB) | $$$ |
| 8 | Daily wishes strings (festival lists, weekday/time copy) | **Lightweight** | Copywriting | $ |
| 9 | Voice cleaner regex/rules + unit examples JSON | **Lightweight** draft → **Sonnet** integrate | Regex/JSON | $ |
| 10 | Full-codebase audit / doc sync / spec updates | **Gemini (long context)** | 1M-token synthesis | $ |
| 11 | Apps Script changes (if ever needed) | **Gemini** | Workspace expertise | $ |
| 12 | LiteRT-LM Android architecture (GPU→CPU fallback, memory, model download) | **Gemini** | Android Edge / LiteRT expertise | $$ |
| 13 | Kotlin Expo module `modules/litert-lm` + config plugin | **Claude Opus** | Native multi-file, build-breaking risk | $$$ |
| 14 | Source/benchmark Gemma `.litertlm` (E2B vs E4B), quantization, STT test sets | **Hugging Face** (Hub + Spaces) | Open weights, datasets | free/$ |
| 15 | Device screenshot QA of all widgets / Studio | **Gemini (multimodal)** | Image review | $ |
| 16 | Lint fixes, JSON validation, rename sweeps | **Lightweight** | Mechanical | $ |

**Phase ownership:** Step A → Opus (lead) + Sonnet · Step B → Sonnet (lead), Opus only for #7 · Step C → Gemini (design) → HF (model) → Opus (native).

---

## 5. Mermaid Flowcharts & System Workflows

### 5.1 App + Widget + Floating Overlay Data Flow (zero-cache)

```mermaid
flowchart LR
    subgraph UI["In-App (React)"]
      H[HomeScreen / Tasks / Sticky] --> CTX[AppContext actions]
      WS[Widget Studio V2] --> CTX
    end
    subgraph OV["Floating Overlay"]
      QO["QuickWidgetOverlayScreen (amgfocusflow://quick/*)"]
    end
    subgraph W["Home-Screen Widgets"]
      WP["FocusWidgetPill 2x1"]
      WC["FocusWidgetCompact 4x2"]
      WF["FocusWidgetFull 4x3"]
      SN["StickyNoteWidget"]
    end
    CTX -->|write| DB[("SQLite amg_focus_flow.db")]
    QO -->|write| DB
    CTX --> RF["refreshAllPinnedWidgetsFromDb / requestWidgetUpdate"]
    QO --> RF
    RF --> TH["widgetTaskHandler"]
    W -->|WIDGET_CLICK ✓ ✕ timer sticky| TH
    TH -->|fresh read every event, no cache| DB
    TH -->|renderWidget| W
    DB -.->|pending rows| SY["cloudSyncService → Apps Script"]
    CTX -.-> BUS["devBus (only if enabled)"]
    TH -.-> BUS
```

### 5.2 Canva-Style Widget Studio & Smart Photo Crop

```mermaid
flowchart TD
    A[Open WidgetStudio] --> F{ff_studio_v2?}
    F -- no --> L[Legacy screen]
    F -- yes --> S[Pick size 2x1 / 4x2 / 4x3 / 2x2]
    S --> G["gridMath: cols x rows from widgetSizeSpecs"]
    G --> C[CanvasBoard renders layout_v2]
    P[ElementsPalette tap] --> C
    C --> D{Drag}
    D -->|move| SN[snap + clamp to bounds]
    SN --> C
    D -->|drop outside| RM[remove element]
    RM --> C
    C --> T[Drawer tab Photo and Crop]
    T --> IP[expo-image-picker]
    IP --> CR["photoCrop: center-crop to exact aspect 2:1 / 4:3 / 1:1"]
    CR --> RS["ImageManipulator resize 480x240 / 720x360 / 720x540 / 480x480"]
    RS --> FS[copy to documentDirectory]
    FS --> SV["save widget_layout_v2_json + widget_bg_photo_uri"]
    SV --> RF[refreshAllPinnedWidgetsFromDb]
    RF --> PV[Home widget == preview]
```

### 5.3 Two-Tier Offline AI Workflow

```mermaid
flowchart TD
    M["Mic: widget / overlay / app"] --> STT["expo-speech-recognition on-device"]
    STT --> T1["Tier 1 voiceCleaner (pure JS, under 5 ms)"]
    T1 --> C1["strip fillers: um, uh, like, basically"]
    C1 --> C2["self-correction: 'no, I mean X' / 'actually X' / 'scratch that' → replace last span"]
    C2 --> C3["normalize time/date: 'tmrw 5 pm' → due_date, due_time"]
    C3 --> IN["intentParser → Task | Action Item | Voice Note | Reminder"]
    IN --> DB[("SQLite")]
    DB --> RF[widget refresh]
    IN --> Q{AI Pack installed and user asks for plan or parse?}
    Q -- no --> END[done]
    Q -- yes --> T2["Phase 2 LiteRT-LM (Gemma E2B/E4B .litertlm)"]
    T2 --> GPU{GPU delegate ok?}
    GPU -- yes --> RUN[Inference]
    GPU -- no --> CPU[CPU fallback] --> RUN
    RUN --> OUT["JSON: recurring_schedule / deadlines / T-7 study_plan_blocks"]
    OUT --> VAL[schema validate + user confirm sheet]
    VAL --> DB
```

### 5.4 Multi-Model Agent Execution Pipeline

```mermaid
flowchart LR
    P["Plan: read §1-§6 of this file"] --> CL["Classify task via §4 table"]
    CL -->|complex state / native| OP[Claude Opus]
    CL -->|surgical UI| SO[Claude Sonnet]
    CL -->|long-context / multimodal / LiteRT| GE[Gemini]
    CL -->|models / datasets| HF[Hugging Face]
    CL -->|boilerplate / copy / regex| LW[Lightweight]
    OP --> EX[Execute on target files only]
    SO --> EX
    GE --> EX
    HF --> EX
    LW --> EX
    EX --> LINT["npx expo lint"]
    LINT --> MON["Dev client hot reload + Dev Monitor + Run All Checks"]
    MON -->|FAIL| CL
    MON -->|PASS, JS only| COMMIT[commit]
    MON -->|PASS, native/app.json changed| BUILD["eas build --profile development"]
    BUILD --> COMMIT
```

---

## 6. Ready-to-Use, Low-Token Implementation Prompts

### Step A — Canva Widget Studio V2 + `2×1`/`4×2` Fixes + Track/Drag Monitor
**Model:** Claude Opus (lead) · Sonnet for extraction sub-tasks
```
Read ONLY docs/NEXT_EXECUTION_PLAN.md §1.2 (P1,P2,P8), §2, §3, §5.2 and these files:
App.js, src/screens/WidgetStudioScreen.js, src/widget/FocusDashboardWidget.js,
src/widget/widgetBridge.js, src/widget/widgetTaskHandler.js, app.json (widgets block only).
Do NOT read node_modules, android/, .expo/, assets.

Tasks:
1. Create src/dev/devBus.js, src/dev/DevMonitorOverlay.js, src/dev/healthCheck.js per §3 and §1.3.
   Mount overlay in App.js with one lazy conditional line. Add emit lines listed in §3.3
   (database.js, widgetBridge.js, notificationService.js, cloudSyncService.js) — one line each, no logic changes.
2. Create src/config/featureFlags.js (isFlagOn(settings, key), keys ff_studio_v2).
3. Create src/features/widgetStudio/{widgetSizeSpecs,gridMath,photoCrop,CanvasBoard,ElementsPalette,StudioDrawer,StudioV2Screen}.js
   per §2.1/§5.2. Move (don't duplicate) crop logic from WidgetStudioScreen L356-400 into photoCrop.js and import it back.
   CanvasBoard: snap to per-size grid, clamp inside bounds, drag-off-canvas removes, emits drag.* events.
   Persist to new setting widget_layout_v2_json. Add 3-line flag guard at top of WidgetStudioScreen.
4. FocusDashboardWidget: read icon dp/padding/radius from widgetSizeSpecs
   (2x1: icons 16-18dp, pad 8dp, single line; 4x2: icons 20-22dp, wish banner minHeight + flexShrink 0 + maxLines 2,
   inset from corner radius). No clipping at fallback dims.
5. Verify P8 label encoding in app.json; fix only if bytes are actually mojibake.
Constraints: no route renames, no table changes, cloud sync untouched. Run `npx expo lint`.
Report: files changed + how to toggle ff_studio_v2 + Monitor.
```

### Step B — Sticky Notes + Student/Work Mode + Daily Wishes + Tier 1 Voice Cleaner
**Model:** Claude Sonnet (lead) · Opus only for audience-mode unification · Lightweight for wish copy & regex drafts
```
Read ONLY docs/NEXT_EXECUTION_PLAN.md §1.2 (P3-P6), §2, §3.3 (voice.clean), §5.3 (Tier 1 part)
and docs/PROJECT_SPEC.md §1, §3 (Sticky bullet), §5. Target files:
src/components/StickyNotesBoard.js, src/screens/StickyNotesScreen.js, src/widget/StickyNoteWidget.js,
src/widget/stickyPaperPresets.js, src/db/database.js (initDatabase end + sticky fns only),
src/context/AppContext.js (settings/mode section only), src/screens/HomeScreen.js (L220-340 only),
src/screens/SettingsScreen.js, src/utils/wishesEngine.js, src/services/voiceEngine.js,
src/widget/QuickWidgetOverlayScreen.js.

Tasks:
1. Sticky: src/features/stickyNotes/{stickySizePresets,StickyStylePopup}.js (Small 2x2 / Medium 3x2 / Large 4x2,
   paper, shape, pastel, 1-tap Pin). Fix orphan widget_note_map entries on delete.
2. Mode: src/features/audienceMode/{audienceMode,ModeSwitcher}.js — resolveAudienceMode maps legacy
   cockpit_mode (internship→working_pro, zen→hybrid, student→student) to audience_mode; Home/Settings/Onboarding
   use it. Add src/db/migrations/001_audience_tables.js (recurring_schedule, deadlines, study_plan_blocks per spec §1),
   called with one line at end of initDatabase. Work-hours boundary suppresses non-urgent notifications.
3. Wishes: add Studio V2 "Wishes" drawer tab (toggle, ticker mode, custom message, birthday/anniversary preview);
   Settings toggle bound to show_wishes. Extend wishesEngine data only, keep getDailyWish signature.
4. Voice: src/features/voice/{voiceCleaner,intentParser}.js — pure JS: filler strip, self-correction
   ("no I mean", "actually", "scratch that", "sorry"), date/time normalization, intent → Task|Action Item|Voice Note|Reminder.
   Hook into voiceEngine.commitFinalChunk output and QuickWidgetOverlayScreen save path. Emit voice.clean.
   Include 20 input→output examples as a JSON fixture in src/features/voice/__fixtures__/cleaner.json.
Constraints per §2.2. Run `npx expo lint`, then Dev Monitor "Run All Checks".
```

### Step C — Phase 2 Optional LiteRT-LM AI Pack
**Model:** Gemini (architecture & model choice) → Hugging Face (model sourcing/benchmark) → Claude Opus (native code)
```
Read ONLY docs/NEXT_EXECUTION_PLAN.md §1.2 (P7), §2.1 (aiPack, modules, plugins), §5.3 (Tier 2 part)
and docs/PROJECT_SPEC.md §2. Target files: app.json (plugins array only), package.json,
src/db/migrations/001_audience_tables.js, src/screens/SettingsScreen.js (AI Pack section only).
First fetch current docs: LiteRT-LM Android (litertlm-android) and https://docs.expo.dev/versions/v58.0.0/ (Expo Modules API).

Tasks:
1. modules/litert-lm/ local Expo module (Kotlin): loadModel(path, preferGpu), generate(prompt, maxTokens) →
   JSON string, unload(). GPU delegate with automatic CPU fallback; report backend used.
2. plugins/withLiteRtLm.js config plugin (gradle deps, no manual android/ edits — CNG).
3. src/features/aiPack/aiPackManager.js: download Gemma E2B (default) / E4B .litertlm on demand to
   documentDirectory with SHA-256 verify, resume, delete; free-space + RAM gate (E4B only if >= 6 GB).
4. src/features/aiPack/plannerPrompts.js: timetable/roster/exam photo+PDF parse → strict JSON schema for
   recurring_schedule / deadlines; T-7 weighted planner → study_plan_blocks. Validate + user confirm sheet before insert.
5. Settings "AI Pack" section: install/remove, backend indicator, size. Core app must run unchanged without pack.
Requires `eas build --profile development`. Report APK size delta and cold-load time per backend.
```

---

### First step to execute
**Step A, task 1–2 only** (Dev Monitor + `healthCheck.js` + `featureFlags.js`) — gives a safe baseline health report before any Studio refactor.
