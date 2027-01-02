# AMG Focus Flow — Architecture & Product Specification

> Offline-first Android productivity companion built with Expo / React Native, SQLite, and `react-native-android-widget`.

## 1. Dual-Audience Mode (`Student` | `Working Pro` | `Hybrid`)

Focus Flow adapts its vocabulary, planning rhythm, and notification boundaries to the user's selected mode with a single 1-tap switcher in **Onboarding** and **Settings**.

| Mode | Key | Primary Labels | Secondary Focus |
|------|-----|----------------|-----------------|
| **Student** | `student` | `Classes & Exams`, `Study Blocks`, `Exam Countdown` | Routines, Revisions, Streaks |
| **Working Pro** | `working_pro` | `Meetings & Deadlines`, `Focus Sprints`, `Project Milestones` | Post-meeting action items, Work-Hours Boundary |
| **Hybrid** | `hybrid` | `Classes, Meetings & Deadlines` | Unified balance of academics & work |

*Legacy keys (`internship`, `zen`) remain gracefully mapped for backward compatibility.*

### Unified Offline SQLite Tables (Planned & Active Schema)
All data remains 100% local in `amg_focus_flow.db` (zero mandatory cloud dependency):

- **`recurring_schedule`**: Unified table storing both weekly **college timetables** (lectures, labs, room/faculty) and **work shifts / recurring meetings** (standups, 1:1s, office blocks) with `day_of_week`, `start_time`, `end_time`, `audience_tag` (`student` | `work`), and `alert_enabled`.
- **`deadlines`**: Unified store for **exams, assignments, lab submissions** AND **project sprints, client deliverables, and review deadlines**, including `due_date`, `due_time`, `weight`, `readiness_pct`, and `priority_tag`.
- **`study_plan_blocks`**: Time-blocked execution units mapped to `deadlines` or `recurring_schedule`, supporting both T-7 exam revision plans and sprint deep-work blocks.

### Work-Hours Boundary & Priority Matrix Tags
- **Work-Hours Boundary**: Configurable `work_hours_start` / `work_hours_end` (default `09:00`–`18:00`) with a mute toggle (`work_hours_boundary_enabled`) that suppresses non-urgent work alerts outside working hours.
- **Priority Matrix Tags**: Every task supports lightweight categorization via:
  - **`Urgent`** — time-critical deliverables & exams.
  - **`Deep Work`** — uninterrupted 45–90 min focus blocks.
  - **`Quick 5-Min`** — fast wins, messages, & post-meeting action items.

---

## 2. Offline AI Automation Layer (Phase 2 Optional Pack)

To keep the core APK ultra-lightweight, fast, and RAM-friendly:

- **Core App (Available Now — Zero Download):**
  - **Instant Voice-to-Task** via native on-device speech recognition (`expo-speech-recognition`) directly from the **Home-Screen Widget `Mic` button** (`amgfocusflow://quick/voice`), opening a lightweight translucent overlay without launching the full app.
  - Supports multi-language auto-detect (English, Tamil, Hindi, etc.) with instant destination pills to save a **`Task`**, **`Action Item`** (post-meeting), or **`Voice Note`**.
- **Phase 2 Optional On-Device Pack (Downloadable):**
  - Powered by **LiteRT-LM** (`litertlm-android`) running quantized **Gemma 4 E2B / E4B** (`.litertlm` pack downloaded on demand).
  - Automatic **GPU → CPU fallback** for broad Android hardware compatibility.
  - Capabilities:
    - On-demand **timetable / work roster / exam PDF & photo parsing** directly into `recurring_schedule` and `deadlines`.
    - **T-7 Weighted Planning** that auto-generates `study_plan_blocks` in the 7 days preceding exams or major project deadlines.

---

## 3. Canva-Style Widget Studio & Smart Photo Cropping

- **Interactive Click-and-Drag Canvas** at the top of `WidgetStudioScreen.js` with snap-to-grid alignment for live layout editing.
- **Compact Horizontal Elements Palette** directly below the canvas:
  `Tasks`, `Voice Mic`, `Smiley`, `Motivation / Wishes`, `Clock / Countdown`, `Progress Ring`, `Sticky Note`.
  Tap to toggle/add, drag on canvas to reposition, or drag off the canvas to remove.
- **Shortened 5-Tab Bottom Drawer** (eliminates long vertical scrolling):
  1. `Canvas` — size preview (`2×1`, `4×2`, `4×3`), pin & refresh, snap layout presets.
  2. `Elements` — element toggles, companion icon selector, reorder & quick swaps.
  3. `Photo & Crop` — exact aspect-ratio photo picker (`2×1` = `2:1` · `480×240px`, `4×2` = `2:1` · `720×360px`, `4×3` = `4:3` · `720×540px`, `2×2` = `1:1` · `480×480px`) powered by `expo-image-picker` (+ `expo-image-manipulator` resize hook), saved locally with dark/light scrim and opacity slider.
  4. `Style` — premium surface themes, opacity, corner radius, accent & color harmonies.
  5. `Wishes` — Offline Daily Wishes toggle, ticker mode, custom message & Birthday/Anniversary preview.
- **Sticky Notes Customization**: Compact tab/popup for paper texture, shape, pastel color, size presets (`Small 2×2` / `Medium 3×2` / `Large 4×2`), and 1-tap `Pin to Home Screen`.

---

## 4. Responsive One UI Android Widgets & Direct Voice Input

| Provider | Size | Layout Highlights |
|----------|------|-------------------|
| `FocusWidgetPill` | `2×1` | Compact `16–18dp` One UI icons, tight `8dp` padding, single-line active task + quick `+` and `Mic` buttons (zero clipping). |
| `FocusWidgetCompact` | `4×2` | Balanced `20–22dp` icons, active task/routine row, Smiley companion, `+ Add`, `Mic`, and **corner-curve-safe Motivation / Daily Wish** (`minHeight`, `flexShrink: 0`, `maxLines={2}`). |
| `FocusWidgetFull` | `4×3` | Full dashboard with Tasks/Routines (`✕` / `✓` Smiley reactions), Countdown/Progress, `Mic`, `+ Add`, and Motivation/Wishes banner. |
| `StickyNoteWidget` | `2×2`–`4×2` | Independent pinned paper sticky notes with interactive checkboxes. |

---

## 5. Offline Daily Wishes & Occasion Greetings (`src/utils/wishesEngine.js`)

100% offline engine inspecting device date (`MM-DD`), year-specific lunar/festival dates (via `src/data/holidays.js`), weekday, and time of day:

- **Special Occasions & Holidays:** New Year (`Jan 1`), Thai Pongal, Republic Day (`Jan 26`), Independence Day (`Aug 15`), Teachers' Day (`Sep 5`), Diwali, Christmas (`Dec 25`), plus user's custom **Birthday** / **Anniversary** (`MM-DD`) from Settings.
- **Regular Weekdays:** Fresh weekday + time-of-day wishes (e.g., `"✨ Happy Monday! Fresh week, fresh focus."`, `"🔥 Midweek Momentum!"`, `"☀️ Good Morning!"`).
- Controlled via the **Show Wishes** toggle in Widget Studio and Settings; displayed on both `HomeScreen` and inside `4×2` / `4×3` widgets.
