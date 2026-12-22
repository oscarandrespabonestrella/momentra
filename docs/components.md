# Component APIs

All components are standalone, `OnPush`, generic over the date type (`<TDate = Date>`), and use signal `input()`/`model()`/`output()`. Import them from `@momentra/angular`.

Two-way bindable members are `model()`s: `[(value)]`, `[(open)]`, `[(view)]`.

## Inputs shared by every control

Available on `mtr-date-input`, `mtr-date-picker`, `mtr-time-picker`, `mtr-datetime-picker`, `mtr-date-range-picker`, `mtr-calendar`, `mtr-month-picker`, `mtr-year-picker` and `mtr-decade-picker`.

| Input | Type | Default | Description |
| --- | --- | --- | --- |
| `disabled` | `boolean` | `false` | Disables the control (also set by `control.disable()`). |
| `readonly` | `boolean` | `false` | Shows the value, blocks editing and opening popups. |
| `required` | `boolean` | `false` | An empty value reports `required`. |
| `locale` | `string \| MomentraLocale` | global | Locale code or object. |
| `firstDayOfWeek` | `number` | locale's | 0 = Sunday … 6 = Saturday. |
| `errorMessages` | `Partial<MomentraValidationMessages>` | — | Per-control message templates. |
| `showErrors` | `boolean` | `true` | Show validation messages once touched (follows the form control: `markAllAsTouched()` shows them, `reset()` hides them). |
| `ariaLabel` | `string` | — | Accessible name. |
| `ariaLabelledby` | `string` | — | Id(s) of labelling elements. |
| `inputId` | `string` | generated | Id of the inner `<input>` so `<label for>` works. |
| `theme` | `'light' \| 'dark' \| 'auto'` | global | Per-component theme. |

## `mtr-date-input`

A text input for a calendar date. Value: `TDate | null` (local start of day).

| Input | Type | Description |
| --- | --- | --- |
| `value` (model) | `TDate \| null` | The date. |
| `format` | `string` | Pattern, default the locale's date format. |
| `min`, `max` | `TDate` | Bounds (whole days). |
| `disabledDates` | `(date) => boolean \| TDate[]` | Dates that cannot be entered. |
| `placeholder` | `string` | Default: global placeholder, else the pattern (`mm/dd/yyyy`). |
| `parseFormats` | `string[]` | Extra patterns accepted when typing or pasting, tried after `format`; default global. ISO and the global `dateSeparators` (default `/` `-` `.`) are always accepted. Also on the time, date-time and range pickers. |
| `valueFormat` | `'date' \| 'iso' \| 'utc-date'` | Form value: adapter date at local midnight (default), `yyyy-MM-dd` string, or `Date` at UTC midnight; default global. Also on `mtr-date-picker`, `mtr-calendar` and `mtr-date-range-picker`. See [Dates and time zones](dates-and-time-zones.md#value-formats-for-angular-forms). |
| `showClear` | `boolean` | Clear button; default global (`true`). |

Methods: `focus(options?)` and `blur()` move focus to and from the text field (on every text control and picker).

Keyboard: `↑`/`↓` step the day (`Shift` month, `Ctrl` year); `Enter` normalizes the text. Typing an unparsable or impossible date sets `mtrInvalidDate` and emits `null`; the text is kept for correction.

## `mtr-date-picker`

`mtr-date-input` plus a calendar popup. In addition:

| Input / Output | Type | Description |
| --- | --- | --- |
| `cellTemplate` | `TemplateRef<MtrCellContext<TDate>>` | Custom day content. |
| `showToday` | `boolean` | *Today* button (default global `true`). |
| `showYearNavigation` | `boolean` | Previous/next year buttons beside the month arrows in the day view (default global `false`). Also on the date-time and range pickers. |
| `initialDate` | `TDate` | Month to show when there is no value. |
| `selectionView` | `'day' \| 'month' \| 'year'` | What is selected (default `'day'`). With `'month'`/`'year'` it is a month or year picker with a text field: the value is the first day of the period, the text pattern is the locale's date pattern without the day (and month), e.g. `MM/yyyy` or `yyyy` (`yyyy-MM` is accepted too), unless `format` is set, and `min`/`max` are checked per period. `disabledDates` only applies to days. |
| `startView` | `'day' \| 'month' \| 'year' \| 'decade'` | View the popup opens in (default: the selection view). Coarser views drill down; a view finer than `selectionView` is ignored. |
| `closeOnSelect` | `boolean` | Close after picking (default global `true`). |
| `touchUi` | `boolean \| 'auto'` | Shows the popup as a bottom sheet over a backdrop, with 44px cells (`--mtr-touch-cell-size`); a click on the backdrop closes it. `'auto'` uses it on a coarse pointer with a viewport up to 640px wide, checked when the popup opens. Default global `false`. Also on the time, date-time and range pickers. |
| `showActions` | `boolean` | *Cancel* and *Set* buttons in the popup (default `false`). A pick, or *Today*, is then pending and shown as selected; the value changes only on *Set*. *Cancel*, `Escape` and an outside click discard it. `closeOnSelect` does not apply. |
| `openOn` | `'toggle' \| 'click' \| 'focus'` | What opens the popup besides the toggle button and `Alt+↓`: nothing else (`'toggle'`, default global), clicking the field, or focusing or clicking it. A popup opened from the field keeps focus in the field, so typing still works; `Alt+↓` then moves focus into it, and tabbing away closes it. Returning focus to the field (after `Escape` or a selection) does not reopen it. Also on the time, date-time and range pickers. |
| `open` (model) | `boolean` | Popup state. Writing it from the host goes through the same checks as the toggle button: a disabled or read-only field does not open (the binding is set back to `false`), and `opened`/`closed` are emitted. The popup also closes when the field becomes disabled or read-only. |
| `opened`, `closed` | `void` | Popup events. |
| `openPopup()`, `closePopup(restoreFocus?)`, `focusInput()`, `focus()`, `blur()` | methods | Programmatic control. |

The open popup stays next to its field when the page, or any container around the field, scrolls. This applies to every picker.

Keyboard: `Alt+↓` opens (or moves focus into an open popup); `Escape` or `Alt+↑` closes and returns focus to the input; arrow keys, `PageUp`/`PageDown`, `Home`/`End` navigate the calendar; `Enter`/`Space` select.

## `mtr-time-picker`

Value: a `TDate` whose **time of day** is the time. Its date part is the previous value's date, or `baseDate`.

| Input | Type | Description |
| --- | --- | --- |
| `format` | `string` | Explicit time pattern (`'HH:mm'`, `'h:mm a'`); wins over the two inputs below. |
| `hourFormat` | `12 \| 24` | Default: the locale's clock. `hourFormat="24"` works as a plain attribute. |
| `showSeconds` | `boolean` | Default: what the pattern shows. `showSeconds` alone means `true`. |
| `hourStep`, `minuteStep`, `secondStep` | `number` | Intervals in the lists (default 1; invalid values fall back to 1). |
| `min`, `max` | `TDate` | Time-of-day limits (the date part is ignored). |
| `baseDate` | `TDate` | Date for values created from scratch (default today). |

The popup has `listbox` columns; `↑`/`↓`/`Home`/`End` change *and* select, `←`/`→` move between columns. *Now* snaps the current time to the steps; *Done* closes. Keyboard stepping in the text input moves minutes (`Shift` hours, `Ctrl` seconds). Inherits `open`, `openOn`, `touchUi`, `opened`, `closed`, `placeholder`, `showClear`, `openPopup()`, `closePopup()`, `focus()`, `blur()`.

## `mtr-datetime-picker`

Calendar and time lists in one popup. Value: local date-time.

| Input | Type | Description |
| --- | --- | --- |
| `format` | `string` | Full date-time pattern; overrides everything below. |
| `dateFormat`, `timeFormat` | `string` | Parts of the pattern. |
| `hourFormat`, `showSeconds`, `hourStep`, `minuteStep`, `secondStep` | | As in the time picker. |
| `min`, `max` | `TDate` | Exact date-times. Time lists restrict the time of day only on the boundary days. |
| `disabledDates`, `cellTemplate`, `showToday`, `initialDate` | | As in the date picker. |

Picking a day keeps the current time; changing the time keeps the day. The popup stays open until *Done*, `Escape` or an outside click (`closeOnSelect` does not apply).

## `mtr-calendar`

| Input / Output | Type | Description |
| --- | --- | --- |
| `value` (model) | `TDate \| null` | Selected day. |
| `view` (model) | `'day' \| 'month' \| 'year' \| 'decade'` | Displayed view. |
| `selectionView` | same | View in which a click *selects*; coarser views drill down. Default `'day'`. |
| `min`, `max` | `TDate` | Bounds; navigation arrows disable at the edges. |
| `disabledDates` | `(date) => boolean \| TDate[]` | Unselectable days. |
| `range` | `{ start: TDate \| null; end: TDate \| null }` | Highlighted range (partial ranges allowed). |
| `focusElsewhere` | `(date) => boolean` | Called before keyboard focus moves to `date` in the day view; return `true` when another component took focus there (used by the two-month range popup). |
| `selectedRange` | `{ start: TDate \| null; end: TDate \| null }` | The committed range announced to assistive technology (`aria-selected`, "Start date"/"End date" in day names). When set, it replaces `value` as the selected state in the day view; `range` may additionally show a preview. |
| `cellTemplate` | `TemplateRef<MtrCellContext<TDate>>` | Context: `$implicit: CalendarCell`, `view`. |
| `initialDate` | `TDate` | Date shown when there is no value. |
| `showToday`, `fixedWeeks` | `boolean` | Defaults from global config. |
| `showYearNavigation` | `boolean` | Adds « and » buttons that move the day view by a year (like `Shift+PageUp`/`PageDown`). Default global `false`. |
| `dateSelect` | `TDate` | A date was picked in the selection view. |
| `dateHover` | `TDate \| null` | Day under pointer/focus (day view), `null` on leave. |
| `activeDateChange` | `TDate` | Keyboard focus moved. |
| `focusActiveCell()` | method | Move DOM focus into the grid. |

Keyboard (day view): `←→↑↓` day/week, `PageUp`/`PageDown` month (`Shift` year), `Home`/`End` start/end of week, `Ctrl+↑` coarser view, `Enter`/`Space` select. Month view moves by month and 3 months, year view by year and 4 years, decade view by 10 and 40 years.

`CalendarCell`: `date`, `label`, `ariaLabel`, `disabled`, `selected`, `active`, `today`, `outside`, `inRange`, `rangeStart`, `rangeEnd`, `key`.

## `mtr-month-picker`, `mtr-year-picker`, `mtr-decade-picker`

Inline grids. For a month or year field with a popup, use `<mtr-date-picker selectionView="month">` (or `"year"`).

A calendar locked to `selectionView` `'month'`, `'year'` or `'decade'`. Value: the **first day of the selected period** (first of the month; 1 January; 1 January of the decade's first year). Inputs: `value` (model), `min`, `max`, `showToday`, plus the shared inputs. A period is disabled when it lies entirely outside `min`/`max`.

## `mtr-date-range-picker`

Value: `DateRange<TDate>` = `{ start: TDate | null; end: TDate | null }` (both local start of day). `null` written by a form becomes an empty range.

Forms: bind one control holding the range (`formControl`, `formControlName`, `ngModel`), or a `FormGroup` with `start` and `end` controls, so each end has its own control and validators:

```ts
stay = new FormGroup({
  start: new FormControl<Date | null>(null, Validators.required),
  end: new FormControl<Date | null>(null, Validators.required),
});
```

```html
<mtr-date-range-picker [formGroup]="stay" />
<!-- inside a form: <mtr-date-range-picker formGroupName="stay" /> -->
```

Each typed or picked end is written to its own control (only that control becomes dirty), values set on either control show up in the inputs, and disabling the group disables the picker. The picker's own errors (`mtrRangeOrder`, `mtrRangeIncomplete`, `mtrInvalidDate`, …) are set on the **group**; errors of the `start`/`end` controls are shown under the picker once touched. `valueFormat` applies to each control.

| Input / Output | Type | Description |
| --- | --- | --- |
| `value` (model) | `DateRange<TDate>` | The range; may be incomplete. |
| `min`, `max` | `TDate` | Bounds for both ends. |
| `minRangeLength`, `maxRangeLength` | `number` | Days spanned, inclusive (a one-day range is 1). |
| `disabledDates` | `(date) => boolean \| TDate[]` | Days that cannot be the start or the end of a range. |
| `allowDisabledInRange` | `boolean` | Default `true`. With `false` a range cannot contain a disabled day (e.g. booked nights): after a start is picked the calendar stops at the next disabled day, typed ranges that cross one report `mtrRangeIncludesDisabled`, and presets that would cross one are disabled. |
| `presets` | `DateRangePreset<TDate>[]` | `{ label, range }`; `range` may be a function evaluated on use. Presets that violate the constraints are disabled. |
| `format`, `placeholder` | `string` | For both inputs. |
| `cellTemplate`, `showToday`, `showClear`, `closeOnSelect`, `initialDate` | | As elsewhere. |
| `open` (model), `opened`, `closed` | | Popup state and events; `[(open)]` behaves as on `mtr-date-picker` (guarded, emits events, reverts when refused). |
| `openOn` | `'toggle' \| 'click' \| 'focus'` | As on the date picker; applies to both inputs. |
| `touchUi` | `boolean \| 'auto'` | As on the date picker. |
| `openPopup()`, `closePopup(restoreFocus?)`, `focusStart()` (alias `focus()`), `focusEnd()`, `blur()` | methods | |

Selecting: the first click sets `start` (the value becomes an **incomplete range**, reported as `mtrRangeIncomplete`); the second click on or after `start` completes it; a click before `start` restarts it; a click after a complete range starts a new one. Hovering or keyboard-focusing days previews the range. While the end is chosen, days that would break the length limits are disabled.

Keyboard in the inputs: `↑`/`↓` step the part of the date under the caret (`Shift` month, `Ctrl` year) within `min` and `max`. An empty end starts from the other one.

Helpers: `pickRangeDate`, `isSameRange`, `createPreset`, `lastDaysRange(adapter, n)`, `thisWeekRange(adapter, firstDayOfWeek)`, `thisMonthRange`, `lastMonthRange`, `resolvePreset`, `emptyRange`, `isCompleteRange`.

## `mtr-multiview-calendar`

Several consecutive months side by side under one header, inline (no popup). The value is always an array, whatever the mode:

| `mode` | Value |
| --- | --- |
| `'single'` (default) | `[date]`, or `[]` |
| `'multiple'` | any number of dates, in the order they were picked; clicking a selected day removes it |
| `'range'` | `[start]` while the end is being picked, then `[start, end]` |

| Input / Output | Type | Description |
| --- | --- | --- |
| `value` (model) | `TDate[]` | The selection, as above. |
| `mode` | `MtrMultiviewMode` | `'single' \| 'multiple' \| 'range'`. |
| `views` | `number` | Months shown, at least 1 (default `2`). |
| `min`, `max` | `TDate` | Bounds; days outside are disabled. |
| `disabledDates` | `(date) => boolean \| TDate[]` | Unselectable days. |
| `allowDisabledInRange` | `boolean` | `range` mode. Default `true`. With `false`, after a start is picked the days past the next disabled one are disabled, and a written range that crosses one reports `mtrRangeIncludesDisabled`. |
| `cellTemplate` | `TemplateRef<MtrCellContext<TDate>>` | As on `mtr-calendar`. |
| `initialDate` | `TDate` | First month shown when nothing is selected (default: the current month). |
| `dateSelect` | `TDate` | The day that was just clicked. |

Selecting a range: the first click sets the start; the second click completes the range, and a second click before the start becomes the start (the two are swapped); the next click starts a new range. Hovering previews the range; the preview is visual only, and only committed days are announced as selected.

Keyboard: one tab stop for all months. `←→↑↓` move by day and week, `PageUp`/`PageDown` by month (`Shift`: year), `Home`/`End` to the start/end of the week, crossing between the visible months (and paging them when focus leaves them); `Enter`/`Space` select. `←`/`→` are mirrored under `dir="rtl"`.

Validation: each selected date is checked against `min`, `max` and `disabledDates`; `required` with an empty array reports `required`. Spacing between months: `--mtr-multiview-gap`.

```html
<mtr-multiview-calendar [views]="3" mode="multiple" [(value)]="holidays" ariaLabel="Holidays" />
<mtr-multiview-calendar mode="range" [allowDisabledInRange]="false" [disabledDates]="booked" [formControl]="stay" />
```

## `mtr-infinite-calendar`

A single-date calendar whose months scroll continuously, with a header that follows the month in view and an optional rail of months to jump with. Value: `TDate | null`, like `mtr-calendar`.

| Input / Output | Type | Description |
| --- | --- | --- |
| `value` (model) | `TDate \| null` | Selected day. |
| `min`, `max` | `TDate` | Bounds; days outside are disabled. |
| `disabledDates` | `(date) => boolean \| TDate[]` | Unselectable days. |
| `cellTemplate` | `TemplateRef<MtrCellContext<TDate>>` | As on `mtr-calendar`. |
| `initialDate` | `TDate` | Month shown first when nothing is selected (default: the current month). |
| `monthRail` | `boolean` | Column of months next to the calendar; click one to scroll there (default `true`). |
| `showToday` | `boolean` | *Today* button, which scrolls to and selects today. Defaults from global config. |
| `dateSelect` | `TDate` | The day that was just clicked. |

Months are added as the user scrolls in either direction. The rendered window only grows, so very long scroll sessions (hundreds of months) keep more DOM than needed.

Keyboard: as on `mtr-multiview-calendar`; moving focus to a month that is not in view scrolls it into view.

Sizing: `--mtr-infinite-height` (default `300px`), `--mtr-infinite-width` and `--mtr-infinite-rail-width`.

```html
<mtr-infinite-calendar [(value)]="date" ariaLabel="Appointment day" style="--mtr-infinite-height: 360px" />
```

## Global configuration

`provideMomentra(config)` — all options are optional.

| Option | Type | Default | |
| --- | --- | --- | --- |
| `locale` | `string \| MomentraLocale` | `'en-US'` | Code (built-in, registered or `Intl`) or object. |
| `locales` | `MomentraLocale[]` | `[]` | Registers locales addressable by code. |
| `dateFormat`, `timeFormat`, `dateTimeFormat` | `string` | locale's | Override the locale's patterns. Writable at runtime through the `MomentraSettings` signals of the same name. |
| `firstDayOfWeek` | `number` | locale's | 0 = Sunday … 6 = Saturday. Writable at runtime through `MomentraSettings.firstDayOfWeek`. |
| `theme` | `'light' \| 'dark' \| 'auto'` | `'light'` | |
| `placeholder` | `string` | pattern | Placeholder for text inputs. |
| `parseFormats` | `string[]` | – | Extra patterns accepted by all text inputs, after the display format. |
| `dateSeparators` | `string` | `'/.-'` | Characters typed text may use in place of the display pattern's date separator. `'/.-,'` also accepts commas. |
| `twoDigitYearPivot` | `number` | `70` | A `yy` year below this falls in the 2000s, the rest in the 1900s. `100` puts every two-digit year in the 2000s. |
| `valueFormat` | `'date' \| 'iso' \| 'utc-date'` | `'date'` | Default form value format of the date-only controls. |
| `uiStrings` | `Record<string, MomentraUiStrings>` | – | Labels and validation messages to add a language or correct a bundled one, keyed by language (`ja`) or full code (`pt-PT`); partial entries allowed. See [Localization](localization.md#adding-or-correcting-languages). |
| `dateAdapter` | `Type<DateAdapter<unknown>>` | `NativeDateAdapter` | |
| `showTodayButton` | `boolean` | `true` | |
| `showClearButton` | `boolean` | `true` | |
| `closeOnSelect` | `boolean` | `true` | Date picker and range picker. |
| `openOn` | `'toggle' \| 'click' \| 'focus'` | `'toggle'` | What opens a picker's popup besides its toggle button. |
| `touchUi` | `boolean \| 'auto'` | `false` | Picker popups as bottom sheets (`'auto'`: small touch screens). |
| `fixedWeeks` | `boolean` | `false` | Always six weeks in the day view. |
| `showYearNavigation` | `boolean` | `false` | Year buttons in the calendar header. |
| `validationMessages` | `Partial<MomentraValidationMessages>` | — | Message templates. |

Precedence for the effective locale of a component: component inputs → global config → locale object.

## Events and outputs summary

| Output | Components |
| --- | --- |
| `valueChange` | every control with a `value` model (`[(value)]`) |
| `viewChange` | `mtr-calendar` (`[(view)]`) |
| `openChange` | pickers with a popup (`[(open)]`) |
| `opened`, `closed` | pickers with a popup |
| `dateSelect`, `dateHover`, `activeDateChange` | `mtr-calendar` |

Changes to a control's value are also delivered through Angular Forms (`valueChanges`, `ngModelChange`).

Typed text reaches the value once it is complete: while the user types, a date is emitted only when no further digit at the caret could turn it into another date. `2026-11-2` waits, because it may become `2026-11-28`. `2026-11-28` and `2026-02-3` (there is no 30 February) are emitted at once. A date held back this way is emitted on blur, on `Enter` or when the popup opens. The same holds for each edge of the range picker.
