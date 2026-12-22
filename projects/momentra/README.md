# @momentra/angular

**Momentra — The Angular Date & Time Toolkit.** Accessible, themeable date pickers, calendars, time pickers, date-time pickers and date range components for Angular, with Angular Forms integration and pluggable date adapters (native `Date`, date-fns, Luxon).

**[Documentation and live demos](https://oscarandrespabonestrella.github.io/momentra/)** · [GitHub](https://github.com/oscarandrespabonestrella/momentra)

```bash
npm install @momentra/angular@next @angular/cdk
```

```ts
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePickerComponent } from '@momentra/angular';

@Component({
  selector: 'app-example',
  imports: [FormsModule, DatePickerComponent],
  template: `<mtr-date-picker [(ngModel)]="selectedDate" placeholder="Choose a date" ariaLabel="Date" />`,
})
export class ExampleComponent {
  selectedDate: Date | null = null;
}
```

Components: `mtr-date-input`, `mtr-datetime-input`, `mtr-date-picker` (also as a month or year picker), `mtr-time-picker`, `mtr-datetime-picker`, `mtr-calendar`, `mtr-month-picker`, `mtr-year-picker`, `mtr-decade-picker`, `mtr-date-range-picker` (two-month popup), `mtr-multiview-calendar`, `mtr-infinite-calendar`. Configure globally with `provideMomentra({ locale, firstDayOfWeek, theme, … })`.

Optional entry points: `@momentra/angular/date-fns` and `@momentra/angular/luxon` (install `date-fns` / `luxon` only if you use them).

Peer dependencies: `@angular/core`, `@angular/common`, `@angular/forms`, `@angular/cdk` (`^22.0.0`).

Status: beta (1.0.0-beta.2), on the `next` dist-tag; without a tag, npm can install an older pre-release. The public API is frozen until 1.0.0. Tested in jsdom, in Chromium, Firefox and WebKit through Playwright, and with server-side rendering and hydration, and with NVDA through an automated run; not yet by a person with a screen reader.

- [Documentation site](https://oscarandrespabonestrella.github.io/momentra/) with live demos of every component
- [Repository and full README](https://github.com/oscarandrespabonestrella/momentra#readme), including known limitations
- [Component APIs](https://github.com/oscarandrespabonestrella/momentra/blob/main/docs/components.md) · [Styling and themes](https://github.com/oscarandrespabonestrella/momentra/blob/main/docs/styling-and-themes.md) · [Examples](https://github.com/oscarandrespabonestrella/momentra/tree/main/examples)
- [Changelog](https://github.com/oscarandrespabonestrella/momentra/blob/main/CHANGELOG.md) · [Issues](https://github.com/oscarandrespabonestrella/momentra/issues)

**For AI coding agents:** this package ships `llms.txt` (summary) and `llms-full.txt` (complete docs) next to this README in `node_modules/@momentra/angular/`.

License: MIT
