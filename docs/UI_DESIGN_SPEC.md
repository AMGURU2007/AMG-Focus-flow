# AMG Focus Flow — Surgical UI Design Spec (Preserve Old UI + Template 3 Minimal Upgrades)

> **Date:** 2027-01-02  
> **Status:** Design Spec only — **no app source code has been modified.**  
> **Companion preview:** [`docs/ui_before_after_preview.html`](./ui_before_after_preview.html) (open directly in a browser via double-click).  
> **Companion proposal:** [`docs/UI_TEMPLATES_PROPOSAL.md`](./UI_TEMPLATES_PROPOSAL.md) (Template 3 selected as a **surgical layer**, *not* a full redesign).  
> **Core Principle:** Keep **every existing card, color theme, neumorphic/glass/flat token, chart, route name, and working flow**. Only **add** missing controls, **lock** Widget Studio behind Customize, **swap** the bottom tab bar to a floating minimal dock + AI orb, and **clean up** dead/duplicate files.

---

## 1. Current ("Old") UI Baseline Analysis (From Code)

### 1.1 Global Shell & Navigation (`App.js`)
- **Navigator:** React Navigation 7 bottom tabs (`headerShown: false`, `lazy: true`, `freezeOnBlur: true`). Not Expo Router — keep as is.
- **Custom Tab Bar (`NeuBottomTabBar`):** 5 visible tabs — `Home` (`home`), `Tasks` (`checkbox`), `Calendar` (`calendar`), `Stats` (`bar-chart`), `Settings` (`settings`). Ionicons `24px`; active = `theme.accent` + `5px` circular accent dot underneath; inactive = `theme.textMuted`. Bar uses `surfaceElevated`, `borderTopLeftRadius`/`borderTopRightRadius: 24`, `1px accentBorder` (top/left/right), elevation shadow, `paddingBottom: max(10, insets.bottom)`.
- **Hidden Routes (`tabBar` returns `null`, `unmountOnBlur: true`):** `Notes`, `StickyNotes`, `WidgetStudio`, `ThemeSettings`.
- **Boot & Security Gating Order:** `bootError` → Splash → `devSession` (`DeveloperDashboardScreen`) → `devLoginVisible` (`DeveloperLoginScreen`) → Biometric Lock → `WelcomeScreen` → `SignInScreen` → `OnboardingSlidesScreen` → Main Tab Navigator.
- **Global Overlays:** `QuickAddModalScreen`, `AppTourOverlay`, `CelebrationBurst`, lazy `DevMonitorOverlay` (only when `__DEV__` or `devSession` + `dev_monitor` flag).

### 1.2 Theme Token System (`src/theme/tokens.js`)
- **`buildTheme(baseMode, colorThemeKey, options)`:**
  - `baseMode`: `system` | `light` | `dark` | `amoled`.
  - `cardStyle`: `neumorphic` | `glass` | `flat`.
  - `borderGlow`: `off` | `subtle` | `vibrant`.
  - `density`: `compact` (`12dp` pad) | `spacious` (`16dp` pad).
  - `cornerRadius`: `12–28` (default `22`), plus optional `customAccentHex`.
- **Surface Palettes:**

| Token | Light (Pearl White) | Dark (Obsidian) | AMOLED Black |
|---|---|---|---|
| `bg` | `#EEF0F4` | `#14161B` | `#000000` |
| `surface` | `#EEF0F4` | `#1E2128` | `#090B10` |
| `surfaceElevated` | `#F4F6FA` | `#252932` | `#11151E` |
| `highlight` | `#FFFFFF` | `#2E333F` | `#1C2230` |
| `shadow` / `shadowDeep` | `#D1D9E6` / `#BEC8D8` | `#0D0F13` / `#000000` | `#000000` / `#000000` |
| `border` | `#E2E8F0` | `#2E333E` | `#1E2433` |
| `text` / `textMuted` / `textSoft` | `#1E222B` / `#64748B` / `#94A3B8` | `#F1F3F6` / `#94A3B8` / `#64748B` | `#FFFFFF` / `#9CA3AF` / `#64748B` |
| `trackBg` | `#E2E6EE` | `#101216` | `#05070A` |
| Default Coral `accent` | `#FF5A36` | `#FF8A70` | `#FF8A70` |
| `accentSoft` | `accent @ 0.14` | `accent @ 0.20` | `accent @ 0.20` |

- **Collections & Presets:** 14 `COLOR_THEMES` across 3 collections (`Signature`, `Heritage`, `Nature & Focus`), 22 `COMPANION_OPTIONS`, `AUDIENCE_MODES` (`student` / `working_pro` / `hybrid`), `COCKPIT_MODES` (`internship` / `student` / `zen`), `PRIORITY_MATRIX_TAGS` (`urgent`, `deep_work`, `quick_5m`), `SPACING` (`{ xs: 6, sm: 10, md: 16, lg: 20, xl: 24 }`), `RADIUS` (`{ sm: 12, md: 16, lg: 22, xl: 28, pill: 999 }`).
- **Shared Primitives:** `NeuCard`, `NeuButton`, `NeuRecessed`, `NeuToggle`.

### 1.3 Screen-by-Screen Current Baseline

| Screen / Route | File | Current Layout, Cards & Controls |
|---|---|---|
| **Onboarding** | `OnboardingSlidesScreen.js` | 4 slides featuring a phone-frame hero with 3 tilted floating cards. Headlines: *"Own your focus blocks"*, *"Right task, right time"*, *"Make it yours"*, *"You stay in charge"*. Slide 1 has 1-tap `ModeSwitcher` (`Student \| Working Pro \| Hybrid`); Slide 3 has interactive theme picker (`Light / Dark / System` + colors). Top-right `Skip` pill, bottom-left bold headline + subtitle, capsule progress dots, circular arrow Next button. |
| **Home** | `HomeScreen.js` (94.7 KB) | Long-press anywhere opens the non-blocking **Live Theme Bar**. Scrollable card stack: (1) **Brand `NeuCard`**: `AppLogoIcon` (40) + `"AMG Focus Flow"` + date `·` legacy `cockpit_mode` short label; top-right palette button (tap = live bar, long-press = `ThemeSettings`) + `Auto/Light/Dark/OLED` mode chip; divider; `CompanionMascot` (48) + greeting + user name; pills (`🔥 Nd Streak` + `Normal/Prep/Exam Week ▾`); Daily Wish box (or quote). (2) **Today's Active Tasks** card (`audienceLabels.scheduleTitle`) + compact 7-day calendar strip. (3) **HomeQuickIconDock** (draggable, shapes `Circle/Squircle/Rounded/Pill`, colors `Accent/Pastel/Glass/Mix`): `Task`, `Yoga/25m`, `Themes`, `Widgets`, `Notes`, `Sticky`, `Remind`, `Dump`. (4) Student mode puts Exam Countdown & Readiness first. (5) Active Focus Timer + Brain Dump parking + Feynman recall. (6) Water liquid bar. (7) Top-3 MITs card. (8) Wrap-up pre-alert + Upcoming Reminders banner. (9) Now → Next timeline + Screen-time impact / App Timers. (10) 30-day heatmap + 10s Night Reflection. (11) Tear-off Sticky Notes pad. Modals are conditionally mounted. Still reads legacy `cockpit_mode`. |
| **Tasks** | `TasksScreen.js` (52.4 KB) | Header: eyebrow `"AMG FOCUS FLOW"` + `"Tasks & Schedule"`, right side `timer-outline` pill (Focus Tools) + round accent `+` FAB (add task). `NeuRecessed` segmented pill: **`Active Now \| Upcoming \| Calendar`** (`Calendar` navigates to `Calendar` route). Body: compact monthly calendar card, post-end `Done / Absent` prompt, Active Routines strip, multi-select combine-into-routine bar, cognitive capacity & Top-3 MIT pacing bar, task list, collapsible Completed history, evening alert footer, **Exam Prep & Syllabus Tracker** (Add Exam form + topics). |
| **Calendar** | `CalendarScreen.js` (29.2 KB) | Eyebrow + `"Calendar"` + `+` add button. Month nav chevrons + `Today` pill, regional calendar globe dropdown, month grid with holiday stars, Reminders section, selected-day Tasks, selected-day Work Logs, `RegionalCalendarPopupModal`. |
| **Widget Studio** | `WidgetStudioScreen.js` (legacy 51.7 KB) + `StudioV2Screen.js` (19.5 KB) | Legacy screen returns `StudioV2Screen` when `ff_studio_v2` is on. **V2:** header (back, logo, `"Widget Studio V2"`, `"Sticky"` pill, `"Save"`), toast banner, `CanvasBoard` (size chips `2×1/4×2/4×3/2×2`, grid lines, **always-draggable** elements, drag-off-to-remove), `ElementsPalette` chips (`Tasks`, `Voice Mic`, `Smiley`, `Wishes`, `Clock`, `Ring`, `Sticky` — **hardcoded icons**), `StudioDrawer` = `ScrollView` with **bottom tab bar** (`Canvas \| Elements \| Photo & Crop \| Style \| Wishes`). Style tab has surface styles, color harmonies, opacity & radius presets. Missing/lost: `templateId` has **no setter** (no template picker), no `ColorWheelPicker`, mood only changes by tapping preview. Opens `StickyStylePopup`. |
| **Notes** | `NotesScreen.js` (46.6 KB) | Hidden full-screen route (tab bar hidden). Header: back chevron + `"Notes"` + accent `New` button. Body: `Full Notes vs Key Hints Only` toggle, live Mic control bar, Expo Go notice + mic level test, any-language auto-detect + switcher, cross-language live auto-translate, far-field/Bluetooth mic profile, Thinking Kit frameworks, book-style page editor + page navigation, offline OS share-sheet export. **Missing `Original \| Polished` toggle.** |
| **Sticky Notes** | `StickyNotesScreen.js` (26.5 KB) | Hidden full-screen route (tab bar hidden). Header: `"Paper Sticky Notes"`. Always-visible `+ Add` / `Pin` action bar. Designer card: **Size** (`Small 2×2 / Medium 3×2 / Large 4×2`), **5 readable paper formats**, **6 paper colors**, font size, style. Saved notes grid below. |
| **Stats** | `StatsScreen.js` (25.4 KB) | **LOCKED.** Eyebrow `"AMG FOCUS"` + `"Analytics & Insights"`, `Day / Week / Month` segmented pill, completion ring + peak focus hour, consistency score & streak, weekly time donut (`DonutChart`), night reflections summary, `LiquidBarChart`, work log history (read + delete), track filter modal. |
| **Settings** | `SettingsScreen.js` (68.6 KB) | Eyebrow + `"Settings & Workspace"`. Collapsible groups: **1. Account & Multi-Device** (name, subtitle, mobile, email, country, state, Log Out, Link Device); **2. Theme Kit & Widget Studio** (`Theme Settings` + `Widget Studio` buttons); **Mode, Work Hours & Wishes** (`ModeSwitcher`, work-hours boundary, show wishes, birthday/anniversary); **3. Focus Tracks & Targets**; **4. Smart Daily Rituals & Alerts**; **5. Security & Account** (biometric lock); **6. Offline AI Pack (Optional)** — currently **buries** the Camera/Gallery/PDF scanner (`ImagePicker` ~L222, `DocumentPicker` ~L251, `runAiDocumentScan`, `AiPlanConfirmSheet` ~L1360). Brand footer. **Developer Portal is NOT in Settings** (separate gated login/dashboard). |

### 1.4 Explicitly 100% UNCHANGED (Locked Scope)
- All **14 color themes** + custom hex wheel, **4 base surfaces** (`system`, `light`, `dark`, `amoled`).
- `neumorphic` / `glass` / `flat` card styles, border glow levels, density modes, radius scale, and `Neu*` primitives.
- All 22 companion mascots (visual identity preserved).
- **Stats / Analysis** calculation logic, charts, and layout (`StatsScreen.js`, `DonutChart.js`, `LiquidBarChart.js`, `computeDashboardAnalytics`).
- **Cloud Sync** (`cloudSyncService.js`, `cloudConfig.js`, `docs/apps_script_dev_sync.gs`).
- **Existing 18 SQLite tables** (additive migrations only — zero renames/drops).
- **Notifications & Widget Task Handler** (`notificationService.js`, `widgetTaskHandler.js`).
- **Developer Portal** (`DeveloperLoginScreen.js`, `DeveloperDashboardScreen.js`) — stays hidden & locked behind existing dev authentication.
- **Onboarding Slides**, Sign-In / OTP / Welcome, and Biometric Lock flow.

---

## 2. Surgical Upgrade Diff (Old UI → Template 3 Minimal Upgrades)

> **Rule:** Every existing card, token, and control remains intact. Only **add**, **lock**, or **relocate** the items in the **Change** column. All route names stay identical, plus **one** new hidden route: `Assistant`.

### 2.1 Navigation Shell — `FloatingDock` + Detached AI/Mic Orb

| Aspect | KEEP (Old UI) | CHANGE (Surgical Template 3 Addition) |
|---|---|---|
| Navigator & Routes | React Navigation 7 tabs; all route names (`Home`, `Tasks`, `Calendar`, `Stats`, `Settings`, `Notes`, `StickyNotes`, `WidgetStudio`, `ThemeSettings`) remain registered for deep links & tour targets | Register **one new hidden route**: `Assistant` (`AssistantScreen.js`, `unmountOnBlur: true`). |
| Bottom Navigation Bar | Same Ionicons family (`24px`), active = `theme.accent` + `5px` dot, inactive = `theme.textMuted`, `surfaceElevated` bg, `1px accentBorder`, same shadow | Replace `NeuBottomTabBar` render with new **`src/components/FloatingDock.js`**: floating pill (`left/right: 16`, `bottom: max(12, insets.bottom)`, `height: 60`, `RADIUS.pill`) holding **4 tabs**: `Home` · `Tasks` (label `"Plan"`) · `Notes` · `Stats`. |
| AI / Voice Entry | — *(none previously)* | Add **detached `60×60` circular orb** to the right of the pill (`bg: theme.accent`, `sparkles` / `mic` icon): **tap** → `navigate('Assistant')`; **long-press (350 ms)** → `navigate('Assistant', { autoListen: true })` for instant voice capture. |
| Calendar & Settings Reach | `Calendar` already reachable via Tasks `"Calendar"` segment & Home 7-day strip | `Settings` reachable via new **gear icon** (`settings-outline`) in Home header top-icon row (and Tasks header). Routes remain registered. |
| Dock Visibility | Hidden on `WidgetStudio`, `ThemeSettings` | Hidden on `WidgetStudio`, `ThemeSettings`, **`Assistant`**. **Shown** on `Notes` & `StickyNotes` (since `Notes` is now a dock tab). |
| Scroll Clearance | Standard tab height padding | Export **`DOCK_CLEARANCE = 84`** (`60 + 24`) from `FloatingDock.js`; apply to `paddingBottom` of scrollable views on `Home`, `Tasks`, `Calendar`, `Notes`, `StickyNotes`, `Stats`, `Settings`. Update `bottom_nav_bar` tour target ref to wrap the dock. |

### 2.2 Screen-by-Screen Keep vs. Change Matrix

| Screen | KEEP (100% Preserved) | CHANGE (Surgical Minimal Additions Only) |
|---|---|---|
| **Home** (`HomeScreen.js`) | Brand card, logo, live theme bar (long-press), mascot greeting, streak pill, Normal/Prep/Exam Week pill, Daily Wish box, Active Tasks card, 7-day strip, `HomeQuickIconDock`, timer + Brain Dump + Feynman, Water bar, MITs, reminders, timeline, heatmap, reflection, Sticky pad | (1) In brand-row **top-icon row**, order: **`[📷 Camera]`** (opens `ScheduleScanSheet`) · existing Palette · existing Mode chip · **`[⚙ Gear]`** (Settings).<br>(2) Remove `· {cockpit short}` from date line; add unified **`ModeBadge`** pill (icon + label, tap → `ModeSwitcher` sheet) inside `metaPillRow` next to Streak & Schedule pills.<br>(3) Prepend **`Scan`** (`camera-outline`) as the first item in `HomeQuickIconDock`.<br>(4) Replace legacy `cockpit_mode` reads with `resolveAudienceMode(settings)`.<br>(5) Add `DOCK_CLEARANCE` bottom padding. |
| **Tasks / Plan** (`TasksScreen.js`) | Eyebrow + title, Focus Tools timer pill, round `+` FAB, `Active Now \| Upcoming \| Calendar` pill, monthly calendar, routines, MIT pacing bar, task list, completed history, Exam Prep & Syllabus Tracker | (1) Add **`Upload`** icon pill (`cloud-upload-outline` / camera) in header before the timer pill → `ScheduleScanSheet`.<br>(2) Add **`ModeBadge`** right under title.<br>(3) Add subtle **`Scan schedule`** link in the Exam Prep card header.<br>(4) Optional compact gear icon in header corner.<br>(5) Add `DOCK_CLEARANCE` bottom padding. |
| **Calendar** (`CalendarScreen.js`) | Month nav, `Today`, regional globe dropdown, holiday stars grid, Reminders, selected-day Tasks & Work Logs, modal | (1) Add **`Upload`** icon beside `+` button → `ScheduleScanSheet`.<br>(2) Add `DOCK_CLEARANCE` bottom padding. |
| **Shared Scanner** (NEW `ScheduleScanSheet.js`) | Reuses existing `ImagePicker`, `DocumentPicker`, `runAiDocumentScan`, and `AiPlanConfirmSheet` | Extract Settings §6 scanner into **`src/features/scheduleImport/ScheduleScanSheet.js`**. Flow: **1. Source** (`Camera` via `launchCameraAsync` / `Gallery` / `PDF`) → **2. Type** (`College Timetable` / `Work Roster` / `Exam Schedule`) → **3. Parse** (`runAiDocumentScan`) → **4. Confirm** (`AiPlanConfirmSheet` editable rows) → Save. If AI Pack is not installed: show **`Install AI Pack (optional)`** CTA + **`Enter manually`** fallback (never blocks user). |
| **Widget Studio** (`StudioV2Screen.js`, `CanvasBoard.js`, `StudioDrawer.js`, `ElementsPalette.js`, `FocusDashboardWidget.js`) | Size chips (`2×1/4×2/4×3/2×2`), grid math, smart photo crop (`photoCrop.js`), Sticky pill, `StickyStylePopup`, existing surfaces / harmonies / opacity / radius / wishes controls, `widget_layout_v2_json` & `widget_config_json` keys | (1) **`isEditing` defaults to `false`:** opens to a **locked, pre-arranged preview** (`parseLayoutV2 \|\| buildDefaultLayoutV2`) — zero drag handlers, zero grid lines, zero remove zone. Preview shows size chips, **`Pin to Home`**, and header **`Customize`** button.<br>(2) **Customize mode:** header switches to **`Done`** (`persistAll()`), drag/grid activates. Tapping any element shows floating chip row **`Icon · Color · Remove`**.<br>(3) **Top compact tab strip** moved directly **under the preview** (drawer `maxHeight: '45%'`): **`Layout \| Elements \| Icons \| Style \| Photo \| Wishes`**.<br>(4) **Restored controls:** `Layout` gets **Template picker** (restore `setTemplateId`), layout presets, shape, & **Reset to default**; `Style` adds **`ColorWheelPicker`** (accent/bg/text → `config.proColors`) + **Companion & Mood picker**.<br>(5) **NEW `IconSymbolPicker.js`:** bottom sheet with **Icons** (searchable curated Ionicons grid) and **Symbols / Emoji** tabs. Persist `config.iconOverrides` inside existing `widget_config_json` (**no DB migration**). `FocusDashboardWidget` & `CanvasBoard` read overrides with fallback. |
| **Notes & Sticky** (`NotesScreen.js`, `StickyNotesScreen.js`) | All voice recording, language detect, auto-translate, far-field/Bluetooth mic profile, Thinking Kit, book-style page editor, export; all Sticky S/M/L presets, 5 formats, 6 colors, font size, Pin | (1) Add **`Original \| Polished`** segmented toggle per note/page in `NotesScreen.js`. `Polished` is computed on the fly with `voiceCleaner.js` (**pure JS, zero DB migration**); optional **`Use polished`** button overwrites text after confirm. Remember preference in setting `voice_note_view_mode`.<br>(2) Add **`Sticky`** pill in `Notes` header and **`Voice`** pill in `StickyNotes` header for 1-tap switching.<br>(3) Keep floating dock **visible** on both screens + add `DOCK_CLEARANCE` padding. |
| **AI Assistant** (NEW `src/screens/AssistantScreen.js`) | Reuses `voiceCleaner.js`, `intentParser.js`, existing `AppContext` read/write actions, and `NeuCard` styling | New hidden route `Assistant`: header back + `"Assistant"` + explicit badge **`Offline · Tier 1`** (`voiceCleaner` + `intentParser` + in-memory `AppContext` queries; FTS5 in later phase) or **`Offline · Tier 2`** when AI Pack is installed *(verify exact installed-status export name in `aiPackManager.js` during implementation)*. Chat bubbles, suggestion chips (*"What's due tomorrow?"*, *"Plan my exam week"*, *"Scan timetable"*), composer + mic button. `autoListen: true` starts voice capture immediately. **Every proposed SQLite write renders as a Confirm Card (`Cancel / Save`) first.** |
| **Settings** (`SettingsScreen.js`) | All existing collapsible groups 1–5, Work-Hours, Wishes, Rituals, Biometric lock, Link Device, brand footer | (1) Group 2 gains a quick **`Home Dock Style`** row (surfaced from `HomeQuickIconDock` shape/color options) next to `Widget Studio`.<br>(2) Group 6 renamed **`Schedule Import & Offline AI Pack`** — its button opens the shared `ScheduleScanSheet`.<br>(3) Add `DOCK_CLEARANCE` bottom padding.<br>(4) **Developer Portal remains hidden & locked** (never added to Settings). |
| **Onboarding** (`OnboardingSlidesScreen.js`) | 100% unchanged (4 slides, Slide 1 mode selector, Slide 3 theme picker) | *Deferred (optional later):* `"Scan timetable"` link on Slide 4. |
| **Stats** (`StatsScreen.js`) | **100% unchanged** (logic, charts, cards, filter modal locked) | Add `DOCK_CLEARANCE` bottom padding only. |

---

## 3. Bloat Cleanup Checklist (From Proposal §1)

All items below carry **zero risk to SQLite tables or Cloud Sync**.

- [ ] **Delete legacy `src/screens/WidgetStudioScreen.js` (51.7 KB)** — *When:* Batch 3 (only after V2 preview/Customize/IconPicker parity is verified on device). Repoint `App.js` route `WidgetStudio` and `src/widget/WidgetConfigActivityScreen.js` directly to `StudioV2Screen.js`; remove `ff_studio_v2` guard. *Risk:* None (same settings keys).
- [ ] **Lazy-require `DeveloperDashboardScreen.js` (46.1 KB) & `DeveloperLoginScreen.js` (16.4 KB)** in `App.js` — *When:* Batch 3. Load only when `devSession` or `devLoginVisible` is true. *Risk:* None.
- [ ] **Switch non-Home tabs to React Navigation `getComponent`** in `App.js` — *When:* Batch 3. Cuts initial JS parse & cold-start RAM. *Risk:* None.
- [ ] **Verify Home modals mount only when visible** (`{visible ? <Modal /> : null}`) — *When:* Batch 1/3 check. *Risk:* None.
- [ ] **Remove old `NeuBottomTabBar` code** in `App.js` — *When:* Batch 3 (once `FloatingDock` is confirmed working). *Risk:* None.
- [ ] **Verify-then-delete unreferenced services** (`bluetoothTransferService.js`, `devTriggerEngine.js`, `voiceTranslationService.js`) — *When:* Batch 3. **Grep root `index.js`, `app.json`, and `NotesScreen.js` first** *(especially `voiceTranslationService.js`, since `NotesScreen.js` has cross-language live translate)*. *Risk:* None once verified unreferenced.
- [ ] **Merge `noteExportService.js`** helpers into Notes share/export menu (or delete if already duplicated) — *When:* Batch 3. *Risk:* None.
- [ ] **Merge `culturalCalendarService.js`** unique helpers into `wishesEngine.js` / `holidays.js` — *When:* Batch 3. *Risk:* None.
- [ ] **Deprecate `COCKPIT_MODES` reads** in favor of `resolveAudienceMode()` (keep one-way mapping for existing `cockpit_mode` values) — *When:* Batch 1. *Risk:* Low (read fallback kept).
- [ ] **KEEP (do NOT delete):** `src/widget/widgetTaskHandler.js`, `src/widget/QuickWidgetOverlayScreen.js`, `src/widget/WidgetConfigActivityScreen.js` (registered outside `src/` import graph).

---

## 4. Implementation Order (Low-Token Batches)

### Batch 1 — Floating Dock, Schedule Scan & AI Assistant Entry
- **Suggested model tier:** Medium/high (multi-file navigation + new shared sheets).
- **New files:**
  - `src/components/FloatingDock.js` (pill + detached orb + `DOCK_CLEARANCE = 84`)
  - `src/components/ModeBadge.js` (reusable unified audience pill)
  - `src/features/scheduleImport/ScheduleScanSheet.js` (Camera / Gallery / PDF + manual fallback)
  - `src/screens/AssistantScreen.js` (Tier 1 / Tier 2 badge + confirm cards + `autoListen`)
- **Edited files:**
  - `App.js` (swap tab bar to `FloatingDock`, visible 4 tabs, add hidden `Assistant` route, dock visibility rule)
  - `src/screens/HomeScreen.js` (header Camera + Gear icons, `ModeBadge`, prepend `Scan` to dock, `resolveAudienceMode`, `DOCK_CLEARANCE`)
  - `src/screens/TasksScreen.js` (header Upload pill, `ModeBadge`, Exam Prep scan link, `DOCK_CLEARANCE`)
  - `src/screens/CalendarScreen.js` (header Upload icon, `DOCK_CLEARANCE`)
  - `src/screens/SettingsScreen.js` (§6 renamed & wired to `ScheduleScanSheet`, Group 2 `Home Dock Style` row, `DOCK_CLEARANCE`)
  - `src/screens/StatsScreen.js` (`DOCK_CLEARANCE` bottom padding only)
- **Do NOT touch:** `database.js`, `cloudSyncService.js`, `StatsScreen.js` logic, `OnboardingSlidesScreen.js`, Developer Portal, `WidgetStudio*`.
- **Verification:** `npx expo lint`; `npx tsc --noEmit` (if `tsconfig.json` exists); on device confirm floating dock, orb tap (Assistant) & 350 ms long-press (voice capture), `ScheduleScanSheet` both with and without AI Pack, and `ModeBadge` sync.

### Batch 2 — Widget Studio Pre-Arranged Lock, Top Tabs & Icon Picker
- **Suggested model tier:** High (gesture state + widget renderer sync).
- **New files:**
  - `src/features/widgetStudio/IconSymbolPicker.js` (searchable Ionicons + Symbols/Emoji sheet)
- **Edited files:**
  - `src/features/widgetStudio/StudioV2Screen.js` (`isEditing` default `false`, `Customize / Done`, `setTemplateId`, `ColorWheelPicker`, Companion/Mood picker, `iconOverrides`)
  - `src/features/widgetStudio/CanvasBoard.js` (`editable` prop locks pan/grid/remove, element tap chip row `Icon · Color · Remove`, reads `iconOverrides`)
  - `src/features/widgetStudio/StudioDrawer.js` (compact sticky **top** tab strip `Layout | Elements | Icons | Style | Photo | Wishes`, `maxHeight: '45%'`)
  - `src/features/widgetStudio/ElementsPalette.js` (read override icons with fallback)
  - `src/widget/FocusDashboardWidget.js` (read `config.iconOverrides` with fallback)
- **Do NOT touch:** `widgetTaskHandler.js`, `photoCrop.js` math, `gridMath.js` bounds rules (keep working behavior), `database.js`, `cloudSyncService.js`.
- **Verification:** `npx expo lint`; on device confirm Studio opens **locked & pre-arranged**, drag activates only after **Customize**, all 6 tabs reachable immediately under preview, Template/ColorWheel/Companion restored, and icon override appears identically on pinned Android widget.

### Batch 3 — Notes `Original | Polished` Toggle + Bloat Cleanup
- **Suggested model tier:** Standard (surgical UI + safe verified deletions).
- **Edited files:**
  - `src/screens/NotesScreen.js` (`Original | Polished` toggle computed live via `voiceCleaner.js`, optional `Use polished` confirm overwrite, `voice_note_view_mode` setting, `Sticky` header pill, `DOCK_CLEARANCE`)
  - `src/screens/StickyNotesScreen.js` (`Voice` header pill, `DOCK_CLEARANCE`)
  - `App.js` + `src/widget/WidgetConfigActivityScreen.js` (execute §3 deletions, `getComponent`, lazy dev screens, remove `NeuBottomTabBar` & `ff_studio_v2` guard)
- **Do NOT touch:** `database.js` tables, `cloudSyncService.js`, `widgetTaskHandler.js`, `QuickWidgetOverlayScreen.js`.
- **Verification:** `npx expo lint`; run Dev Monitor **"Run All Checks"** (`healthCheck.js`) → **0 `FAIL` lines**; quick smoke test on Notes, Sticky, Widget Studio, Cloud Sync indicator, and Assistant.
