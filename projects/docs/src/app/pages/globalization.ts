import { Component, DestroyRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CalendarComponent, DatePickerComponent, MomentraSettings } from '@momentra/angular';
import { Demo } from '../demo';

@Component({
  imports: [FormsModule, RouterLink, CalendarComponent, DatePickerComponent, Demo],
  template: `
    <h1>Globalization</h1>
    <p>Month names, weekday names, formats and the first day of the week come from the locale. Themes and colours live in <a routerLink="/theming">Styling &amp; theming</a>.</p>

    <h2>Locale</h2>
    <doc-demo [code]="localeCode">
      <mtr-date-picker ariaLabel="Localised" [locale]="locale" [firstDayOfWeek]="locale === 'es-ES' ? 1 : undefined" />
      <div options>
        <label class="opt">locale
          <select [(ngModel)]="locale">
            @for (l of locales; track l) { <option [value]="l">{{ l }}</option> }
          </select></label>
      </div>
    </doc-demo>

    <h2>Formats and week start at runtime</h2>
    <p><code>MomentraSettings.dateFormat</code>, <code>timeFormat</code>, <code>dateTimeFormat</code> and <code>firstDayOfWeek</code> are signals. They start with the values passed to <code>provideMomentra()</code>. Setting one updates every component without its own input for that option, and <code>undefined</code> returns to the locale's value.</p>
    <doc-demo [code]="runtimeCode">
      <mtr-date-picker ariaLabel="Follows the global format" [(value)]="date" />
      <mtr-calendar ariaLabel="Follows the global first day" [(value)]="date" />
      <div options>
        <label class="opt">settings.dateFormat
          <select [ngModel]="settings.dateFormat() ?? ''" (ngModelChange)="settings.dateFormat.set($event || undefined)">
            <option value="">undefined (locale)</option>
            @for (f of formats; track f) { <option [value]="f">{{ f }}</option> }
          </select></label>
        <label class="opt">settings.firstDayOfWeek
          <select [ngModel]="settings.firstDayOfWeek() ?? ''" (ngModelChange)="settings.firstDayOfWeek.set($event === '' ? undefined : +$event)">
            <option value="">undefined (locale)</option>
            @for (d of days; track d.value) { <option [value]="d.value">{{ d.value }} ({{ d.name }})</option> }
          </select></label>
      </div>
    </doc-demo>
  `,
})
export class GlobalizationPage {
  protected readonly settings = inject(MomentraSettings);
  locale = 'en-US';
  date: Date | null = new Date();
  readonly locales = ['en-US', 'es-ES', 'fr-FR', 'de-DE', 'ja-JP'];
  readonly formats = ['yyyy-MM-dd', 'dd/MM/yyyy', 'dd.MM.yyyy', 'd MMM yyyy'];
  readonly days = [
    { value: 0, name: 'Sunday' },
    { value: 1, name: 'Monday' },
    { value: 6, name: 'Saturday' },
  ];
  readonly localeCode = `<mtr-date-picker [locale]="'es-ES'" />   // others via Intl, or provideMomentra({ locales: [createLocale(...)] })`;
  readonly runtimeCode = `import { MomentraSettings } from '@momentra/angular';

const settings = inject(MomentraSettings);
settings.dateFormat.set('yyyy-MM-dd');  // every component without a format input
settings.firstDayOfWeek.set(1);         // Monday
settings.dateFormat.set(undefined);     // back to the locale's pattern`;

  constructor() {
    // The demo changes app-wide settings; put them back when leaving the page.
    const dateFormat = this.settings.dateFormat();
    const firstDayOfWeek = this.settings.firstDayOfWeek();
    inject(DestroyRef).onDestroy(() => {
      this.settings.dateFormat.set(dateFormat);
      this.settings.firstDayOfWeek.set(firstDayOfWeek);
    });
  }
}
