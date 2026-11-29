# Momentra DatePicker: Functional Audit

**Scope:** `@momentra/angular` 0.1.0-alpha.1 (`projects/momentra`): `mtr-date-picker` and everything it is built on (calendar engine, adapters, forms base classes, validation, localization), plus `mtr-date-range-picker`, `mtr-multiview-calendar` and `mtr-infinite-calendar` where they share selection and accessibility concerns.
**Date:** 2026-11-29 · **Code audited:** `main` at `4a641ac` (after PRs #7–#24).
**Type:** audit. This refresh changes no source code.

> **History.** The first audit (2026-11-28) checked `e86ae5a`. Its P0, P1 and P2 findings were then fixed in PRs #7–#24 (§0). This version re-checks every finding against `main` at `4a641ac`. Fixed items are summarized in §0 and no longer listed as open; open items carry current `file:line` evidence.

## How each claim was checked

| Tag | Meaning |
| --- | --- |
| **[V-test]** | Verified: a spec covers the behaviour, and the suite passes. |
| **[V-code]** | Verified by reading the source and tracing the code path. Not executed by me. |
| **[A]** | Assumption or inference that still needs confirmation, for example how a screen reader behaves. |

**Test runs on `4a641ac`:**
- `npm test` (Vitest 5.1.1, jsdom): 38 spec files, **557 tests, all passing**.
- `npm run test:tz`: all **9 time zones** pass (UTC, New York, São Paulo, Madrid, Kolkata, Auckland, Kiritimati, Pago Pago, Santiago).
- `npm run examples:check`, `ng build momentra`, `ng build docs` and `npm run verify:package` are clean. GitHub CI on `main` is green for `4a641ac` (run 46243906992), and the Docs workflow deployed.
- Checked by hand in Chromium (docs app): RTL, `openOn`, month/year pickers, `showActions`, `touchUi` at phone and desktop sizes, the shared grid cells.
- Not run: real screen readers, Firefox, Safari, SSR.

Paths are relative to `projects/momentra/src/lib/` unless they start with `docs/` or `projects/`.

---

## 0. Changes since the first audit

| PR | Priority | Change |
| --- | --- | --- |
| #7 | P0 | Error display follows the bound `NgControl` (touched, reset, external validators); range state exposed to assistive technology in the range picker, multiview and infinite calendars; range inputs keep the author's label; axe tests for the multiview and infinite calendars and `mtr-datetime-input`. |
| #8 | P1 | Right-to-left: mirrored ←/→ in every grid and time list, popups copy their field's direction and anchor to its start edge, logical CSS, flipped chevrons. |
| #9 | P1 | Picker inputs are plain text fields with `aria-keyshortcuts="Alt+ArrowDown"` (APG Date Picker Dialog); the toggle carries the popup semantics. |
| #10 | P1 | `parseFormats`, ISO input shaped like the field, `/` `-` `.` as interchangeable separators. |
| #11 | P1 | `[(open)]` goes through the popup guards. |
| #12 | P1 | French, German, Italian and Portuguese UI strings (drafts), Spanish for every `es-*`, `provideMomentra({ uiStrings })` for more languages, `Intl` word order for long dates and titles. |
| #13 | P1 | `allowDisabledInRange` on the range picker (`mtrRangeIncludesDisabled`). |
| #14 | P2 | Shared `PopupController` for the pickers and the range picker. |
| #15 | P2 | Keyboard focus moves between the two range months; fixed the right month losing a day at month ends. |
| #16 | P2 | `valueFormat` (`'date'`, `'iso'`, `'utc-date'`); written values normalized to their day; America/Santiago in `test:tz`. |
| #17 | P2 | Runtime global locale (`MomentraSettings.locale` signal). |
| #18 | P2 | `allowDisabledInRange` on the multiview calendar's range mode. |
| #19 | P2 | `openOn` (`'toggle'`, `'click'`, `'focus'`), `focus()`/`blur()`/`focusEnd()`, `Alt+↑` closes. |
| #20 | P2 | Month and year pickers with a text field (`selectionView`), `startView`. |
| #21 | P2 | *Cancel*/*Set* buttons on the date picker (`showActions`). |
| #22 | P2 | `touchUi` bottom-sheet mode (`true`, `'auto'`). |
| #23 | P2 | Shared cell markup for the three day grids (`button[mtrCalendarCell]`, `td[mtrGridcell]`), with a consistency test. Disabled days of the multiview and infinite calendars gained `aria-disabled` on the grid cell. |
| #24 | – | Unit-test timeout raised to 15 s; the axe tests had been timing out under parallel load. |

---

## 1. Executive summary

Momentra's date picker has a solid core: an adapter abstraction with a contract suite, a pure calendar engine, strict parsing, date-only values that stay correct in every time zone, one set of validation rules for components and form validators, signal-based APIs, and axe checks on every component.

After PRs #7–#24, every P0, P1 and P2 code item from the first audit is fixed. The picker now offers:
- several input formats;
- right-to-left support;
- runtime locale and theme;
- month and year pickers with a text field;
- *Cancel*/*Set* buttons, open-on-focus and a touch bottom sheet.

The two-month range popup hands keyboard focus between its months. The three day grids share one cell implementation, so ARIA fixes land once.

What is left:
1. **No real screen-reader testing** (P0). Every selection state follows the ARIA spec and passes axe in jsdom, but nobody has listened to it with NVDA or VoiceOver.
2. **The new language packs are drafts.** French, German, Italian and Portuguese need a native-speaker review.
3. **Polish and parity (P3):** week numbers, an input mask, `Ctrl+↓`, a configurable two-digit-year pivot, a `min > max` warning, `panelClass`, and header/footer templates.
4. **Small UX gaps:** an outside click drops focus to `<body>`; typing a date briefly commits partial values; a complete range can't be adjusted at the end only.
5. **Documentation:** `mtr-multiview-calendar` and `mtr-infinite-calendar` aren't described in `docs/components.md`.

**Verdict:** a credible single-date, month, year, range and multi-month picker for LTR and RTL Reactive and Template-driven forms. It matches Material on the main developer-experience features (`startView`, actions, `touchUi`), and PrimeNG and NG-ZORRO on multi-month ranges. It trails Kendo and Syncfusion on masked or segmented input and week numbers. Its accessibility is unconfirmed until a screen-reader pass.

---

## 2. Current architecture

```
DatePickerComponent ─extends→ MomentraPopupControl ─extends→ MomentraTextControl ─extends→ MomentraFormControl
   (date-picker.component.ts)     (popup-control.ts)           (text-control.ts)                (momentra-form-control.ts)
        │                              │ owns a PopupController       │ text⇄value, parse with fallbacks, │ CVA + Validator, locale, labels,
        │                              │ (popup-controller.ts)        │ segment stepping, spinners,       │ touched/invalid ⇄ NgControl
        │                              │                              │ focus()/blur()                    │
        ├─ MtrFieldShell: border box, clear, toggle and spinner buttons
        ├─ CdkConnectedOverlay + CdkTrapFocus: popup role="dialog" aria-modal (anchored, or bottom sheet with touchUi)
        └─ CalendarComponent ── calendar-engine.ts (pure) ── DateAdapter<TDate> (native / date-fns / Luxon)
DateRangePickerComponent: extends MomentraFormControl; owns its own PopupController (two fields); two mtr-calendar panels
MultiviewCalendarComponent / InfiniteCalendarComponent / CalendarComponent: own layout, shared cell directives
   (calendar/shared/calendar-cell.directive.ts: button[mtrCalendarCell], td[mtrGridcell])
MomentraSettings: frozen config + theme and locale signals
```

`PopupController` holds the popup logic shared by every picker. It covers:
- the open and closed state, with `[(open)]` going through the guards;
- direction and anchor positions;
- outside click, `Escape` and `Alt+↓`/`Alt+↑`;
- `openOn`, `touchUi` and focus return.

The range picker uses it by composition because it has two fields [V-code].

Strengths [V-code]: adapters need only primitives, so behaviour is identical with every adapter; `create()` never rolls over; ISO `yyyy-MM-dd` reads as a local day; components are standalone, `OnPush`, signal-based and generic over `TDate`.

Architectural debt [V-code]:
- **Static global options.** Formats, first day of the week and the other `provideMomentra` options are read once (`core/services/momentra-settings.ts`); only `theme` and `locale` are signals.
- **Period selection on the date picker only.** `selectionView`/`startView` exist on `mtr-date-picker` only, not on the date-time or range pickers. The inline month, year and decade pickers (`calendar/shared/calendar-picker.base.ts`) are a separate implementation of period selection.

---

## 3. Feature coverage matrix

Status: **FULL**, **PARTIAL**, **MISSING**, **BUG**, **N/A**.

### A. Focus management

| Requirement | Status | Evidence |
| --- | --- | --- |
| Programmatic `focus()` / `blur()` | FULL | `MomentraTextControl.focus()`/`blur()` (`inputs/shared/text-control.ts`); range picker `focus()`, `focusEnd()`, `blur()`. [V-test] `inputs/shared/open-on.spec.ts` |
| Open on focus or click | FULL | `openOn` (`'toggle'`, `'click'`, `'focus'`), input and global; focus stays in the field; returning focus does not reopen. [V-test] `open-on.spec.ts`; Chromium |
| Programmatic `open()`/`close()` | FULL | `openPopup()`/`closePopup()` and `[(open)]`, all through the guards. [V-test] `inputs/shared/open-model.spec.ts` |
| Focus returns to the input after selection | FULL | `close(true)` → `focusFieldQuietly()` (`inputs/shared/popup-controller.ts`). [V-test] |
| Focus moves into the popup on open | FULL | Toggle and `Alt+↓` move focus to the active cell; popups opened by `openOn` keep it in the field. [V-test] |
| Focus after an outside click | PARTIAL | `onOutsideClick` closes without restoring focus (`popup-controller.ts:193`), so focus falls to `<body>` when it was inside the popup. [V-code] |
| Tab inside the popup / Escape | FULL | `cdkTrapFocus` (`date-picker.component.html:69`); `Escape` and `Alt+↑` close from the field or the popup. [V-test] |
| Focus leaving the field closes a field-opened popup | FULL | `focusout` on the field shell (`popup-controller.ts`, `onFieldFocusout`). [V-test]; Chromium |
| Focus across the two range months | FULL | `focusElsewhere` on `mtr-calendar`. [V-test] `range-month-focus.spec.ts` |
| Range picker: focus returns to the edge being edited | PARTIAL | Closing always focuses the start input (`restoreFocus: () => this.focusStart()`, `date-range-picker.component.ts:169`). [V-code] |

### B. Keyboard navigation

| Requirement | Status | Evidence |
| --- | --- | --- |
| Arrows / Home / End / PageUp / PageDown (+Shift), LTR and RTL | FULL | `moveFocus` (`core/utils/calendar-engine.ts:287`); ←/→ through `logicalArrowKey`. [V-test] `testing/rtl.spec.ts` |
| Enter/Space select, Escape, Alt+↓, Alt+↑ | FULL | `handleFieldKeydown` (`popup-controller.ts:212`), `onOverlayKeydown`. [V-test] |
| Ctrl+↑ coarser view / Ctrl+↓ finer view | PARTIAL | Only `Ctrl+↑` (`calendar/calendar/calendar.component.ts:251`). [V-code] |
| Focus stays inside min/max | FULL | `clampToRules` (`calendar-engine.ts:369`). [V-test] |
| ↑/↓ in the text input | FULL | Step the segment under the caret (`text-control.ts:318`), else day/month/year (`:231`); by month or year in month/year pickers. The field is a text box, so this matches its role. [V-test] |

### C. Date input

| Requirement | Status | Evidence |
| --- | --- | --- |
| Manual entry, strict parsing, invalid text kept | FULL | `onInput` (`text-control.ts:174`), `formatting/format-pattern.ts`. [V-test] |
| Configurable and locale formats | FULL | `format`, global, or `Intl`-derived (`derivePattern`, `localization/locale.ts:492`). [V-test] |
| Several input formats, ISO paste, lenient separators | FULL | `parseWithFallbacks` (`core/utils/parse-text.ts`); month fields also take `yyyy-MM`. [V-test] `parse-text.spec.ts`, `parse-formats.spec.ts` |
| Month and year fields | FULL | `selectionView` drops the day (and month) from the pattern with `periodPattern` (`core/utils/period-pattern.ts`). [V-test] `period-pattern.spec.ts`, `period-selection.spec.ts` |
| Input mask | MISSING | Segment stepping is a partial alternative. |
| Two-digit-year pivot | PARTIAL | Fixed at 70 (`formatting/format-pattern.ts:295`). [V-code] |
| Partial typing | PARTIAL | A one-digit day parses (`minDigits = 1` for non-adjacent fields, `format-pattern.ts:281`), so typing `2026-11-28` commits 2 November before the last digit. Forms see intermediate values. [V-code] |

### D. Validation

| Requirement | Status | Evidence |
| --- | --- | --- |
| min/max, disabled dates, custom filter, dynamic rules | FULL | `core/validators/validation.ts`. [V-test] |
| Period validation for month and year pickers | FULL | `validatePeriod`: a month that contains `min` is allowed. [V-test] |
| Errors reported to and shown from the form control | FULL | `NG_VALIDATORS`; display follows `touched`, `reset()`, external validators. [V-test] `forms-state.spec.ts` |
| `min > max` misconfiguration | MISSING | Never detected; no dev-mode warning. [V-code] |

### E. Date range picker

| Requirement | Status | Evidence |
| --- | --- | --- |
| Start/end selection, presets, inputs kept in sync | FULL | [V-test] |
| Two months side by side, keyboard handover | FULL | [V-test] |
| Live summary with day count | FULL | `summary` (`date-range-picker.component.ts:278`) in an `aria-live` footer. [V-code] |
| Range state and input names for assistive technology | FULL | [V-test] `date-range-picker.component.spec.ts`, `range-labels.spec.ts` |
| No disabled days inside a range | FULL (opt-in) | `allowDisabledInRange` on the range picker and multiview calendar. [V-test] |
| Adjusting only the end of a complete range | MISSING | With a complete range, the next pick starts a new range (`pickRangeDate`, `core/utils/range-utils.ts:18`). [V-code] |
| Separate start/end form controls | MISSING | One `{start, end}` control. |

### F. Localization and date handling

| Requirement | Status | Evidence |
| --- | --- | --- |
| Locale, first day of week | FULL | [V-test] |
| UI strings | FULL for en/es/fr/de/it/pt, PARTIAL for others | fr/de/it/pt are drafts pending native review. Other languages fall back to English with a dev-mode warning, and apps add them with `uiStrings`. [V-test] `locale-packs.spec.ts`, `ui-strings.spec.ts` |
| Time zones and DST (date-only) | FULL | Including Santiago's midnight gap. [V-test] `test:tz` |
| Value formats and normalization | FULL | `valueFormat`, `readDateValue`/`writeDateValue` (`core/forms/date-value.ts`). [V-test] |
| Runtime global changes | PARTIAL | `theme` and `locale` are signals; formats and first day are static. [V-test] `runtime-locale.spec.ts` |

### G. Accessibility

See §6.

### H. Angular integration and UX

| Requirement | Status | Evidence |
| --- | --- | --- |
| Reactive / template-driven forms, CVA, disabled sync | FULL | [V-test] |
| Popup positioning, responsive, touch | FULL | Flip and push; full width below 420px (`date-picker.component.scss:25`); `touchUi` bottom sheet. Chromium at 375×812 and desktop. |
| *Cancel* / *Set* | FULL (date picker) | `showActions`. [V-test] `date-picker-actions.spec.ts` |
| SSR | PARTIAL | No direct `window` access; `touchUi: 'auto'` guards `matchMedia`. Not tested. [V-code] |
| Theming | FULL | `--mtr-*` tokens (including `--mtr-touch-cell-size`), runtime theme signal. |
| Multiple-date selection | PARTIAL | Inline only (`mtr-multiview-calendar mode="multiple"`); no popup picker. |
| Inline / alternative calendars | FULL (functional), PARTIAL (docs) | `mtr-calendar`, `mtr-multiview-calendar`, `mtr-infinite-calendar`; the last two are missing from `docs/components.md`. |
| Public API consistency | PARTIAL | `openPopup()`/`closePopup()` rather than `open()`/`close()`; `showToday` without a boolean transform on the month/year/decade pickers (`calendar/shared/calendar-picker.base.ts:37`), so the static attribute form (`showToday="false"`, or bare `showToday`) is rejected by strict templates, unlike on the other components. [V-code] |

---

## 4. Focus and keyboard navigation analysis

**Works [V-test]:**
- **Opening:** `Alt+↓` opens the popup and focuses the active day; with `openOn` the popup opens on click or focus and keeps focus in the field.
- **Inside the grid:** arrows, the Page keys and Home/End navigate with focus following, mirrored in RTL. Each grid has one tab stop.
- **Selecting:** `Enter`/`Space` select and return focus to the input.
- **Closing:** `Escape` and `Alt+↑` close from the input or the popup, and Tab cycles inside the trap.
- **Range popup:** arrows cross between its two months.

**Open problems [V-code]:**
1. **Outside click drops focus to `<body>`** when focus was inside the popup (`popup-controller.ts:193`). APG leaves this to the author; returning focus to the field when it was inside the popup would be friendlier.
2. **Range picker closes to the start input** even when the end was being edited (`date-range-picker.component.ts:169`).
3. **No `Ctrl+↓`** to drill down to a finer view; `Enter` on a month or year cell does it.
4. **Typed partial values are committed** while typing (§3 C); keyboard users editing a form with value listeners see extra changes.

## 5. Date handling and validation analysis

Strengths: strict parsing with fallbacks, no rollover, DST-safe day arithmetic, ISO local-day reads, value formats for `iso` and `utc-date` back ends, one set of rules, and period validation for month and year pickers.

Remaining [V-code]:
- **Two-digit years** always pivot at 70 (`format-pattern.ts:295`); a `twoDigitYearPivot` option would help historical and long-term dates.
- **`min > max`** is not detected; every date is then invalid without a hint.
- **Formats and first day of the week are static globals**; switching them at runtime would be an API change, best decided before 1.0.
- **Own `mtr*` errors** always come from the component; other keys come from the control and refresh on every control event. A validator key without a message template marks the field invalid, but its message must come from `errorMessages`.

## 6. Accessibility assessment

**Target:** WCAG 2.2 AA. axe-core runs in jsdom with colour contrast excluded. It covers the original components (`testing/a11y.spec.ts`), the multiview and infinite calendars and `mtr-datetime-input` (`calendar/extended-calendars-a11y.spec.ts`), the month and year popups (`period-selection.spec.ts`), the *Cancel*/*Set* footer (`date-picker-actions.spec.ts`) and the bottom sheet (`touch-ui.spec.ts`). `calendar/shared/calendar-cell.spec.ts` checks that the three grids expose identical cell semantics. **No real screen-reader testing yet.**

| Criterion / area | Status | Notes |
| --- | --- | --- |
| 1.3.1 / 4.1.2: selection and range state in every grid | FULL [V-test], unconfirmed with AT [A] | `aria-selected` on the grid cell, `aria-pressed` on the focused button, "Start date"/"End date" names; one shared implementation. |
| 4.1.2: field semantics | FULL [V-test] | Text field with `aria-keyshortcuts`; the toggle carries `aria-haspopup`/`aria-expanded`/`aria-controls`. |
| 2.5.3 / 4.1.2: range input names | FULL [V-test] | Author label plus edge name through `aria-labelledby`. |
| 3.3.1: error state with control validators | FULL [V-test] | |
| Live title | PARTIAL [A] | `aria-live="polite"` on the title button (`calendar.component.html:12`); support varies by screen reader. |
| 3.1.2 Language of parts | FULL for bundled languages, PARTIAL otherwise | Other languages warn in dev mode and fall back to English. |
| 2.4.7 Focus visible / forced colours | FULL [V-code] | |
| 2.5.8 Target size | PARTIAL [A] | 44px cells in `touchUi` mode; default cells are 38×34px, not measured in a browser. |
| 2.4.11 Focus not obscured | [A] | Not measured. |
| RTL keyboard and layout | FULL [V-test] | Checked in jsdom and Chromium; not with a screen reader. |

**Verdict:** every component has automated ARIA and axe coverage. Selection semantics follow the ARIA spec and are now defined once for all three grids. What's missing is evidence from real assistive technology.

---

## 7. Competitor comparison

Cells marked † come from my existing knowledge of the libraries and were **not** re-verified against current documentation.

| Capability | Momentra | Angular Material | PrimeNG | NG-ZORRO | Kendo UI | Syncfusion |
| --- | --- | --- | --- | --- | --- | --- |
| Pluggable date library | ✅ | ✅† | ❌† | ✅ (explicit since v22) | ❌† | ❌† |
| Disabled dates / filter | ✅ | ✅ `dateFilter` | ✅† | ✅ `nzDisabledDate` | ✅† | ✅† |
| Range picker | ✅ one control | ✅ separate inputs† | ✅ `selectionMode="range"` | ✅ | ✅† | ✅† |
| Range presets | ✅ | ❌† | ❌† | ✅ `nzRanges` | ❌† | ✅† |
| Several months | ✅ range popup (2) and `mtr-multiview-calendar` (N) | ❌† | ✅ `numberOfMonths` | ✅† | ✅ MultiViewCalendar† | ❌† |
| Multiple-date selection | ⚠️ inline multiview only | ❌† | ✅ `selectionMode="multiple"` | ❌† | ✅† | ✅ Calendar† |
| Week numbers | ❌ | ❌† | ✅ `showWeek` | ✅ `nzShowWeekNumber` | ✅ `weekNumber` | ✅ `weekNumber` |
| Start view / month or year mode | ✅ `startView`, `selectionView` | ✅ `startView` | ✅† | ✅ `nzMode`† | ✅† | ✅† |
| Touch / adaptive mode | ✅ `touchUi` (`true`, `'auto'`) | ✅ `touchUi` | ✅ `touchUI` | ❌† | ✅ adaptive ActionSheet | ⚠️† |
| Apply / Cancel actions | ✅ `showActions` | ✅ `matDatepickerActions`† | ⚠️† | ✅† | ⚠️† | ❌† |
| Open on focus / click | ✅ `openOn` | ❌† | ✅† | ✅† | ⚠️† | ✅ (how-to) |
| Several input formats | ✅ `parseFormats` + ISO + separators | ⚠️ adapter† | ❌† | ⚠️† | ✅ input/display format | ✅ `inputFormats` |
| Segment editing / mask | ⚠️ segment stepping, no mask | ❌† | ❌† | ❌† | ✅ DateInput segments | ✅ `enableMask` |
| RTL | ✅ (`dir` attribute) | ✅† | ✅† | ✅† | ✅† | ✅ `enableRtl` |
| Runtime theme / locale switch | ✅ `MomentraSettings.theme`, `.locale` | ⚠️ CSS† | ✅† | ✅† | ⚠️† | ⚠️† |
| Date-only values safe across time zones | ✅ documented and tested (9 zones) | ⚠️† | ⚠️† | ⚠️† | ⚠️† | ⚠️† |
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

**Missing features:**
- Input and calendars: an input mask, week numbers, `Ctrl+↓`.
- Pickers: a multiple-date *popup* picker; separate start/end form controls; adjusting only the end of a complete range.
- Extension points: header and footer templates, `panelClass`.
- Options: a configurable two-digit-year pivot; `selectionView`/`startView` on the date-time and range pickers.

**Technical debt [V-code]:**
- Formats and first day of the week can't change at runtime (§5).
- Two implementations of period selection: the date picker's `selectionView` and the inline month/year/decade pickers.
- `showToday` without a boolean transform on the month/year/decade pickers.
- `mtr-multiview-calendar` and `mtr-infinite-calendar` are missing from `docs/components.md`.

---

## 9. Prioritized implementation roadmap

All P0–P2 code items from the first audit are done (§0). Open items:

| Pri | Item | Why | Effort |
| --- | --- | --- | --- |
| **P0** | Screen-reader pass: NVDA + Chrome/Firefox, VoiceOver + Safari (macOS and iOS), TalkBack for `touchUi` | Only way to confirm the ARIA semantics; needs a person | M |
| P1 | Native-speaker review of the fr/de/it/pt packs | Drafts ship as UI text; needs people | S each |
| P2 | Document `mtr-multiview-calendar` and `mtr-infinite-calendar` in `docs/components.md` | Public components without reference docs | S |
| P2 | Don't commit partial typed values (commit on a complete match of the pattern's field widths, or debounce until blur/Enter) | Forms see intermediate dates | S–M |
| P2 | Return focus to the field after an outside click that started inside the popup; return the range popup to the edge being edited | Keyboard and screen-reader users lose their place | S |
| P3 | Week numbers | Parity with PrimeNG, NG-ZORRO, Kendo, Syncfusion | M |
| P3 | Input mask or full segmented editing | Parity with Kendo and Syncfusion | L |
| P3 | `min > max` dev-mode warning; `showToday` boolean transform on month/year/decade pickers; `Ctrl+↓` | Polish | S |
| P3 | `twoDigitYearPivot`, `panelClass`, header/footer templates | Extension points | S–M |
| P3 | `selectionView`/`startView` on the date-time and range pickers; adjust the end of a complete range | Consistency | M |

## 10. Recommended public API improvements

```ts
// mtr-date-picker and the other pickers
readonly panelClass = input<string | string[] | null>(null);
readonly showWeekNumbers = input(false, { transform: booleanAttribute });
open(): void; close(): void;            // keep openPopup/closePopup as deprecated aliases

// mtr-month-picker / mtr-year-picker / mtr-decade-picker
readonly showToday = input<boolean | undefined, unknown>(undefined, { transform: booleanAttribute });

// mtr-date-range-picker
readonly selectionView = input<'day' | 'month'>('day');   // month ranges

// Global
provideMomentra({ twoDigitYearPivot: 70 });
```

## 11. Missing tests and testing recommendations

Covered since the first audit:
- forms state;
- range ARIA state and labels;
- multiview and infinite ARIA plus axe;
- RTL;
- field semantics;
- `[(open)]`;
- parsing fallbacks;
- locale packs and `uiStrings`;
- range month focus;
- value formats and the DST gap (Santiago);
- runtime locale;
- `openOn`;
- period selection;
- actions;
- `touchUi`;
- cross-grid cell consistency.

| Gap | Suggested test |
| --- | --- |
| Multiview / infinite keyboard | Home/End and PageUp/PageDown across months (only RTL ←/→ is tested today). |
| Partial typing | Typing `2026-11-28` key by key emits one value (after the fix). |
| Outside click focus | Focus returns to the field after an outside click that started inside the popup (after the fix). |
| Real browsers | Playwright in Chromium, Firefox and WebKit: real key events, `touchUi` on an emulated phone, axe with colour contrast. |
| SSR | Server render plus hydration smoke test, including `touchUi: 'auto'` and the range label lookup. |
| Assistive technology | Manual NVDA/VoiceOver/TalkBack checklist: selection, range ends, live title, stepped segments, bottom sheet. |

---

## Top 10 recommended improvements

1. Real screen-reader pass on the date picker, range picker, multiview calendar and the bottom sheet (P0, needs a person).
2. Native-speaker review of the French, German, Italian and Portuguese strings (P1, needs people).
3. Document `mtr-multiview-calendar` and `mtr-infinite-calendar` in `docs/components.md` (P2).
4. Stop committing partial typed dates (P2).
5. Return focus to the field after an outside click, and to the edited edge in the range picker (P2).
6. Playwright tests in Chromium, Firefox and WebKit, with axe colour-contrast checks (P2).
7. Week numbers (P3).
8. Input mask or segmented editing (P3).
9. `min > max` warning, `showToday` transform on the period pickers, `Ctrl+↓` (P3).
10. `twoDigitYearPivot`, `panelClass` and header/footer templates (P3).

## Top 5 UX problems

1. Typing a date commits intermediate values (`2026-11-2` before `2026-11-28`), which form listeners and validation messages react to.
2. An outside click drops focus to `<body>` when focus was in the popup.
3. In the range picker, a complete range can't be adjusted at the end only: the next pick starts a new range, and closing focuses the start input.
4. Languages without a bundled pack (e.g. Japanese, Dutch) show English UI strings until the app supplies them.
5. Default calendar cells (38×34px) are below the 44px touch guideline unless `touchUi` is on.

## Top 5 technical risks

1. **Unverified assistive-technology behaviour:** jsdom axe passes don't show that announcements work.
2. **Draft translations** ship in four languages until reviewed.
3. **The forms bridge depends on `NgControl.events`** (Angular 18+; the peer dependency is ^22). It's resolved lazily in `ngDoCheck`, so future changes to how controls attach should keep `forms-state.spec.ts` green.
4. **No real-browser or SSR tests:** layout features (`touchUi`, RTL anchoring, overlay positions) are checked by hand in Chromium only.
5. **Static global formats:** making formats or the first day runtime-switchable later is an API change, best done before 1.0.
