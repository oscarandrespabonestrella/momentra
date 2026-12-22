# Momentra — The Angular Date & Time Toolkit

[![CI](https://github.com/oscarandrespabonestrella/momentra/actions/workflows/ci.yml/badge.svg)](https://github.com/oscarandrespabonestrella/momentra/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@momentra/angular/next?label=npm%40next&color=cb3837)](https://www.npmjs.com/package/@momentra/angular)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Docs](https://img.shields.io/badge/docs-live%20demos-4C5BD4)](https://oscarandrespabonestrella.github.io/momentra/)

**[Documentation and live demos](https://oscarandrespabonestrella.github.io/momentra/)** · **[npm package](https://www.npmjs.com/package/@momentra/angular)**

Momentra is a modern, extensible Angular date and time component library providing beautiful, accessible, and highly configurable date pickers, calendars, time pickers, date-time pickers, and date range components.

- **Package:** `@momentra/angular` · **Selector prefix:** `mtr` · **Angular:** 22 (standalone components, signals, OnPush)
- **No UI framework dependency.** Momentra owns its components and styling. It needs only Angular and the Angular CDK (overlay and a11y utilities).
- **Bring your own date library.** The core talks to a `DateAdapter<TDate>`; native `Date` is the default, with optional date-fns and Luxon adapters in separate entry points.

> **Status: 1.0.0-beta.1, beta** (`npm i @momentra/angular@next`). The public API is frozen until 1.0.0, except for breaking changes needed to fix bugs, each listed in the [changelog](CHANGELOG.md). The library is feature-complete for the scope listed below, is covered by an automated test suite, and installs and builds from npm in a fresh Angular app. It is tested in jsdom and, through Playwright smoke tests, in Chromium, Firefox and WebKit (desktop and emulated phones), and with NVDA through an automated run, but no person has tested it with a screen reader yet — see [Known limitations](#known-limitations) before using it in production.

## Features

| Component | Selector | What it does |
| --- | --- | --- |
| `DateInputComponent` | `<mtr-date-input>` | Text input: configurable format, several accepted input formats, validation, clear button, arrow-key stepping |
| `DateTimeInputComponent` | `<mtr-datetime-input>` | Text input for a date and time |
| `DatePickerComponent` | `<mtr-date-picker>` | Date input + calendar popup, min/max, disabled dates, Today/Clear, custom day templates; month or year mode, Cancel/Set buttons, open on focus, touch bottom sheet |
| `TimePickerComponent` | `<mtr-time-picker>` | Hour/minute/(second)/AM-PM lists, 12/24-hour clock, intervals, min/max time |
| `DateTimePickerComponent` | `<mtr-datetime-picker>` | Calendar and time lists in one popup, separate date/time formats |
| `CalendarComponent` | `<mtr-calendar>` | Day, month, year and decade views, keyboard navigation, custom cell templates |
| `MonthPickerComponent` | `<mtr-month-picker>` | Select a month |
| `YearPickerComponent` | `<mtr-year-picker>` | Select a year |
| `DecadePickerComponent` | `<mtr-decade-picker>` | Select a decade |
| `DateRangePickerComponent` | `<mtr-date-range-picker>` | Start/end in a two-month popup, live highlighting, presets, min/max length, no disabled days inside (opt-in), incomplete ranges |
| `MultiviewCalendarComponent` | `<mtr-multiview-calendar>` | Several months side by side; single, multiple or range selection |
| `InfiniteCalendarComponent` | `<mtr-infinite-calendar>` | Vertically scrolling months with a month rail |

Across the library:

- **Angular Forms**: every input is a `ControlValueAccessor` *and* a `Validator`; works with `formControl`, `formControlName` and `ngModel`; honours disabled/touched/dirty state.
- **Validation**: `MomentraValidators` (`minDate`, `maxDate`, `dateRange`, `minTime`, `minRangeLength`, …) plus rules the components apply on their own, with localizable messages.
- **Localization**: locales for any `Intl` tag, UI strings for English, Spanish, French, German, Italian and Portuguese (the last four are drafts), more languages through `provideMomentra({ uiStrings })`, runtime locale switching, per-component overrides.
- **Right-to-left**: mirrored keyboard, popups and layout under `dir="rtl"`.
- **Theming**: light, dark and `auto` themes driven by documented `--mtr-*` CSS custom properties.
- **Accessibility**: ARIA grid/listbox/dialog patterns (text field + dialog toggle), roving tabindex, focus trap and focus return, live regions, checked with axe-core in the test suite.
- **Time-zone safe**: calendar dates never pass through UTC; see [Dates and time zones](docs/dates-and-time-zones.md).

## Installation

```bash
npm install @momentra/angular@next @angular/cdk
```

Momentra is in beta: `@next` installs the newest version. Without a tag, npm installs the `latest` dist-tag, which can be an older pre-release until 1.0.0 is out.

Peer dependencies: `@angular/core`, `@angular/common`, `@angular/forms` and `@angular/cdk` (all `^22.0.0`). `date-fns` and `luxon` are **optional** peers, needed only if you import `@momentra/angular/date-fns` or `@momentra/angular/luxon`.

## Quick start

```ts
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePickerComponent } from '@momentra/angular';

@Component({
  selector: 'app-basic-date-picker',
  imports: [FormsModule, DatePickerComponent],
  template: `
    <mtr-date-picker [(ngModel)]="selectedDate" placeholder="Choose a date" ariaLabel="Delivery date" />
    <p>Selected: {{ selectedDate?.toDateString() ?? 'nothing' }}</p>
  `,
})
export class BasicDatePickerExample {
  selectedDate: Date | null = null;
}
```

Reactive forms, with validators (`examples/reactive-form.ts`):

```ts
readonly form = new FormGroup({
  birthday: new FormControl<Date | null>(null, [Validators.required, MomentraValidators.maxDate(() => new Date())]),
  dueDate: new FormControl<Date | null>(null, MomentraValidators.minDate(() => new Date())),
  startTime: new FormControl<Date | null>(null),
  appointment: new FormControl<Date | null>(null, Validators.required),
});
```

```html
<mtr-date-input inputId="birthday" formControlName="birthday" format="dd/MM/yyyy" />
<mtr-date-picker ariaLabel="Due date" formControlName="dueDate" [min]="today" />
<mtr-time-picker ariaLabel="Start time" formControlName="startTime" [hourFormat]="24" [minuteStep]="15" />
<mtr-datetime-picker ariaLabel="Appointment" formControlName="appointment" [minuteStep]="30" />
```

A date range with presets (`examples/date-range-with-presets.ts`):

```html
<mtr-date-range-picker ariaLabel="Report period" [formControl]="period" [presets]="presets"
                       [minRangeLength]="2" [maxRangeLength]="31" />
```

> Give every control an accessible name: either a visible `<label for>` pointing at `inputId`, or `ariaLabel` / `ariaLabelledby`.

All examples in [`examples/`](examples) are compiled with the Angular compiler in strict mode (`npm run examples:check`).

## Configuration

```ts
import { provideMomentra } from '@momentra/angular';

bootstrapApplication(App, {
  providers: [
    provideMomentra({
      locale: 'es-ES',      // any Intl tag, 'en-US' (default), 'es-ES', or a registered/custom locale
      firstDayOfWeek: 1,    // 0 = Sunday … 6 = Saturday; defaults to the locale's
      theme: 'auto',        // 'light' | 'dark' | 'auto'
      dateFormat: 'dd/MM/yyyy',
    }),
  ],
});
```

Every option, and how components override them, is in [Component APIs](docs/components.md#global-configuration). Configuration is immutable and provided through Angular DI; there is no global mutable state.

## Theming

Components read `--mtr-*` CSS custom properties with light/dark defaults:

```css
:root {
  --mtr-primary: #0f766e;
  --mtr-radius: 12px;
}
```

Set theme variables on `:root` (or `body`), because popups render in the CDK overlay container. See [Styling and themes](docs/styling-and-themes.md).

## Date adapters

```ts
import { provideMomentraLuxon } from '@momentra/angular/luxon';

providers: [provideMomentraLuxon({ locale: 'es-ES' }, { zone: 'Europe/Madrid' })];
```

See [Date adapters](docs/date-adapters.md) for the native, date-fns and Luxon adapters and for writing your own.

## Documentation

The [docs site](https://oscarandrespabonestrella.github.io/momentra/) has a live demo and API table for every component. The guides below are the same material as Markdown:

- [Architecture](docs/architecture.md)
- [Date adapters](docs/date-adapters.md)
- [Dates and time zones](docs/dates-and-time-zones.md)
- [Component APIs](docs/components.md) — inputs, outputs, methods
- [Validation](docs/validation.md)
- [Localization](docs/localization.md)
- [Styling and themes](docs/styling-and-themes.md)
- [Accessibility](docs/accessibility.md)
- [Contributing](CONTRIBUTING.md) · [Release and publishing](docs/release-and-publishing.md) · [Changelog](CHANGELOG.md)

## Browser compatibility

Momentra targets the evergreen browsers supported by Angular 22 (current Chrome, Edge, Firefox and Safari). Its styles use CSS custom properties, `:focus-visible`, `color-mix()`, `prefers-color-scheme` and `forced-colors` media queries. The unit tests run in jsdom; Playwright smoke tests (`npm run e2e`) cover keyboard, focus, popups, RTL, the touch bottom sheet and axe colour contrast in Chromium, Firefox and WebKit.

Server-side rendering: every component renders with `@angular/platform-server` and hydrates with `provideClientHydration()`. CI checks this on the built package (`npm run check:ssr`).

## Development

```bash
npm install
npm test                # unit tests (Vitest, jsdom)
npm run test:tz         # unit tests in 9 time zones
npm run examples:check  # compile the examples with the Angular compiler (strict templates)
npm run build           # production library build -> dist/momentra
npm run verify:package  # build, npm pack, install into a fresh Angular app, build that app
npm run check           # tests + examples + build
```

Workspace layout:

```text
projects/momentra/src/lib/   core/ inputs/ calendar/ ranges/ formatting/ localization/ theming/ testing/
projects/momentra/date-fns/  optional date-fns entry point (momentra/date-fns)
projects/momentra/luxon/     optional Luxon entry point (momentra/luxon)
docs/  examples/  scripts/
```

## Release

1. Bump `version` in `projects/momentra/package.json` and update [CHANGELOG.md](CHANGELOG.md).
2. Merge to `main`, then tag it: `git tag vX.Y.Z && git push origin vX.Y.Z`.
3. Run the **Release** workflow from the tag: `gh workflow run release.yml --ref vX.Y.Z`.

The workflow publishes with npm [trusted publishing](https://docs.npmjs.com/trusted-publishers) and provenance, no token needed. Versions with a pre-release suffix (`-alpha.1`) go to the `next` dist-tag; the rest go to `latest`. See [Release and publishing](docs/release-and-publishing.md), including the one-time first publish.

## Known limitations

- **Not yet tested by a person with a screen reader.** An automated NVDA run in Chrome and Firefox found four problems, all fixed in 1.0.0-beta.1. JAWS, VoiceOver and TalkBack have not been tried. axe-core, keyboard and ARIA checks run in jsdom and, through Playwright, in Chromium, Firefox and WebKit.
- The French, German, Italian and Portuguese UI strings are drafts pending native-speaker review.
- While the end of a range is being chosen, days that would break `minRangeLength`/`maxRangeLength` are disabled; to restart with a later day, clear the range or edit the start input.
- Popups render in the CDK overlay container, so theme variables must be set on `:root`/`body`, not on an arbitrary ancestor.
- Multiple-date selection is inline only (`mtr-multiview-calendar`). The future-ready features (fiscal/holiday calendars, week selection, recurring selections, business-day calculations) are **not implemented**; see [Architecture](docs/architecture.md#extension-points) for what the design already supports.
- Locale-aware parsing works through the locale's patterns and names; it does not guess formats and does not parse free-form text ("next friday").

## License

MIT — see [LICENSE](LICENSE).
