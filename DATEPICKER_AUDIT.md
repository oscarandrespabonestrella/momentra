# Momentra DatePicker: Functional Audit

**Scope:** `@momentra/angular` 0.1.0-alpha.1 (`projects/momentra`): `mtr-date-picker` and everything it is built on (calendar engine, adapters, forms base classes, validation, localization), plus `mtr-date-range-picker` and the new `mtr-multiview-calendar` / `mtr-infinite-calendar` where they share selection and accessibility concerns.
**Date:** 2026-11-28 · **Code audited:** `origin/main` at `e86ae5a`, plus the uncommitted P0 fixes described in §0.
**Type:** audit. Apart from the P0 fixes the user asked for, no source code was changed and no dependencies were installed.

> **Revision note.** The first version of this report audited a stale local checkout (`9f62eb5`, 13 commits behind `origin/main`, still named *Chronora*). This version re-checks every finding against `e86ae5a`. Upstream changed several findings since then: the library was renamed to Momentra, and the range picker gained a two-month popup, the inputs gained per-segment stepping and spinners, a runtime theme signal was added, and the multiview, infinite and datetime-input components are new. Each finding below is marked if it changed.

## How each claim was checked

| Tag | Meaning |
| --- | --- |
| **[V-test]** | Verified: a spec covers the behaviour, and the suite passes. |
| **[V-code]** | Verified by reading the source and tracing the code path. Not executed by me. |
| **[A]** | Assumption or inference that still needs confirmation, for example how a screen reader behaves. |

**Test runs (Vitest 5.1.1, jsdom):**
- **Upstream `e86ae5a` as pulled:** 17 files, **337 tests, all passing**.
- **With the P0 fixes:** 20 files, **360 tests, all passing**. That is 23 new tests; 18 of them failed before their fix and 5 are regression guards (axe runs, unchanged styling, label fallback, hover preview).
- `npm run examples:check`, `ng build momentra` and `ng build docs` are clean.
- Not run: real browsers, real screen readers, SSR, and the `test:tz` matrix.

---

## 0. Status of the P0 fixes (uncommitted, in the working tree)

| P0 | Status | Change |
| --- | --- | --- |
| Error display cut off from Angular's form state | ✅ **Fixed** | `MomentraFormControl` binds lazily to the host `NgControl` (`ngDoCheck`) and follows `control.events`. `touched` mirrors the control, so `markAllAsTouched()` shows errors and `reset()` hides them. Errors from other validators (all keys except Momentra's own `mtr*`) set `invalid`/`aria-invalid` and show a message when a template exists (`core/forms/momentra-form-control.ts:56, 135-161`). Tests: `core/forms/forms-state.spec.ts` (reactive and template-driven). |
| Range selection not exposed to assistive technology | ✅ **Fixed** for `mtr-date-range-picker`, `mtr-multiview-calendar` and `mtr-infinite-calendar` | New `mtr-calendar` input `selectedRange`. Every day of the committed range is `aria-selected` and `aria-pressed`, the end days are named "…, Start date" / "…, End date", and the hover preview stays visual only. Bound on **both** popup calendars. Upstream's live footer summary ("Nov 18 – Dec 3, 2026 · 16 days") is kept. Tests: `date-range-picker.component.spec.ts` › "range state for assistive technology", including a range spanning both months. **Multiview calendar:** each cell now has a separate ARIA-only `announced` state computed from the committed value, so the hover preview and the solid `mtr-selected` styling are unchanged. It drives `aria-selected` and `aria-pressed` in all three modes, and the range ends get "Start date" / "End date" names (`multiview-calendar.component.ts`, `committedRange`). **Infinite calendar:** `aria-pressed` on the selected day. Tests: `calendar/extended-calendars-a11y.spec.ts` (9 tests, including axe runs for both calendars and `mtr-datetime-input`). |
| Range inputs override the author's label | ✅ **Fixed** | Inputs are named with `aria-labelledby` = the author's label (`ariaLabelledby`, or any `<label for=inputId>`, which gets an id if it has none) followed by a hidden "Start date" / "End date" span. Tests: `ranges/date-range-picker/range-labels.spec.ts`. |
| No screen-reader testing | ⏳ **Open** (needs a person with NVDA and VoiceOver) | Mitigation: day buttons now carry `aria-pressed`, so the selected state is on the focused element (`calendar.component.spec.ts` › "exposes the selected state on the focusable day button itself"). |

## 0b. RTL support (P1, branch `fix/rtl-support`, stacked on the P0 branch)

| Area | Change | Evidence |
| --- | --- | --- |
| Direction detection | `isRtl()` reads the nearest `dir` attribute, falling back to computed CSS `direction`. Works for `dir` on `<html>`, a container, the component, or the CDK `Dir` directive. | `core/utils/direction.ts` |
| Keyboard | ←/→ mapped through `logicalArrowKey` in `mtr-calendar`, multiview, infinite calendar and the time-list columns. In RTL, ← = next day or next list. | [V-test] `testing/rtl.spec.ts` (10 tests); checked in Chromium |
| Popups | Rendered in the overlay container (outside the page DOM), so each popup copies its field's direction on open (`dir` on `.mtr-popup`) and uses mirrored anchor positions (`POPUP_POSITIONS_RTL`), aligned to the field's right edge. Covers the date, time, date-time and range pickers. | [V-test] popup `dir`; Chromium: popup right edge = field right edge with `dir` on a container only |
| Layout | Physical `left`/`right` CSS replaced by logical properties (presets border, separators, spinner and rail borders, ghost buttons); previous/next chevrons flip with `:dir(rtl)`. | [V-code]; Chromium screenshots of the two-month range popup and date picker |
| Limits | Direction is read when the popup opens (not live while it is open). Not checked with a screen reader, or in Firefox or Safari. The today dot stays centred with physical `left: 50%` (symmetric). | – |

---

## 1. Executive summary

Momentra's DatePicker has a solid core:
- An adapter abstraction with a contract suite, and a pure calendar engine.
- Strict parsing, and date-only semantics that stay correct in every time zone.
- One set of validation rules shared by the components and the form validators.
- Signal-based APIs, axe-core checks, and a good test suite.

Since the stale audit, upstream closed several gaps:
- The **range picker shows two months**.
- **↑/↓ step the segment under the caret** (day, month or year), with optional **spinner buttons**.
- The **global theme can be switched at runtime**.
- A **multiview calendar** adds inline `multiple` and `range` selection, and an **infinite scrolling calendar** is new.

With the P0 fixes in place, including the multiview and infinite calendars, which had repeated the range-selection defect, the weak points are:
1. **No real screen-reader testing.** This is the only P0 left, and it needs a person.
2. ~~No right-to-left support~~ **Fixed** on branch `fix/rtl-support`: mirrored ←/→ in every grid and time list, popups copy their field's direction, logical CSS, flipped chevrons (§0b).
3. **Parsing is strict but rigid:** one pattern, no ISO fallback when pasting, no mask. Segment stepping helps keyboard editing, though.
4. **The input is announced as a combo box but ↑/↓ edit the date.** Segment stepping makes this more deliberate, but the conflict with what the role promises remains.
5. **Smaller defects:** ~~the `open` model bypasses the open/close guards~~ (fixed on `fix/open-model`); ~~derived locales mix English UI strings with localized names~~ (fixed on `feat/locale-packs` for fr/de/it/pt/es-*); ~~the global locale can't be changed at runtime~~ (fixed on `feat/runtime-locale`); ~~ranges may span disabled days~~ (fixed on `feat/no-disabled-in-range` via `allowDisabledInRange`).
6. ~~**Three separate grid implementations**~~ (fixed on `refactor/shared-day-grid`: shared `MtrCalendarCell` / `MtrGridcell` directives) (calendar, multiview, infinite): the range-selection defect had to be fixed three times, and the next accessibility or keyboard fix will too, unless they share cell markup.

**Verdict:** with the P0 fixes it's a credible single-date, range and multi-month picker for LTR and RTL Reactive/Template forms, and it is now competitive with PrimeNG and NG-ZORRO on multi-month ranges. It still trails Material, Kendo and Syncfusion on RTL, input formats and masking.

---

## 2. Current architecture

```
DatePickerComponent ─extends→ MomentraPopupControl ─extends→ MomentraTextControl ─extends→ MomentraFormControl
   (date-picker.component.ts)     (popup-control.ts)           (text-control.ts)                (momentra-form-control.ts)
        │                              │ open/close, Esc, Alt+↓       │ text⇄value, parse,               │ CVA + Validator, locale, labels,
        │                              │ outside click, focus return  │ segment stepping, spinners       │ touched/invalid ⇄ NgControl (P0 fix)
        ├─ MtrFieldShell: border box, clear, toggle and spinner buttons
        ├─ CdkConnectedOverlay + CdkTrapFocus: popup role="dialog" aria-modal
        └─ CalendarComponent ── calendar-engine.ts (pure) ── DateAdapter<TDate> (native / date-fns / Luxon)
DateRangePickerComponent: extends MomentraFormControl directly; two mtr-calendar panels kept consecutive (onMonthChange)
MultiviewCalendarComponent (new): N months under one header, modes single | multiple | range; its own grid markup
InfiniteCalendarComponent (new): vertically scrolling months with a month rail; its own grid markup
DateTimeInputComponent (new): text input for a date-time
MomentraSettings: frozen config + theme signal (runtime theme); locale resolution
```

Strengths are unchanged [V-code]: adapters need only primitives, so behaviour is identical everywhere; `create()` never rolls over; ISO `yyyy-MM-dd` reads as a local day; components are standalone, `OnPush`, signal-based and generic over `TDate`.

Architectural debt [V-code]:
- ~~**Three grid implementations.**~~ (cell markup shared since `refactor/shared-day-grid`) `mtr-calendar`, the multiview calendar and the infinite calendar each render their own grid and cells. ARIA and keyboard fixes land in one and not the others: the range-selection defect had to be fixed in all three separately.
- ~~The range picker re-implements the popup logic~~: fixed on `refactor/popup-controller`. `MomentraPopupControl` and the range picker now share a `PopupController` (`inputs/shared/popup-controller.ts`).
- Global config is frozen, except `theme`, which is now a signal (`momentra-settings.ts:27, 32`).
- Popup coordination between the two range calendars is approximate. Upstream's own note says keyboard focus crossing from the left month into the right one "pages both by a month instead of handing focus over" (`date-range-picker.component.ts:452`).

---

## 3. Feature coverage matrix

Status: **FULL** = FULLY_SUPPORTED, **PARTIAL** = PARTIALLY_SUPPORTED, **MISSING**, **BUG** = BUG_OR_DEFECT, **N/A** = NOT_APPLICABLE. Paths are relative to `projects/momentra/src/lib/`. **Δ** marks a row that changed since the stale audit.

### A. Focus management

| Requirement | Status | Evidence | Tests |
| --- | --- | --- | --- |
| Programmatic `focus()` | **FULL** (`feat/open-on-and-focus`) | `focus()`/`blur()` on `MomentraTextControl` (every text control and picker); the range picker adds `focusEnd()` and `blur()`. | [V-test] `open-on.spec.ts` |
| Programmatic `blur()` | MISSING | – | – |
| Open on input focus or click | MISSING | No option; the input binds only `input`, `keydown` and `blur` (`date-picker.component.html:36-38`). | – |
| Programmatic `open()`/`close()` | **FULL** (fixed on `fix/open-model`) | `openPopup()`/`closePopup()` are guarded, and `[(open)]` now goes through them: a separate `isOpen` state drives the overlay; an effect routes host writes through the guarded methods, reverts the binding when opening is refused, and closes the popup when the field stops being interactive (`popup-control.ts`, range picker likewise). [V-test] `inputs/shared/open-model.spec.ts`; Chromium (docs "Open state and events" demo). |
| Focus returns to the input after selection | FULL | `onCalendarSelect → closePopup(true)` (`date-picker.component.ts:87`). | [V-test] |
| Focus moves into the popup on open | FULL | `onAttach → focusActiveCell()` (`date-picker.component.ts:83`). | [V-test] |
| Focus after an outside click | PARTIAL | Deliberately not restored, so focus falls to `<body>` when it was inside the popup. | Partial |
| Tab inside the popup / Escape | FULL | `cdkTrapFocus` (`date-picker.component.html:65`); Escape handled on the input and the overlay. | [V-test] |
| Several pickers on one page | FULL [V-code] | Module-counter ids; an outside click closes the other picker. | – |
| **Δ** Focus across the two range months | **FULL** (fixed on `fix/range-month-focus`) | Arrow/Page keys leaving one month move focus into the other calendar (`focusElsewhere` hook on `mtr-calendar`); only leaving both months pages them. Also fixed the right month losing a day at month ends. [V-test] `range-month-focus.spec.ts`; Chromium. |

### B. Keyboard navigation

| Requirement | Status | Evidence | Tests |
| --- | --- | --- | --- |
| Arrows / Home / End / PageUp / PageDown (+Shift) | **FULL (LTR and RTL)** | `moveFocus` (`core/utils/calendar-engine.ts:287`); ←/→ are mapped through `logicalArrowKey` (`core/utils/direction.ts`) in `mtr-calendar`, multiview and infinite calendars. [V-test] `testing/rtl.spec.ts`, checked in Chromium. **Δ** ↑/↓ in the month view now move 4 cells, matching the new 4-column layout. | [V-test] |
| Enter/Space select, Escape, Alt+↓ | FULL | Native buttons; `popup-control.ts:103`. | [V-test] |
| Alt+↑ closes; Ctrl+↓ drills down | PARTIAL | Alt+↑ closes from the field or the popup (`feat/open-on-and-focus`, `popup-controller.ts`). Ctrl+↓ is still missing; only Ctrl+↑ (`calendar.component.ts`). | [V-test] `open-on.spec.ts` |
| Focus stays inside min/max | FULL | `clampToRules` (`calendar-engine.ts:369`). | [V-test] |
| **Δ** ↑/↓ in the text input | PARTIAL / UX | They now step the **segment under the caret** (`text-control.ts:328`), and Shift/Ctrl fall back to month/year stepping (`:202`). Optional spinner buttons are labelled "Increase"/"Decrease", have `tabindex="-1"` and are pointer-only by design. This is still at odds with `role="combobox"` (§4). | [V-test] `extended-calendars.spec` |

### C. Date input

| Requirement | Status | Evidence |
| --- | --- | --- |
| Manual entry / strict parsing / invalid input kept | FULL | `text-control.ts:148`; `formatting/format-pattern.ts`. [V-test] |
| Configurable format / locale formats | FULL | `format` input, global setting, or `Intl`-derived (`localization/locale.ts:218`). [V-test] |
| Several accepted input formats | **FULL** (fixed on `feat/parse-formats`) | `parseFormats` input and global setting; `parseWithFallbacks` (`core/utils/parse-text.ts`) used by every text field and the range picker. [V-test] `parse-text.spec.ts`, `parse-formats.spec.ts`; Chromium. |
| Lenient separators / ISO paste fallback | **FULL** (fixed) | ISO shaped like the field, then `/` `-` `.` as one separator; still strict per candidate. [V-test] |
| Input mask | MISSING. **Δ** Segment-aware stepping is a partial alternative. | – |
| Two-digit-year pivot | PARTIAL | Fixed at 70 (`format-pattern.ts:295`). |
| Locale-ordered long-date and title formats | **FULL** (fixed on `feat/locale-packs`) | Derived from `Intl.DateTimeFormat#formatToParts` (`derivePattern` in `localization/locale.ts`). [V-test] `locale-packs.spec.ts` matches `Intl` output for 10 locales; Chromium. Limitation: languages with a genitive month form get the standalone name. |

### D. Validation

| Requirement | Status | Evidence |
| --- | --- | --- |
| min/max, disabled dates, custom filter, dynamic rules | FULL | `core/validators/validation.ts`. [V-test] |
| Errors reported to the form control | FULL | `NG_VALIDATORS`. [V-test] |
| **Δ** Error display follows the form's touched state | **FULL (P0 fixed)** | Was BUG; see §0. [V-test] `forms-state.spec.ts` |
| **Δ** Invalid state follows validators on the control | **FULL (P0 fixed)** | Was BUG; see §0. [V-test] |
| `min > max` misconfiguration | MISSING | Never detected. |

### E. Date range picker

| Requirement | Status | Evidence |
| --- | --- | --- |
| Start/end selection, presets, inputs kept in sync | FULL | [V-test] |
| **Δ** Two months side by side | **FULL** (was MISSING) | Left and right `mtr-calendar` (`date-range-picker.component.html`); only the left one has a Today button. [V-test] |
| **Δ** Live summary with day count | FULL | `summary` (`date-range-picker.component.ts:193`) in an `aria-live` footer. [V-code] |
| **Δ** Range state for assistive technology | **FULL (P0 fixed)** | See §0. [V-test] |
| **Δ** Author label kept on the inputs | **FULL (P0 fixed)** | See §0. [V-test] |
| Invalid-range prevention | **FULL** (`allowDisabledInRange` on `feat/no-disabled-in-range`) | Length limits disable days, and with `allowDisabledInRange: false` days past the next disabled day after the start are disabled, typed ranges that cross one report `mtrRangeIncludesDisabled`, and crossing presets are disabled (`firstDisabledAfter` in `core/validators/validation.ts`). Default `true` keeps the endpoint-only check. [V-test] `disabled-in-range.spec.ts`; Chromium (docs "No booked nights" demo). |
| Separate start/end form controls | MISSING | A single `{start, end}` control. |
| Focus returns to the edge being edited | PARTIAL | Always returns to the start input. |

### F. Localization and date handling

| Requirement | Status | Evidence |
| --- | --- | --- |
| Locale configuration / first day of week | FULL | [V-test] |
| UI strings for derived locales | **FULL** for en/es/fr/de/it/pt, PARTIAL for others | Packs picked by language subtag; other languages fall back to English with a dev-mode warning (`hasUiStrings`). fr/de/it/pt are drafts pending native-speaker review. Apps add or correct languages with `provideMomentra({ uiStrings })` (by language or full code, partial entries layered). [V-test] `ui-strings.spec.ts` |
| Time zones (date-only) | FULL | Unchanged. [V-test] |
| Normalizing written values | **FULL** (fixed on `feat/date-value-formats`) | `readDateValue` normalizes every written value to the start of its day (`core/forms/date-value.ts`). [V-test] `date-value.spec.ts` |
| DST | FULL, with a test gap | Zones where midnight itself doesn't exist are missing from `test:tz`. |
| **Δ** Runtime global changes | **FULL** for theme and locale (`feat/runtime-locale`) | `MomentraSettings.theme` and `MomentraSettings.locale` are writable signals; locale resolution reads the signal, so components without a `locale` input re-render. Other global options (formats, first day) stay static. [V-test] `runtime-locale.spec.ts` |

### G. Accessibility

See §6.

### H. Angular integration and UX

| Requirement | Status | Evidence |
| --- | --- | --- |
| Reactive / template-driven forms, CVA, disabled sync | FULL (**Δ** touched/invalid fixed) | [V-test] |
| Popup positioning / responsive | FULL / PARTIAL | Flip and push; full width below 420px (`date-picker.component.scss:24`). Bottom-sheet `touchUi` mode added on `feat/touch-ui`. |
| SSR | PARTIAL [V-code] | No direct `window` access, and the new label lookup runs in `afterRenderEffect` (browser only). Not tested. |
| **Δ** Theming | FULL | `--mtr-*` tokens plus the runtime theme signal. |
| **Δ** Multiple-date selection | PARTIAL | Inline only (`mtr-multiview-calendar mode="multiple"`); no popup picker. |
| **Δ** Inline / alternative calendars | FULL (functional) | `mtr-calendar`, `mtr-multiview-calendar`, `mtr-infinite-calendar`. |
| Public API consistency | PARTIAL | `openPopup` / `focusInput` / `focusStart`; `showToday` without a boolean transform on the month/year/decade pickers (`calendar/shared/calendar-picker.base.ts:37`). |

---

## 4. Focus and keyboard navigation analysis

**Works [V-test]:** Alt+↓ opens and focuses the active day; arrows, Page keys and Home/End navigate with focus following; Enter/Space select and focus returns to the input; Escape closes from the input or the popup; Tab cycles inside the trap; each grid has one tab stop. In the range popup each month is its own grid, so there are two tab stops.

**Problems:**
1. ~~**Combobox role versus ↑/↓ editing.**~~ **Fixed** on branch `fix/textbox-semantics`: the inputs are plain text fields with `aria-keyshortcuts="Alt+ArrowDown"`, and the toggle owns the popup semantics (APG Date Picker Dialog pattern). Original finding: The new segment stepping is a good feature (Kendo-style), but `role="combobox"` tells a screen-reader user that ↓ opens a popup. Either drop the combobox role in favour of a plain text field plus a labelled toggle button, or let ↓ open the popup as APG describes and keep Shift or Ctrl+↑/↓ for stepping. Also consider announcing the stepped segment, since the value changes without a live message [A].
2. ~~**The `open` model bypasses the guards**~~ **Fixed** on `fix/open-model`.
3. **Outside click drops focus to `<body>`** when it was inside the popup.
4. ~~**RTL**~~: **fixed** (§0b).
5. **Range popup:** focus doesn't cross between the two months; closing always focuses the start input; there is no `focusEnd()` and no Alt+↑ (`focusEnd()` and Alt+↑ added on `feat/open-on-and-focus`).
6. **Missing conveniences:** ~~`openOnFocus`/`openOnClick`, `focus()`/`blur()` under standard names~~ (added as `openOn` and `focus()`/`blur()` on `feat/open-on-and-focus`), Ctrl+↓. Open-on-focus is a common request (see the sources in §7).

## 5. Date handling and validation analysis

Unchanged strengths: strict parsing, no rollover, DST-safe day arithmetic, ISO local-day reads, one set of rules.

With the forms P0 fixed, the remaining items:
- ~~**Single-format parsing (P1).**~~ **Fixed** on `feat/parse-formats`: `parseFormats`, ISO fallback and lenient separators.
- **External value normalization (P2).** Run `startOfDay` in `applyExternalValue` for date-only controls.
- **UTC calendar-day input (P2).** An opt-in for back ends that send `…T00:00:00Z` for date columns.
- ~~**Ranges across disabled days (P1 for booking apps).**~~ **Fixed** on `feat/no-disabled-in-range`: `allowDisabledInRange`.
- **Notes on the forms fix:** own `mtr*` errors always come from the component, which keeps them in sync with rule inputs. Other keys come from the control and refresh on every control event. A validator key without a message template still marks the field invalid, but you render its message yourself or add an `errorMessages` template.

## 6. Accessibility assessment

**Target:** WCAG 2.2 AA. axe-core runs in jsdom with colour contrast excluded: `a11y.spec.ts` covers the original components, and `extended-calendars-a11y.spec.ts` covers `mtr-multiview-calendar`, `mtr-infinite-calendar` and `mtr-datetime-input`. **No real screen-reader testing yet.**

| Criterion / area | Status | Notes |
| --- | --- | --- |
| 1.3.1: range state, `mtr-date-range-picker` | ✅ **Fixed** | §0. |
| 1.3.1: range and multiple state, `mtr-multiview-calendar` | ✅ **Fixed** | Was: in `range` mode `selected` was forced to `false`, so the range existed only as CSS classes. Now `aria-selected` and `aria-pressed` come from the committed value in every mode, the range ends are named, and the preview is visual only. §0. |
| Selected state on the focused element, `mtr-infinite-calendar` | ✅ **Fixed** | `aria-pressed` added on the day button. |
| 2.5.3 / 4.1.2: range input names | ✅ **Fixed** | §0. |
| 3.3.1 / 4.1.2: error state with control validators | ✅ **Fixed** | §0. |
| Selected day announced (`mtr-calendar`) | Mitigated, [A] | `aria-pressed` added on the day button; confirm with NVDA and VoiceOver. |
| Combobox semantics versus ↑/↓ editing | **Fixed** | Inputs are text fields with `aria-keyshortcuts`; the toggle carries `aria-haspopup`/`aria-expanded`/`aria-controls`. [V-test] `testing/field-semantics.spec.ts`; Chromium shows the field as `textbox`. |
| Live title | PARTIAL | `aria-live` on the title button (`calendar.component.html:12`); support varies [A]. |
| 3.1.2 Language of Parts | **FULL** for bundled languages, PARTIAL otherwise | fr/de/it/pt/es-* now fully localized; other languages warn and fall back to English. |
| 2.4.7 Focus Visible / forced colours | FULL [V-code] | |
| 2.5.8 Target Size, 2.4.11 Focus Not Obscured | [A] | Not measured in a browser. |
| RTL keyboard and layout | **FULL** (fixed) | §0b. Checked in jsdom and Chromium; not with a screen reader. |

**Verdict:** after the P0 fixes, the date picker, range picker and the multiview and infinite calendars are structurally in good shape, and all of them have automated ARIA and axe coverage. The selection semantics now follow the ARIA spec but haven't been confirmed with real screen readers.

---

## 7. Competitor comparison

Cells marked † come from my existing knowledge of the libraries and were **not** re-verified against current documentation in this audit.

| Capability | Momentra | Angular Material | PrimeNG | NG-ZORRO | Kendo UI | Syncfusion |
| --- | --- | --- | --- | --- | --- | --- |
| Pluggable date library | ✅ | ✅† | ❌† | ✅ (explicit since v22) | ❌† | ❌† |
| Disabled dates / filter | ✅ | ✅ `dateFilter` | ✅† | ✅ `nzDisabledDate` | ✅† | ✅† |
| Range picker | ✅ one control | ✅ separate inputs† | ✅ `selectionMode="range"` | ✅ | ✅† | ✅† |
| Range presets | ✅ | ❌† | ❌† | ✅ `nzRanges` | ❌† | ✅† |
| **Δ** Several months | ✅ range popup (2) and `mtr-multiview-calendar` (N) | ❌† | ✅ `numberOfMonths` | ✅† | ✅ MultiViewCalendar† | ❌† |
| **Δ** Multiple-date selection | ⚠️ inline multiview only | ❌† | ✅ `selectionMode="multiple"` | ❌† | ✅† | ✅ Calendar† |
| Week numbers | ❌ | ❌† | ✅ `showWeek` | ✅ `nzShowWeekNumber` | ✅ `weekNumber` | ✅ `weekNumber` |
| Start view / month or year mode | ✅ `startView`, `selectionView` (`feat/start-view`) | ✅ `startView` | ✅† | ✅ `nzMode`† | ✅† | ✅† |
| Touch / adaptive mode | ✅ `touchUi` (`true` / `'auto'`, `feat/touch-ui`) | ✅ `touchUi` | ✅ `touchUI` | ❌† | ✅ adaptive ActionSheet | ⚠️† |
| Apply / Cancel actions | ✅ `showActions` (`feat/date-picker-actions`) | ✅ `matDatepickerActions`† | ⚠️† | ✅† | ⚠️† | ❌† |
| Several input formats | ✅ `parseFormats` + ISO + separators | ⚠️ adapter† | ❌† | ⚠️† | ✅ input/display format | ✅ `inputFormats` |
| **Δ** Segment editing / mask | ⚠️ segment stepping, no mask | ❌† | ❌† | ❌† | ✅ DateInput segments | ✅ `enableMask` |
| RTL | ✅ (`dir` attribute) | ✅† | ✅† | ✅† | ✅† | ✅ `enableRtl` |
| **Δ** Runtime theme switch | ✅ `MomentraSettings.theme` | ⚠️ CSS† | ✅† | ✅† | ⚠️† | ⚠️† |
| Date-only values safe across time zones | ✅ documented and tested | ⚠️† | ⚠️† | ⚠️† | ⚠️† | ⚠️† |
| Licence | MIT | MIT | MIT | MIT | Commercial | Commercial / community |

Sources:
- [Angular Material datepicker](https://material.angular.io/components/datepicker) · [API](https://material.angular.io/components/datepicker/api)
- [PrimeNG DatePicker](https://primeng.org/datepicker) · [v19](https://v19.primeng.org/datepicker)
- [NG-ZORRO DatePicker](https://ng.ant.design/components/date-picker/en) · [Date adapter](https://ng.ant.design/docs/date-adapter/en)
- [Kendo DatePicker API](https://www.telerik.com/kendo-angular-ui/components/dateinputs/api/datepickercomponent) · [Keyboard](https://www.telerik.com/kendo-angular-ui/components/dateinputs/datepicker/keyboard-navigation) · [Week numbers](https://www.telerik.com/kendo-angular-ui/components/dateinputs/datepicker/week-num-column)
- [Syncfusion strict mode](https://ej2.syncfusion.com/angular/documentation/datepicker/strict-mode) · [Masking](https://ej2.syncfusion.com/angular/documentation/datepicker/date-masking/) · [API](https://ej2.syncfusion.com/documentation/api/datepicker/index-default) · [Open on input click](https://ej2.syncfusion.com/angular/documentation/datepicker/how-to/open-datepicker-popup-on-input-click)
- Open-on-focus requests: [ng-bootstrap #2318](https://github.com/ng-bootstrap/ng-bootstrap/issues/2318), [Stack Overflow mirror](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/45874705/angular-material-2-date-picker-auto-open-on-focus)
- Reference pattern: [WAI-ARIA APG Date Picker Dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)

---

## 8. Missing features and technical debt

**Missing features:** an input mask; week numbers; a multiple-date *popup* picker; separate start/end form controls; header and footer templates; `panelClass`; a configurable two-digit-year pivot; a runtime global locale; translated labels beyond en and es; Ctrl+↓.

**Technical debt [V-code]:**
- Three separate grid implementations (calendar, multiview, infinite).
- Approximate keyboard handover between the range months.
- No ARIA or axe tests for the multiview and infinite calendars, or the datetime input.
- `showToday` lacks a boolean transform on the month/year/decade pickers.

---

## 9. Prioritized implementation roadmap

| Pri | Item | Status / impact | Effort |
| --- | --- | --- | --- |
| P0 | Error state follows `NgControl` | ✅ fixed (merged, PR #7) | – |
| P0 | Range state exposed to AT in the range picker | ✅ fixed (merged, PR #7) | – |
| P0 | Range input names keep the author's label | ✅ fixed (merged, PR #7) | – |
| P0 | Multiview and infinite calendar selection exposed to AT, plus axe tests for both | ✅ fixed (merged, PR #7) | – |
| **P0** | Screen-reader pass (NVDA + Chrome/Firefox, VoiceOver + Safari macOS/iOS) | ⏳ open; needs a person | M |
| P1 | RTL: mirrored keys, popup direction, logical CSS, mirrored chevrons | ✅ fixed on `fix/rtl-support` | – |
| P1 | Resolve the combobox versus segment-stepping conflict | ✅ fixed on `fix/textbox-semantics` | – |
| P1 | `parseFormats` + ISO paste fallback + lenient separators | ✅ fixed on `feat/parse-formats` | – |
| P1 | `open` model routed through the guarded methods | ✅ fixed on `fix/open-model` | – |
| P1 | Translated, Intl-ordered strings for derived locales | ✅ fixed on `feat/locale-packs` (fr/de/it/pt pending native review) | – |
| P1 | `allowDisabledInRange` | ✅ fixed on `feat/no-disabled-in-range` | – |
| P2 | Focus handover between the two range months | ✅ fixed on `fix/range-month-focus` | – |
| P2 | Unify the three grid implementations (shared cell component or directive) | ✅ `refactor/shared-day-grid`: `button[mtrCalendarCell]` and `td[mtrGridcell]`; a consistency test compares the three grids | – |
| P2 | ~~`openOn`, `focus()`/`blur()`/`focusEnd()`, Alt+↑~~ (✅ `feat/open-on-and-focus`), ~~`startView`, month/year popups~~ (✅ `feat/start-view`), ~~actions slot~~ (✅ `showActions`, `feat/date-picker-actions`), ~~touch/adaptive mode~~ (✅ `touchUi`, `feat/touch-ui`) | Developer experience and parity | S–M each |
| P2 | Normalize external values; ISO-string value mode; UTC-day input option | ✅ fixed on `feat/date-value-formats` (`valueFormat: 'date' \| 'iso' \| 'utc-date'`; `test:tz` now also covers America/Santiago) | – |
| P2 | Runtime global locale (`MomentraSettings.locale` signal, like `theme`) | ✅ fixed on `feat/runtime-locale` | – |
| P2 | `allowDisabledInRange` for the multiview calendar's range mode | ✅ fixed on `feat/multiview-disabled-in-range` | – |
| P2 | Range picker on top of `MomentraPopupControl` | ✅ fixed on `refactor/popup-controller` (shared `PopupController`, composition rather than inheritance because the range picker has two fields) | – |
| P3 | Week numbers, mask, header/footer templates, `panelClass`, year pivot, `min > max` warning, `showToday` transform, Ctrl+↓ | Polish | S–L |

## 10. Recommended public API improvements

```ts
// mtr-date-picker (and the other text controls)
readonly parseFormats = input<readonly string[] | null>(null);
readonly openOn = input<'toggle' | 'focus' | 'click'>('toggle');
readonly startView = input<CalendarView>('day');
readonly panelClass = input<string | string[] | null>(null);
focus(options?: FocusOptions): void; blur(): void;
open(): void; close(): void;           // keep openPopup/closePopup as deprecated aliases

// mtr-date-range-picker
readonly allowDisabledInRange = input(true, { transform: booleanAttribute });
focusEnd(): void;

// mtr-multiview-calendar / mtr-infinite-calendar
// share mtr-calendar's cell semantics (aria-selected + aria-pressed + start/end names); consider exposing selectedRange

// Global
MomentraSettings.locale  // writable signal, mirroring MomentraSettings.theme
provideMomentra({ parseFormats, twoDigitYearPivot });
```

## 11. Missing tests and testing recommendations

Added in this round: `forms-state.spec.ts` (5), `range-labels.spec.ts` (3), range ARIA state (5, including across both months), the calendar `aria-pressed` test (1), and `extended-calendars-a11y.spec.ts` (9: multiview range/multiple/single semantics, hover preview, styling guard, and axe for multiview, infinite and datetime-input).

Still missing:

| Gap | Suggested test |
| --- | --- |
| Multiview / infinite keyboard | Arrow navigation across months, Home/End, PageUp/PageDown (only behaviour and ARIA state are tested today). |
| `[open]` model | Writing `open=true` while disabled doesn't open; `opened`/`closed` emit when it is driven externally. |
| Range months keyboard | ArrowRight from the last day of the left month moves focus into the right month (after the fix). |
| Paste / several formats | Paste events with ISO text and alternative separators. |
| Real keyboard events | Enter and Space as real key events in Playwright. |
| DST midnight gap | Add `America/Santiago` to `test:tz`. |
| Segment stepping announcement | Stepped value announced (manual screen-reader check). |
| SSR | Server render plus hydration smoke test, including the range label lookup. |
| Browser and AT | Playwright in Chromium, Firefox and WebKit, axe with colour contrast, a manual NVDA/VoiceOver checklist. |

---

## Top 10 recommended improvements

1. Real screen-reader pass on the date picker, range picker and multiview calendar (P0, needs a person).
2. ~~Unify the grid implementations so accessibility fixes land once (P2).~~ Done.
3. ~~Developer-experience features~~ (all done on the P2 branches).
4. Week numbers in the calendars (P3; PrimeNG, NG-ZORRO, Kendo and Syncfusion all have them).
5. Input mask or full segmented editing for date fields (P3; Kendo DateInput, Syncfusion `enableMask`).
6. A `min > max` dev-mode warning and `showToday`/`disabledDates` parity on the month, year and decade pickers (P3).
7. Native-speaker review of the fr/de/it/pt packs, and more languages (P2).
8. A configurable two-digit-year cutoff and the remaining P3 polish (header/footer templates, `panelClass`, Ctrl+↓).
9. A popup form for the month, year and decade pickers (card expiry, birth year) (P2).
10. Document `mtr-multiview-calendar` and `mtr-infinite-calendar` in `docs/components.md` (P3).

## Top 5 UX problems

1. An outside click drops focus to `<body>`; there is no open-on-focus option and no mobile-optimized mode.
2. Picking a range with the keyboard: `Enter` on a day always starts or completes from the start date; there is no way to adjust only the end (P2).
3. Languages without a bundled pack (e.g. Japanese, Dutch) show English UI strings until the app supplies them with `provideMomentra({ uiStrings })`.
4. Typed partial input can briefly commit an earlier date (e.g. `2026-11-2` while typing `2026-11-28`), which form listeners see as value changes.
5. The month, year and decade pickers have no popup form: picking a card expiry month or a birth year needs a custom input + calendar.

## Top 5 technical risks

1. **Three independent grid implementations**: accessibility and keyboard fixes diverge, as they already have.
2. **Unverified assistive-technology behaviour**: jsdom axe passes don't show that announcements work.
3. **The forms bridge depends on `NgControl.events`** (Angular 18 and later; the peer dependency is ^22, so fine today). It's resolved lazily in `ngDoCheck`, so any future change to how controls are attached should keep `forms-state.spec.ts` green.
4. **Date/time edge cases**: non-normalized external values, UTC-midnight strings, DST midnight gaps, SSR versus client `today()`. None are tested.
5. **Global formats frozen at bootstrap** (theme and locale are now signals): making formats or the first day runtime-switchable later is an API change, best done before 1.0.
