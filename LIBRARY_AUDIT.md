# Momentra library audit and React / Vue port assessment

**Scope:** `@momentra/angular` 1.0.0-beta.1, `main` at `843c942`. **Date:** 2026-12-17. No library code was changed.
**Follows:** [DATEPICKER_AUDIT.md](DATEPICKER_AUDIT.md) (2026-11-29). Items already fixed or listed there as known are not repeated as new findings.

How each finding was checked:

| Tag | Meaning |
| --- | --- |
| **[R2]** | Reproduced twice: by a reviewer, then again with a separate script or test. |
| **[R]** | Reproduced once by a reviewer (test, script, compile or browser measurement). |
| **[C]** | Read in the source, not executed. |

Paths are relative to `projects/momentra/src/lib/` unless they start with another top-level folder.

## 1. Summary

The existing checks all pass: 602 unit tests, strict examples, library build, SSR and hydration of 12 components, and the contrast script. `npm audit` reports one moderate advisory, in the dev-only `css-what`. The end-to-end suite and `test:tz` were not rerun.

The date core is sound and well separated. The defects are concentrated in three places:

1. **The link to Angular Forms.** Signal Forms crash, and every value change is emitted twice.
2. **Who owns the visible month.** Three calendars jump when the user picks a day.
3. **Screens the tests do not reach.** Phone-width time lists, the `tabs` layout, forced colours, and time zones that change clocks at midnight.

**Do not release 1.0.0 before the P0 list is fixed.** Port after those fixes, because the state bugs would be copied into every framework.

## 2. Defects

### P0: fix before 1.0

**Status, 2026-12-17:** all 11 are fixed on branch `fix/pre-1.0-defects`, each with a regression test. The table describes the library before those fixes (`843c942`).

| # | Problem | Where | Evidence | Fix |
| --- | --- | --- | --- | --- |
| 1 | **Signal Forms crash every control.** `<mtr-date-picker [formField]="f.date">` throws `Cannot read properties of undefined (reading 'subscribe')`. | `core/forms/momentra-form-control.ts:147` | [R2] | `control.events?.subscribe(...)`, plus a Signal Forms spec. With this patch value, touched, errors and reset worked; `required` was reported twice. |
| 2 | **Each change emits `valueChanges` twice.** There is also one emission at start-up, and `setValue(x, { emitEvent: false })` still emits. Autosave runs twice. A subscriber that normalises with `emitEvent: false` loops forever. | `core/forms/momentra-form-control.ts:121` | [R2] | Revalidate only when a rule input or the parse state changes, not `value()`. Skip the first run. |
| 3 | **The range popup skips a month.** Pick 10 Nov, press next: it shows November and January. Drilling into another month from the left panel also desynchronises the two (June and December). A previous end date can stay highlighted. | `calendar/calendar/calendar.component.ts:137,224,244` | [R2] for the skip, [R] for the rest | Child calendars must not own a value in range mode. Emit `activeDateChange` from drill-down and *Today*. |
| 4 | **The infinite calendar jumps on selection.** Picking 15 Feb turns that section into May, and focus falls to `<body>`. | `calendar/infinite-calendar/infinite-calendar.component.ts:80` | [R2] | Re-anchor only for an external value outside the rendered window. |
| 5 | **The multiview calendar jumps on selection.** With Nov–Dec visible, clicking 5 Dec shows Dec–Jan. `multiple` and `range` modes jump back to the first value. | `calendar/multiview-calendar/multiview-calendar.component.ts:86` | [R2] for single, [R] for the others | Same as 4. |
| 6 | **Multiview loses its keyboard entry point.** After two *Next* clicks no day has `tabindex="0"`, so Tab skips the grid. | same file, `:220` | [R2] in Chromium | Move `activeDate` into the visible months. |
| 7 | **Time lists do not scroll at 420px or narrower.** At 375px each list is 2,044px tall and *Done* is far below the screen. Affects the time and date-time pickers. | `inputs/shared/time-selector.component.scss:84` | [R2] in Chromium | The media block is misnested: `flex: 1` overrides the fixed height. |
| 8 | **`layout="tabs"` does not work from the keyboard.** Focus never enters the popup, the tabs have no arrow keys, and picking a date drops focus. `Escape` keeps the change that *Cancel* reverts. | `inputs/datetime-picker/datetime-picker.component.ts:192` | [R] | Focus the active panel on opening and on tab change; treat `Escape` as Cancel. |
| 9 | **Days are not at midnight in some time zones.** In Santiago, 29 cells of September 2026 are at 01:00, so a `disabledDates` predicate that compares `getTime()` misses them. Also Havana, Cairo and Beirut. | `core/adapters/date-adapter.ts:336` | [R2] | Wrap each cell in `startOfDay`. `test:tz` covers Santiago but never asserts midnight. |
| 10 | **The native adapter shifts or invents dates from strings.** In New York `'2026-03'` becomes 28 Feb. `'2026-02-30T10:00'` becomes 2 March, and `'hello 5'` becomes 1 May 2001. | `core/adapters/native-date-adapter.ts:84` | [R2] | Accept strict ISO only; read `yyyy` and `yyyy-MM` as local. |
| 11 | **Focus is invisible in forced-colours mode** on header buttons. | `theming/_calendar-grid.scss:15`, `_field.scss:125` | [R] in Chromium | `outline: 2px solid transparent` instead of `outline: 0`. |

### P1: wrong results, or API that freezes at 1.0

**Status, 2026-12-17:** all 14 were reproduced and are fixed, each with a regression test. The table describes the library before those fixes.

| # | Problem | Where | Evidence |
| --- | --- | --- | --- |
| 12 | **Validators accept the wrong date type in silence.** `minDate('2030-01-01')` compiles, and a 2020 value is then valid. The fix breaks types, so it belongs before 1.0. | `core/validators/momentra-validators.ts:38` | [R2] for the ignored bound |
| 13 | **Weekday headers are unreadable in some languages.** Cutting names to two letters gives `ال` seven times in Arabic, `יו` six times in Hebrew and `Th` six times in Vietnamese. Portuguese, a bundled language, shows `se` and `qu` twice. | `core/utils/calendar-engine.ts:138` | [R2] |
| 14 | **Korean and Hungarian month fields reject their own text.** `2026. 11. ` does not parse back. | `core/utils/period-pattern.ts:30` | [R2] |
| 15 | **Persian shows the wrong month name.** November 2026 is titled `آبان 2026`, a Persian-calendar month with a Gregorian year. | `localization/locale.ts:533` | [R2] |
| 16 | **`28.11.2026` is rejected in Czech**, and in Slovak, Slovenian, Croatian, Bosnian, Serbian, Bulgarian and Macedonian. | `core/utils/parse-text.ts` | [R2] for Czech, [R] for the others |
| 17 | **Spanish 12-hour times are hard to type.** Colombia, Argentina, Peru and Venezuela need a narrow no-break space inside `p. m.`. | `core/utils/parse-text.ts:98` | [R] |
| 18 | **`allowDisabledInRange: false` misses a disabled day** more than 3,660 days after the start. | `core/validators/validation.ts:147` | [R2] |
| 19 | **`utc-date` reads a numeric timestamp one day early** west of UTC. | `core/forms/date-value.ts:52` | [R2] |
| 20 | **A bad locale code throws.** `'en_US'` and `''` raise `RangeError`. | `localization/locale.ts:533` | [R2] |
| 21 | **`firstDayOfWeek` on a picker is ignored in its popup** when a global value exists. | `core/services/momentra-settings.ts` | [R] |
| 22 | **A parse error survives an external `[(value)]` write.** The field shows a valid date and still says it is invalid. | `inputs/shared/text-control.ts:110` | [R] |
| 23 | **Stepping back an hour sticks** on the spring clock-change day. | `inputs/shared/text-control.ts:318` | [R], formula only |
| 24 | **Popups stay put when an inner panel scrolls.** CDK only hears document scroll and registered `cdkScrollable`s. | all picker templates | [C] |
| 25 | **`hourFormat="24"` does not compile**, though the docs and JSDoc show it. Bare `showSeconds` fails too. | `docs/localization.md:105`, `time-picker.component.ts:29` | [R] |

### Accessibility and UX

**Status, 2026-12-17:** all nine were reproduced and are fixed, each with a test. The table describes the library before those fixes. The two items below the table are still open.

| Problem | Evidence |
| --- | --- |
| **The contrast check in CI tests old colours.** `scripts/check-contrast.mjs` hard-codes `#3b5bdb`; the tokens use `#4c5bd4`. "All contrast checks passed" says nothing about the shipped palette. Parse `_tokens.scss` instead. | [R2] |
| **The field border is too faint**: 1.41:1 in light and 1.39:1 in dark. WCAG 1.4.11 asks for 3:1 where the border identifies the field. | [R2] |
| The focus halo on header and footer buttons is 1.60:1 in light and 2.01:1 in dark, and is their only focus cue. | [R] |
| Range ends are rounded on the wrong side in right-to-left layouts (`theming/_calendar-grid.scss:180`). | [R] |
| Header arrows lose focus to `<body>` when they reach `min` or `max`. Use `aria-disabled`. | [R] |
| The infinite calendar is cut off at 320px (WCAG 1.4.10). | [C] |
| Range inputs ignore `↑`/`↓`, and both become invalid when only one is wrong. | [C] |
| Month, year and decade pickers drop `ariaLabelledby`. | [R] |
| Smooth scrolling in the infinite calendar ignores `prefers-reduced-motion`. | [C] |

Still open from earlier work: a full screen-reader pass (NVDA was only automated; VoiceOver and TalkBack were not tried), and native review of the French, German, Italian and Portuguese strings.

### Performance

Production build, gzipped, measured against an app that uses only Angular and reactive forms (48.4 KB):

| Added to the app | Extra size |
| --- | --- |
| CDK overlay and a11y alone, for reference | 22.9 KB |
| `mtr-date-input` | 24.6 KB |
| `mtr-calendar` | 24.1 KB |
| `mtr-date-picker` | 51.7 KB (includes CDK) |
| `mtr-date-range-picker` | 53.7 KB (includes CDK) |
| Eight main components together | 69.4 KB |

Tree-shaking works. Two things add weight: every component carries its own copy of the theme tokens (the primary colour is declared 90 times in the bundle), and all six language packs are always included.

The infinite calendar starts with 1,096 day buttons [R2], never recycles them, and made 1,351 `disabledDates` calls for one arrow key [R]. It needs memoised months and virtual scrolling.

## 3. Developer experience

**Status, 2026-12-22:** the documentation errors are corrected. The API points are settled: `DateValueFormat` is exported, the changelog no longer announces helpers that are internal, `createLocale` accepts partial strings, `DateAdapter.invalid()` stays because an adapter can return a sentinel (`core/adapters/sentinel-adapter.spec.ts` proves it), and `CalendarDate.month` and the current names stay as they are. CI runs `verify:package`, also on Angular 22.0.0, and a release needs the browser tests. Still open: compiling the code blocks of the Markdown docs, a `Temporal` adapter, and the feature gaps.

**Fix now, because people copy these:**

- The README range example sets `[min]="today"` with past presets, so "Last 7 days" and "Last 30 days" are always disabled (`examples/date-range-with-presets.ts:24`).
- The Portuguese locale example replaces bundled Portuguese strings with English (`docs/localization.md:76`).
- Install text contradicts itself. `README.md:16` says beta.1 is on `latest`; `README.md:51` says `latest` is alpha.1. npm has `latest` = beta.0 and `next` = beta.1.
- `README.md:197` says no assistive technology was tried; the changelog describes an automated NVDA run.
- `docs/architecture.md:61` describes a forms limitation that PR #7 removed.

**API to settle before the freeze:**

- `DateValueFormat` is used by public inputs but is not exported. The changelog announces `readDateValue`, `writeDateValue`, `canTypeMoreDigits` and `globalDateTimePattern`, and none is exported.
- Every field of `MomentraLabels` and `MomentraValidationMessages` is required, so each new string breaks apps that supply a full object. Make them partial.
- `DateAdapter` needs an in-band invalid date. `Temporal` has none. Consider `create(): TDate | null` and an options object for `parse`.
- `CalendarDate.month` is zero-based; `Temporal` and ISO are one-based.
- Names mix three styles: `Mtr*`, `Momentra*` and bare (`CalendarComponent`, `Bound`).

**`Temporal`:** stable Chrome (144+), Firefox (139+) and Node 26 have it; stable Safari did not in the sources found. Plan an adapter, but keep `Date` as the default.

**Tooling:**

- Run `verify:package` in CI; today no workflow does.
- Run the end-to-end tests before a release.
- Test the lowest supported Angular, 22.0. Only the locked 22.3 is tested.
- Compile the code blocks in the Markdown docs.

**Feature gaps, by priority:**

| Feature | Seen in | Priority |
| --- | --- | --- |
| Week numbers | MUI X, react-day-picker, PrimeNG | High |
| Test harnesses | Angular Material | High |
| Month-change event on pickers, to load availability | Only on `mtr-calendar` today | High |
| Classes or markers per day without a template | Material, VueDatePicker | Medium |
| Segmented or masked input | React Aria | Medium |
| Custom header and footer | Material, PrimeNG, VueDatePicker | Medium |
| Date-time range, week and quarter selection | MUI X, VueDatePicker | Medium |
| Shortcuts on single-date pickers | MUI X | Medium |
| `ng add` and migration schematics | Common in Angular libraries | Medium |
| Non-Gregorian calendars | React Aria, MUI X | Low |

## 4. AI agents

What works: `llms.txt` and `llms-full.txt` ship inside the npm package, so they match the installed version. `llms-full.txt` is 81 KB. Dev warnings say how to fix the problem.

| Improvement | Why | Priority |
| --- | --- | --- |
| Correct the docs errors above | `llms-full.txt` concatenates them, so agents repeat code that does not compile | High |
| Point to `types/momentra-angular.d.ts` in `llms.txt` | It holds the full typed API with JSDoc, and nothing mentions it | High |
| Generate `api.json` from the types | Agents and the docs tables then share one checked source | High |
| Add to `llms.txt`: `valueFormat`, `mtr*` error keys, the `{ start, end }` value, `touchUi`, `@next` | Common places to guess wrong | Medium |
| Link versioned docs | Links go to GitHub `main`. The AI page says the site shows the latest release, but it deploys on every push to `main` | Medium |
| Ship an installable skill or rules file, then an MCP server over `api.json` | MUI X and PrimeNG already offer MCP | Medium |
| Documented test hooks and harnesses | Agents otherwise select on internal classes that the docs forbid | Medium |

## 5. Porting to React and Vue

### What can be reused

| Part | Lines | Reuse |
| --- | --- | --- |
| Adapters, engines, formatting, parsing, locales, validation | about 3,100 of 7,800 non-test TypeScript (40%) | Nearly unchanged. Replace two type imports: `ValidationErrors` and the CDK position type |
| Styles | 1,400 SCSS | Mostly reusable; replace `:host` and Angular's style scoping |
| Core tests and the adapter contract | – | Reusable |
| Playwright tests | – | Reusable if every framework serves the same demo pages |
| Components, forms, popups | about 4,700 TypeScript and 900 HTML | Rewrite per framework |

Both date adapters import from `@momentra/angular` today, so even they pull Angular in until a core package exists.

### Options

| Option | For | Against | Verdict |
| --- | --- | --- | --- |
| **A. `@momentra/core` plus native components per framework** | Idiomatic APIs, SSR, small | Three UI layers to maintain | **Recommended** |
| B. Full state machines, as in Zag.js | Least UI code per framework | Rewrites the working Angular version | Borrow the idea for paging, selection and typing only |
| C. Angular Elements (web components) | Fastest | Ships Angular to React and Vue apps; weak SSR, forms and typed slots | No |
| D. Do not port; improve Angular | Full focus | No new audience | Sensible if nobody is asking for a port |

### What changes per framework

| Concern | Angular today | React | Vue |
| --- | --- | --- | --- |
| Value | `model()` and CVA | Controlled and uncontrolled: `value`, `defaultValue`, `onChange` | `defineModel` (3.4+), several per component |
| Form libraries | One base class | React Hook Form adapter, native `name` and hidden input | VeeValidate adapter, native `name` and hidden input |
| Global settings | DI and signals | Context | `provide` / `inject` |
| Popup | CDK overlay | `@floating-ui/react`, which includes focus and dismiss handling | `@floating-ui/vue` for position and `Teleport`; plan your own dismiss and focus trap |
| Custom day cells | `TemplateRef` | `renderCell` | Scoped slot |
| Stable ids with SSR | Module counter | `useId` | `useId` (3.5+) |
| Main risk | – | Caret position and held-back text in controlled inputs, effects running twice in Strict Mode | Reactive proxies wrapping `Date` and Luxon objects: use `shallowRef` |

Rule 10 in `AGENTS.md` bans new runtime dependencies. Floating UI would need an exception for the new packages.

### Effort

Size by piece (S, M, L):

| Piece | React | Vue |
| --- | --- | --- |
| Settings, theme, field shell, cells, month/year/decade pickers | S | S |
| Form control and text field behaviour | L | M |
| Popup behaviour | L | L |
| Calendar, multiview, time selector | M | M |
| Infinite calendar | L | L |
| Date, time and date-time pickers | M | M |
| Range picker | L | L |

If Claude does the work, rough estimates of working time, including tests and builds:

| Phase | Time |
| --- | --- |
| 1. P0 fixes with regression tests | 1–1.5 h |
| 2. Extract `@momentra/core`; move paging, selection and typing into plain reducers | 1–2 h |
| 3. Vue package | 2–3 h |
| 4. React package | 2–4 h |
| 5. Docs, examples, CI and release for both | 1–2 h |

These leave out your reviews, real screen-reader and device testing, and beta feedback. Those will decide the calendar time. The lasting cost is maintenance: each feature then lands in three UI layers.

### Order

1. Fix P0 and settle the API. Release 1.0.
2. Extract the core inside this repository with npm workspaces. Angular stays the only consumer until its tests pass unchanged.
3. Port a thin slice first: calendar, date input and date picker. Leave out the infinite calendar.
4. **Start with Vue.** Its refs, computed values, scoped slots and `v-model` map closely onto the current signals, so it tests the core at lower cost. Start with React instead if that is where your users are.
5. Share one end-to-end suite across the three demo apps.

Before investing in React, decide what makes Momentra different there. React Aria already offers segmented fields, several calendar systems and time zones; react-day-picker and MUI X are established. Momentra's strongest points are the adapter contract, strict parsing and ready-made styles in one small package.

## 6. Not covered

Real screen readers, physical phones, Windows High Contrast on a real system, and a security review. Competitor features were checked in current docs, except Material schematics and PrimeNG/Material month events, which are from memory.
