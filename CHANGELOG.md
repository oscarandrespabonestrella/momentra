# Changelog

All notable changes to `@momentra/angular` are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/), and the project follows [Semantic Versioning](https://semver.org/) (breaking changes may occur in minor releases while the version is `0.x`). From `1.0.0-beta.0` the public API is frozen: until `1.0.0`, a breaking change is made only to fix a bug, and each one is called out here.

## [Unreleased]

## [1.0.0-beta.2] — 2026-12-22

Third beta, published to the `next` dist-tag. It fixes the defects found in a full audit before 1.0: Signal Forms, duplicate `valueChanges`, calendars that jumped when a day was picked, date parsing in several languages and time zones, and colours and focus marks that were too faint. These changes can be visible to apps:

- Controls no longer emit `valueChanges` when they are created, nor a second time after each change.
- With the default adapter, strings that are not ISO 8601 (`'May 5, 2026'`, `'hello 5'`) are read as `null` instead of whatever `Date.parse` makes of them. Parse such text yourself and pass a `Date`.
- In `mtr-datetime-picker` with `layout="tabs"`, only *Set* keeps what was picked in the popup. Closing it any other way restores the previous value.
- **Type check:** `MomentraValidators.minDate`, `maxDate`, `disabledDates`, `minTime`, `maxTime` and `dateRange` no longer compile when the bound is not a date of the adapter. Pass a `Date` instead of `'2030-01-01'`, and pass the adapter when you use Luxon dates or any other non-`Date` type. Nothing changes at run time.
- Weekday headers use three letters or the locale's narrow names in languages where two letters are ambiguous. Portuguese shows `seg`, `ter`, `qua` instead of `se`, `te`, `qu`. English, Spanish, French, German and Italian are unchanged.
- The default month and year patterns of some languages, such as Korean and Hungarian, no longer end in a space (`yyyy. MM.`).
- A range with `allowDisabledInRange: false` that spans more than ten years can now report `mtrRangeIncludesDisabled` where it was accepted before.
- A locale code that is not valid (`'english!'`) no longer throws: English is used and dev mode logs a warning. An empty code counts as not set, and `'en_US'` means `en-US`.
- A picker's own `firstDayOfWeek` now applies in its popup, also where a global value hid it before.
- **Field borders are darker**, in both themes. Fields now use `--mtr-border-strong` at rest, as documented, instead of `--mtr-border`. If you recoloured field borders with `--mtr-border`, set `--mtr-border-strong`.
- **Keyboard focus in calendars, popup buttons and tabs is a solid outline** in `--mtr-focus-ring` instead of a pale halo in `--mtr-ring`. If you use a brand colour, set `--mtr-focus-ring` too. `--mtr-ring` now only colours the halo of a focused field.
- Calendar header arrows that reach `min` or `max` have `aria-disabled="true"` instead of `disabled`. App tests that look for `disabled` on them should look for `aria-disabled`.
- In `mtr-date-range-picker`, `aria-invalid` and the link to the error message are set only on the end that is wrong. Both ends keep them when the error is about the range.

### Added

- **Partial strings in `createLocale()` and `momentraLocaleFromDateFns()`.** `labels` and `validationMessages` may hold only the strings you change; the rest stay as bundled for the language. Full sets work as before. New type `MomentraLocaleOverrides`.
- **Exported types** that public signatures already used: `DateValueFormat`, `PatternLocale`, `CalendarWeekday` and `NavigationKey`.
- **`↑` and `↓` work in the range picker's inputs**, as in `mtr-date-input`: they step the day, month or year under the caret (`Shift`: month, `Ctrl`: year) and stay within `min` and `max`.

### Fixed

- **Colours that were too faint.** The field border had a contrast of 1.4:1 and is now at least 3:1 (WCAG 1.4.11). The focus mark of header, footer and tab buttons was 1.6:1 in light and 2:1 in dark and is now a 3:1 outline. The presets heading, at 4.3:1 in light, now passes 4.5:1 through a slightly darker `--mtr-text-subtle`.
- **Header arrows keep keyboard focus at `min` and `max`.** They became `disabled`, which dropped focus to the page.
- **Range ends are rounded on their outer side in right-to-left layouts.**
- **`mtr-infinite-calendar` fits a 320 px wide screen** (WCAG 1.4.10). Its last columns were cut off.
- **`mtr-infinite-calendar` jumps instead of gliding** when the system asks for reduced motion.
- **`ariaLabelledby` names `mtr-month-picker`, `mtr-year-picker` and `mtr-decade-picker`.** It was ignored, so they were announced as "Calendar".
- **Validators check the type of their bound.** `minDate('2030-01-01')` compiled and then accepted every date. See the note above.
- **Readable weekday headers.** Names were always cut to two letters, which gave `ال` seven times in Arabic, `יו` six times in Hebrew, `Th` six times in Vietnamese, and `se` and `qu` twice in Portuguese. Every locale now shows seven different headers.
- **Korean and Hungarian month and year fields accept their own text.** `2026. 11.` did not parse back, so the field became invalid on blur.
- **Month names match the Gregorian year in Persian, Pashto and Central Kurdish.** November 2026 was titled `آبان 2026`, a month of the Persian calendar.
- **`28.11.2026` is accepted where the locale's pattern has spaces or a final mark**: Czech, Slovak, Slovenian, Croatian, Bosnian, Serbian, Bulgarian, Macedonian, Korean and Hungarian. Spaces around the separators and the text after the date are now optional when typing.
- **AM/PM can be typed without exact spaces and dots.** `p. m.` in Colombia, Argentina, Peru and Venezuela needed a narrow no-break space; `pm`, `p.m.` and `p. m.` are now all accepted. This also applies to the exported `parseParts()`.
- **`allowDisabledInRange: false` checks the whole range**, in the validators, the range picker and `mtr-multiview-calendar`. Disabled days more than 3,660 days after the start were missed. `disabledDates` functions now always receive the start of the day in this check, also after a clock change at midnight (Santiago).
- **`valueFormat="utc-date"` reads numeric timestamps by their UTC day**, like `Date` values. West of UTC they showed the previous day.
- **Locale codes that are malformed, empty or written with an underscore no longer raise `RangeError`.**
- **`firstDayOfWeek` on a picker applies to its popup** when `provideMomentra()` or `MomentraSettings` also sets one. The global value won.
- **A value written from outside clears a typing error.** After unparsable text, a date set through `[(value)]` was displayed but the field stayed invalid. Fixed in the text fields and in each end of the range picker.
- **Stepping back over the spring clock change works.** Where 02:00 to 02:59 does not exist, `↓` on the hour or minute at 03:00 left the time at 03:00. It now continues before the gap (01:00, or 01:59 for a minute).
- **Popups follow their field when a container scrolls.** Inside a dialog body or a side panel with its own scrollbar, an open popup stayed where the field had been. `cdkScrollable` is no longer needed for this.
- **`hourFormat="24"` and a bare `showSeconds` compile** on `mtr-time-picker`, `mtr-datetime-picker` and `mtr-datetime-input`, as the documentation shows.
- **Signal Forms.** `[formField]` on any Momentra control crashed with "Cannot read properties of undefined (reading 'subscribe')". Value, touched, errors and `reset()` now work, and a schema's `required` is reported once.
- **One `valueChanges` per change.** Every change was emitted twice, once more at creation, and even after `setValue(value, { emitEvent: false })`; a subscriber that wrote a normalised value back looped forever. The form now re-validates only when a rule (`min`, `disabledDates`, …) or unparsable text changes. `allowDisabledInRange` on the range picker is now one of those rules.
- **The two months of the range popup stay consecutive.** Paging after picking a start showed, for example, November and January, and choosing another month in the left header left the right one behind. The end of a previous range also no longer keeps its selected style. `activeDateChange` on `mtr-calendar` now also emits when a month, year or *Today* is chosen.
- **`mtr-infinite-calendar` and `mtr-multiview-calendar` stay in place when a day is picked.** They jumped to the picked (or first selected) month and the infinite calendar lost keyboard focus. They now move only to bring a value written from outside into view, and clearing the value leaves them where they are.
- **`mtr-multiview-calendar` keeps its keyboard entry point** after paging, *Today* or a change of `views`. Before, Tab skipped the days.
- **Time lists scroll on narrow screens.** Up to 420 px wide, each list was as tall as all its options and pushed *Done* off the screen.
- **`mtr-datetime-picker layout="tabs"` works from the keyboard.** Focus moves to the calendar when it opens and to the time lists after a day is picked; arrow keys, Home and End switch tabs. `InfiniteCalendarComponent` has a new `focusActiveCell()` method, like `CalendarComponent`.
- **Calendar days start at the start of the day where clocks change at midnight** (Santiago, Havana, Cairo, Beirut). In the month of the change, every day after it started at 01:00.
- **ISO strings in the native adapter.** `'2026-03'` and `'2026'` were read as UTC, so they landed in the previous month west of Greenwich; they are now local days, as in the date-fns and Luxon adapters. `'2026-02-30T10:00'` is `null` instead of 2 March. The `'utc-date'` value format rejects the same strings.
- **Focus is visible in forced-colours mode** (Windows high contrast) on calendar days, header buttons, popup buttons, tabs and the month rail.

## [1.0.0-beta.1] — 2026-12-02

Second beta, published to the `next` dist-tag. It fixes the four findings of an automated NVDA run (Chrome and Firefox): the calendar keys now reach the grid in NVDA's default mode, validators on the form control show their errors, the range picker stays quiet while the end is chosen, and error alerts are no longer re-announced on every keystroke. One change can be visible to apps, made to fix the first of those:

- Calendar day buttons carry `role="gridcell"` and `aria-selected` instead of `aria-pressed` (their `<td>` is `role="none"`). App tests that find days by `aria-pressed`, or by the `button` role, should use `aria-selected` or the `gridcell` role.

### Added

- **Separate start/end controls for the range picker.** `mtr-date-range-picker` binds to a `FormGroup` with `start` and `end` controls (`[formGroup]` or `formGroupName` on the element), so each end has its own form control and validators. The picker's own range errors are set on the group.
- **Year navigation in the calendar header.** `showYearNavigation` on `mtr-calendar`, `mtr-date-picker`, `mtr-datetime-picker` and `mtr-date-range-picker` (and the global `provideMomentra({ showYearNavigation })`) adds « and » buttons beside the month arrows in the day view. Off by default.
- **`dateSeparators` setting.** `provideMomentra({ dateSeparators: '/.-,' })` chooses which characters typed text may use in place of the display pattern's date separator. The default, `'/.-'`, keeps today's behaviour; add `','` to accept `28,11,2026`.
- **`twoDigitYearPivot` setting.** `provideMomentra({ twoDigitYearPivot: 50 })` moves the century cut-off for `yy` years (default `70`, unchanged).
- **Dev-mode warning when `min` is later than `max`** on any component with both inputs.
- **`SECURITY.md`** with how to report a vulnerability privately.
- **Touch targets** section in `docs/styling-and-themes.md`: `touchUi`, or `--mtr-cell-size` / `--mtr-cell-height` for 44 px cells.

### Changed

- **Angular peer range is `^22.0.0`** (was `^22.3.0`). The library uses no API newer than 22.0.
- **The AI page points agents at the `llms.txt` shipped in the installed package** (`node_modules/@momentra/angular/llms.txt`), which matches the installed version, instead of the live site.
- **Docs site pages are prerendered**, so deep links such as `/ai` return HTTP 200 with the page content for crawlers and fetch tools.
- **CI and release workflows pin GitHub Actions to commit SHAs**, and the release job installs an exact npm version.

### Fixed

- **Calendar keys work with NVDA in its default mode.** Each day button is now the grid cell (`role="gridcell"` with `aria-selected`, in place of `aria-pressed` inside a `<td role="gridcell">`), so NVDA switches to focus mode when the calendar opens and the arrow keys, Home/End and Page Up/Down move between days. Each day is also announced once instead of twice. Applies to `mtr-calendar`, `mtr-multiview-calendar`, `mtr-infinite-calendar` and every picker popup. Tests that queried `aria-pressed` on day buttons should query `aria-selected`.
- **`MomentraValidators` errors on a bound form control are shown.** A `mtrMaxDate` from `MomentraValidators.maxDate(...)` on a picker without `[max]`, or a `mtrMinRangeLength` from `MomentraValidators.dateRange({ minLength })`, was dropped: no message and no `aria-invalid`. Only errors the component reports itself are now deduplicated.
- **The range picker no longer reports an error while the end is being chosen.** If the field was already touched (for example, the start input lost focus as the popup opened), picking the start showed and announced "Select both a start and an end date." while the user was still picking. Errors and `aria-invalid` now wait until the popup closes.
- **Validation messages are not re-announced on every keystroke.** The `role="alert"` region and `aria-invalid` keep their state while the user types and update when the text is committed (on blur or Enter), so a screen reader announces the new message once, when the user leaves the field.

## [1.0.0-beta.0] — 2026-11-29

First beta of 1.0, published to the `next` dist-tag. The public API is frozen from here: see `docs/release-and-publishing.md` for what counts as public API. No breaking API changes since `0.2.0-alpha.0`, but two behaviour changes may be visible to apps:

- Typed dates reach the form once they are complete, or on blur, `Enter` or opening the popup, instead of on every keystroke (`2026-11-2` is held back on the way to `2026-11-28`). Code that relied on per-keystroke values, such as autosave on `valueChanges`, now sees one value instead of the intermediate ones.
- After an outside click that started with focus in the popup, focus returns to the field instead of falling to `<body>`.

Since 0.2.0-alpha.0 the library is also tested in real browsers (Chromium, Firefox, WebKit and emulated phones) and for server-side rendering with hydration. Real screen readers are still untested; see the README's known limitations.

### Added

- **SSR and hydration smoke test** (`npm run check:ssr`, in CI and the Release workflow). It server-renders every component from the built package with `@angular/platform-server` and hydrates the HTML, failing on any error or hydration mismatch. No library changes were needed.
- **Real-browser smoke tests** (`npm run e2e`, Playwright, in CI): keyboard, focus return, popups, typing, RTL and axe with colour contrast in both themes, in Chromium, Firefox and WebKit, plus the `touchUi` bottom sheet on emulated Android and iOS phones. They run against the docs app.
- **Runtime global formats and first day of the week.** `MomentraSettings.dateFormat`, `timeFormat`, `dateTimeFormat` and `firstDayOfWeek` are writable signals (like `locale` and `theme`). Each starts with the value passed to `provideMomentra()`, or `undefined`. Setting one updates every component without its own input for that option, and `undefined` returns to the locale's value. An out-of-range `firstDayOfWeek` (not an integer from 0 to 6) is ignored, with a dev-mode warning.

### Fixed

- **Focus returns to the field after an outside click** that started with focus inside the popup (date, time, date-time and range pickers). It used to fall to `<body>`. A click on something focusable keeps focus there, and the bottom sheet (`touchUi`) never refocuses the field.
- **The range picker returns focus to the input the user was last in** when its popup closes (`Escape`, `Alt+↑`, a selection or an outside click), instead of always the start input.
- **The global `dateTimeFormat` now applies to `mtr-datetime-input` and `mtr-datetime-picker`.** It was documented but ignored: both built their pattern from the date and time patterns. It applies when the component sets none of `format`, `dateFormat`, `timeFormat`, `hourFormat` or `showSeconds`.
- **The time lists of `mtr-datetime-picker` follow the pattern in use.** With a `format` (or global `dateTimeFormat`) such as `yyyy-MM-dd HH:mm`, the lists showed the locale's 12-hour clock while the text used 24 hours. They now follow the pattern's clock and seconds.
- **`showToday` on `mtr-month-picker`, `mtr-year-picker` and `mtr-decade-picker` accepts the static attribute form** (`showToday`, `showToday="false"`), like the other components. Strict templates used to reject it.
- **Typing a date no longer hands the form the dates it passes through.** Typing `2026-11-28` key by key used to emit 2 November first. While typing, the text, date-time and range fields now emit a date only when no further digit at the caret could change it. Otherwise they emit it on blur, on `Enter`, when the popup opens, or before arrow-key stepping. Unparsable text still emits `null` and `mtrInvalidDate` at once.

## [0.2.0-alpha.0] — 2026-11-29

The fixes and features from the date picker audit (`DATEPICKER_AUDIT.md`), PRs #7–#24. Published to the `next` dist-tag. Two breaking changes for apps: picker inputs are no longer comboboxes, and complete `MomentraValidationMessages` objects need the new `mtrRangeIncludesDisabled` key.

### Changed

- **Picker text fields are plain text fields, not comboboxes** (date, time, date-time and range pickers). `↑`/`↓` edit the segment under the caret, which a combobox would promise to open the popup, so the inputs no longer carry `role="combobox"`, `aria-haspopup`, `aria-expanded`, `aria-controls` or `aria-autocomplete`. They advertise `aria-keyshortcuts="Alt+ArrowDown"`, and the toggle button keeps the popup semantics (`aria-haspopup="dialog"`, `aria-expanded`, `aria-controls`). Keyboard behaviour is unchanged. If your tests query the inputs by the combobox role, query them as text boxes instead.

### Fixed

- **One cell markup for the three day grids.** `mtr-calendar`, `mtr-multiview-calendar` and `mtr-infinite-calendar` now render their day buttons and grid cells through shared internal directives, so classes, roving tabindex and ARIA state are defined once. As a result, disabled days of the multiview and infinite calendars now also carry `aria-disabled` on their grid cell, as in `mtr-calendar`.
- **Written values are normalized to the start of their day** in date-only controls. A `Date` with a time written by the form used to stay as it was, so picking that same day counted as a change.
- **Range popup keyboard focus moves between its two months.** Arrow keys (and `PageUp`/`PageDown`) that leave the left month towards the right one now move focus into the right calendar, and back, instead of paging both months; only leaving both visible months pages them. Also fixes the right month losing a day at month ends (focus on 31 December jumped to the 30th). New `mtr-calendar` `focusElsewhere` input and `moveFocusTo(date)` method.
- **`[(open)]` goes through the popup guards** (date, time, date-time and range pickers). Setting `open` from the host no longer opens a disabled or read-only field (the binding is set back to `false`). Opening or closing it from the host now emits `opened`/`closed`, runs the same text commit and focus handling as the toggle button, and returns focus to the field when it was inside the popup. A popup also closes when its field becomes disabled or read-only.
- **Forms**: the visible error state (messages, `aria-invalid`, `mtr-invalid`) now follows the bound form control. `markAllAsTouched()` shows errors, `reset()` hides them, and validators attached to the `FormControl` (e.g. `Validators.required`) mark the field invalid and show their message when a template exists.
- **Range picker accessibility**: the committed range is exposed to assistive technology in both popup months (`aria-selected`/`aria-pressed` on every day of the range, "Start date"/"End date" in the end days' names). The hover preview is no longer reported as selected.
- **Multiview and infinite calendar accessibility**: `mtr-multiview-calendar` now reports every day of a committed range as selected (`aria-selected`/`aria-pressed`, "Start date"/"End date" in the end days' names; the hover preview is visual only). Its `single`/`multiple` selections and the selected day of `mtr-infinite-calendar` carry `aria-pressed` on the focusable button. Both calendars and `mtr-datetime-input` are now covered by axe tests.
- **Range picker layout**: the start/end input text is centred, so the `–` separator sits evenly between the two dates; in the two-month popup the left month's "previous" arrow is at the start of its header row instead of mid-popup.
- **Range picker labelling**: the start/end inputs no longer override an author label; `<label for>` and `ariaLabelledby` are combined with the edge names through `aria-labelledby`.

### Added

- **`touchUi`** on the date, time, date-time and range pickers (and globally): the popup becomes a bottom sheet across the viewport over a backdrop, with 44px cells (new `--mtr-touch-cell-size` property); a click on the backdrop closes it. `'auto'` uses it on a coarse pointer with a viewport up to 640px wide, checked when the popup opens. New `MtrTouchUi` type. Needs the CDK overlay styles (`@angular/cdk/overlay-prebuilt.css`) for the backdrop, like any CDK overlay.
- **`showActions`** on `mtr-date-picker`: *Cancel* and *Set* buttons in the popup. A pick (or *Today*) is pending and shown as selected until *Set*; *Cancel*, `Escape` and an outside click discard it, and the form never sees the pending value.
- **Month and year pickers with a text field**: `selectionView="month" | "year"` on `mtr-date-picker`. The text pattern is the locale's date pattern without the day (and month), e.g. `MM/yyyy`, `MM.yyyy`, `yyyy年M月`, `yyyy` (`yyyy-MM` is also accepted), the popup opens on months or years, the value is the first day of the period (values written by the form are normalized to it), arrow keys step by month or year, and `min`/`max` are checked per period. New `periodPattern()` and `validatePeriod()` helpers and `MtrSelectionView` type.
- **`startView`** on `mtr-date-picker`: the calendar view the popup opens in (`'day'`, `'month'`, `'year'`, `'decade'`), e.g. a birth-date picker that starts on decades.
- **`openOn`** on the date, time, date-time and range pickers (and globally in `provideMomentra`): `'toggle'` (default, only the toggle button and `Alt+↓`), `'click'` (clicking the text field) or `'focus'` (focusing or clicking it). A popup opened from the field keeps focus in the field; `Alt+↓` then moves focus into it, tabbing away closes it, and focus returned to the field after `Escape` or a selection does not reopen it. New `MtrPopupOpenOn` type.
- **`Alt+↑` closes a popup**, from its field or from inside it, and returns focus to the field.
- **`focus()` / `blur()`** on every text control and picker; `focusEnd()`, `focus()` (same as `focusStart()`) and `blur()` on the range picker.
- **`allowDisabledInRange` on `mtr-multiview-calendar`** (`range` mode), with the same behaviour as on the range picker: after a start is picked the days past the next disabled one are disabled, and a value that crosses a disabled day reports `mtrRangeIncludesDisabled`.
- **Runtime global locale.** `MomentraSettings.locale` is a writable signal (like `theme`): `settings.locale.set('fr-FR')` switches every component without its own `locale` input, reformatting text and placeholders.
- **`valueFormat`** on the date-only controls (`mtr-date-input`, `mtr-date-picker`, `mtr-calendar`, `mtr-date-range-picker`) and globally: `'date'` (default), `'iso'` (`yyyy-MM-dd` strings to the form) or `'utc-date'` (`Date` at UTC midnight; incoming instants read by their UTC day). `MomentraValidators` accept ISO strings.
- **`allowDisabledInRange`** on `mtr-date-range-picker` (default `true`). With `false`, a range cannot contain a disabled day, e.g. an already booked night: after the start is picked, the calendar disables every day past the next disabled one; typed ranges that cross one report the new `mtrRangeIncludesDisabled` error (`{ start, end, date }`, `date` being the first disabled day), with a message in all bundled languages; and presets that would cross one are disabled. The same rule is available as `RangeRules.allowDisabledInRange` in `validateRange` and `MomentraValidators.dateRange`. Apps that define complete `MomentraValidationMessages` objects must add the new `mtrRangeIncludesDisabled` key.
- **French, German, Italian and Portuguese UI strings** (`FR_*`, `DE_*`, `IT_*`, `PT_*` labels and validation messages), picked by language for any region (`fr-CA`, `pt-BR`, `de-AT`…). Spanish now also applies to every `es-*` locale, not only `es-ES`. These packs are first drafts pending native-speaker review. New `hasUiStrings(code)`, and a one-time dev-mode warning when a locale falls back to English.
- **`provideMomentra({ uiStrings })`** adds languages or corrects bundled strings. Entries are keyed by language (`ja`, for every `ja-*` locale) or full code (`pt-PT`) and layered over the bundled pack or English, so partial entries work. They apply to derived and built-in locales. New `MomentraUiStrings` type and `localeLanguage()` helper. In dev mode, a partially supplied language gets a warning listing the strings still in English.
- **Locale word order for long dates and calendar titles.** `Intl`-derived locales now take `longDateFormat` (the screen-reader day label) and `monthYearFormat` (the calendar title) from `Intl`, e.g. `Samstag, 28. November 2026`, `noviembre de 2026`, `2026年11月`. This changes the Spanish title from `noviembre 2026` to `noviembre de 2026`.
- **Several input formats.** Text fields (date, date-time and time inputs/pickers and both range inputs) accept, after the display format: the formats in the new `parseFormats` input or global `provideMomentra({ parseFormats })`, ISO 8601 shaped like the field (`yyyy-MM-dd`, `HH:mm`, `yyyy-MM-ddTHH:mm`…), and the display format with `/`, `-` and `.` as interchangeable separators. Pasted dates such as `2026-11-28` or `28.11.2026` now work and are rewritten in the display format on blur. Parsing stays strict, and the display format is always tried first.
- **Right-to-left support.** Components follow `dir="rtl"` on the page, a container or the component. `←`/`→` are mirrored in the calendar, multiview and infinite calendars and between time lists. Popups copy their field's direction and anchor to its start edge. Layout uses CSS logical properties, and the previous/next chevrons flip.
- `mtr-calendar` `selectedRange` input (committed range used for the announced selection state).
- Day buttons of `mtr-calendar` carry `aria-pressed` mirroring the selection, so the state is exposed on the focused element.

## [0.1.0-alpha.1] — 2026-11-24

First release published by the Release workflow (trusted publishing, provenance). No library code changes.

### Added

- Docs site on GitHub Pages (https://oscarandrespabonestrella.github.io/momentra/), deployed from `main`; linked from the README, `llms.txt` and the docs header (the version badge links to npm).

### Changed

- Package `homepage` is now the docs site; the npm README is titled `@momentra/angular` and links to the docs site and GitHub.

## [0.1.0-alpha.0] — 2026-11-24

First feature set, first npm release (`next` dist-tag) as `@momentra/angular`.

### Changed

- **Renamed from Chronora to Momentra** before the first publish: package `@momentra/angular` (`/date-fns`, `/luxon`), `provideMomentra`, `MomentraSettings`, `MOMENTRA_*` tokens, `MomentraValidators`, `mtr-*` selectors, `--mtr-*` custom properties, `mtr*` validation error keys and the `mtrTheme` directive.

### Added

- Docs app: Styling & theming section (Themes, CSS custom properties), AI & LLMs page, version badge and GitHub link in the header.
- `llms.txt`, `llms-full.txt` (also shipped in the npm package) and `AGENTS.md` for coding agents.
- CI and Release GitHub workflows; npm publishing via trusted publishing with provenance.

- **Core**: generic `DateAdapter<TDate>` with `NativeDateAdapter` (default); optional `DateFnsDateAdapter` (`@momentra/angular/date-fns`) and `LuxonDateAdapter` with zone support (`@momentra/angular/luxon`); shared adapter contract tests.
- **Date/time model**: calendar-date vs date-time vs instant semantics, `CalendarDate`, ISO date helpers, `DateRange`.
- **Formatting and parsing** with one pattern language across adapters (`yyyy MM dd HH hh mm ss a MMMM MMM EEEE EEE`, quoted literals).
- **Components**: `mtr-date-input`, `mtr-date-picker`, `mtr-time-picker`, `mtr-datetime-picker`, `mtr-calendar` (day/month/year/decade views), `mtr-month-picker`, `mtr-year-picker`, `mtr-decade-picker`, `mtr-date-range-picker` (presets, min/max length, live preview, incomplete ranges).
- **Angular Forms**: `ControlValueAccessor` + `Validator` on every control; `MomentraValidators`; localized validation messages.
- **Configuration**: `provideMomentra()` (locale, formats, first day of week, theme, adapter, behaviours) with per-component overrides.
- **Localization**: `MomentraLocale`, built-in English and Spanish, `Intl`-derived locales, custom locales.
- **Theming**: light/dark/auto themes and documented `--mtr-*` custom properties; responsive layouts; forced-colors support.
- **Accessibility**: ARIA grid/listbox/combobox/dialog patterns, roving tabindex, focus trap and return, live regions; axe-core in the test suite; contrast check script for the default palette.
- **Tooling**: time-zone test matrix (`npm run test:tz`), compiled examples, package verification script.

### Known limitations

See the README. Notably: not yet verified in real browsers or with screen readers; range picker shows a single month; future-ready features (fiscal/holiday calendars, week/multiple selection, recurrence, business days) are design hooks only.
