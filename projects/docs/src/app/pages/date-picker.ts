import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePickerComponent } from '@momentra/angular';
import { Api, COMMON } from '../api';
import { Demo } from '../demo';

@Component({
  imports: [FormsModule, DatePickerComponent, Demo, Api],
  template: `
    <h1>DatePicker</h1>
    <p>Date input plus calendar popup. <code>Alt+↓</code> opens, <code>Escape</code> closes.</p>

    <h2>Basic</h2>
    <doc-demo [code]="basic">
      <mtr-date-picker ariaLabel="Date" [(value)]="value" />
      <span output>Value: {{ value() ?? 'null' }}</span>
    </doc-demo>

    <h2>Options</h2>
    <doc-demo [code]="options">
      <mtr-date-picker ariaLabel="Configurable" [(value)]="value" [showToday]="today" [closeOnSelect]="close" [disabled]="disabled" [readonly]="readonly" [showClear]="clear" />
      <div options>
        <label class="opt"><input type="checkbox" [(ngModel)]="today" /> showToday</label>
        <label class="opt"><input type="checkbox" [(ngModel)]="close" /> closeOnSelect</label>
        <label class="opt"><input type="checkbox" [(ngModel)]="clear" /> showClear</label>
        <label class="opt"><input type="checkbox" [(ngModel)]="disabled" /> disabled</label>
        <label class="opt"><input type="checkbox" [(ngModel)]="readonly" /> readonly</label>
      </div>
    </doc-demo>

    <h2>Disabled dates (weekends) and bounds</h2>
    <doc-demo [code]="disabledCode">
      <mtr-date-picker ariaLabel="Weekdays this month" [min]="monthStart" [max]="monthEnd" [disabledDates]="weekends" />
    </doc-demo>

    <h2>Custom cell template</h2>
    <doc-demo [code]="cellCode">
      <mtr-date-picker ariaLabel="With markers" [cellTemplate]="cell" />
      <ng-template #cell let-ctx>
        <span [title]="ctx.$implicit.ariaLabel">{{ ctx.$implicit.label }}{{ ctx.$implicit.date.getDate() === 15 ? '★' : '' }}</span>
      </ng-template>
    </doc-demo>

    <h2>Month and year pickers</h2>
    <p><code>selectionView</code> makes the picker select a month or a year: the text drops the day from the locale's pattern, the calendar opens on months or years, and the value is the first day of the period. <code>startView</code> opens a day picker on a coarser view.</p>
    <doc-demo [code]="periodCode">
      <mtr-date-picker ariaLabel="Card expiry" selectionView="month" [(value)]="month" />
      <mtr-date-picker ariaLabel="Year" selectionView="year" />
      <mtr-date-picker ariaLabel="Birth date" startView="decade" />
      <span output>Month value: {{ month() ?? 'null' }}</span>
    </doc-demo>

    <h2>Cancel and Set</h2>
    <p>With <code>showActions</code> a picked day stays pending until <em>Set</em>; <em>Cancel</em>, <code>Escape</code> or a click outside discard it.</p>
    <doc-demo [code]="actionsCode">
      <mtr-date-picker ariaLabel="With actions" showActions [(value)]="confirmed" />
      <span output>Value: {{ confirmed() ?? 'null' }}</span>
    </doc-demo>

    <h2>Touch mode</h2>
    <p><code>touchUi</code> shows the popup as a bottom sheet over a backdrop, with larger cells. <code>touchUi="auto"</code> does so only on small touch screens.</p>
    <doc-demo [code]="touchCode">
      <mtr-date-picker ariaLabel="Bottom sheet" touchUi />
      <mtr-date-picker ariaLabel="Adaptive" touchUi="auto" />
    </doc-demo>

    <h2>Open on focus or click</h2>
    <p><code>openOn="focus"</code> opens the popup when the field gets focus, <code>openOn="click"</code> when it is clicked. Focus stays in the field so you can keep typing; <code>Alt+↓</code> moves it into the calendar, <code>Alt+↑</code> or <code>Escape</code> closes.</p>
    <doc-demo [code]="openOnCode">
      <mtr-date-picker ariaLabel="Opens on focus" openOn="focus" />
      <mtr-date-picker ariaLabel="Opens on click" openOn="click" />
    </doc-demo>

    <h2>Open state and events</h2>
    <doc-demo [code]="eventsCode">
      <mtr-date-picker ariaLabel="Events" [(open)]="open" (opened)="log('opened')" (closed)="log('closed')" />
      <div output>open = {{ open() }} · last event: {{ last() }}</div>
    </doc-demo>

    <h2>API</h2>
    <doc-api [rows]="api" />
  `,
})
export class DatePickerPage {
  readonly value = signal<Date | null>(null);
  readonly open = signal(false);
  readonly month = signal<Date | null>(null);
  readonly confirmed = signal<Date | null>(null);
  readonly last = signal('—');
  today = true; close = true; clear = true; disabled = false; readonly = false;
  readonly monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  readonly monthEnd = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0);
  readonly weekends = (d: Date) => d.getDay() === 0 || d.getDay() === 6;
  log(e: string): void { this.last.set(e); }

  readonly basic = `<mtr-date-picker ariaLabel="Date" [(value)]="value" />`;
  readonly options = `<mtr-date-picker [showToday]="..." [closeOnSelect]="..." [showClear]="..." [disabled]="..." [readonly]="..." />`;
  readonly disabledCode = `<mtr-date-picker [min]="start" [max]="end" [disabledDates]="d => d.getDay() % 6 === 0" />`;
  readonly cellCode = `<mtr-date-picker [cellTemplate]="cell" />
<ng-template #cell let-ctx>{{ ctx.$implicit.label }}</ng-template>`;
  readonly periodCode = `<mtr-date-picker selectionView="month" [(value)]="month" />
<mtr-date-picker selectionView="year" />
<mtr-date-picker startView="decade" />`;
  readonly actionsCode = `<mtr-date-picker showActions [(value)]="date" />`;
  readonly touchCode = `<mtr-date-picker touchUi />
<mtr-date-picker touchUi="auto" />`;
  readonly openOnCode = `<mtr-date-picker openOn="focus" />
<mtr-date-picker openOn="click" />`;
  readonly eventsCode = `<mtr-date-picker [(open)]="open" (opened)="..." (closed)="..." />`;
  readonly api = [
    ['value (model)', 'TDate | null', 'Selected date.'],
    ['open (model)', 'boolean', 'Popup state.'],
    ['openOn', "'toggle' | 'click' | 'focus'", 'What else opens the popup: nothing (default), a click on the field, or focus. Focus stays in the field.'],
    ['format / placeholder', 'string', 'As in DateInput.'],
    ['min / max', 'TDate', 'Bounds.'],
    ['disabledDates', '(d) => boolean | TDate[]', 'Unselectable days.'],
    ['showToday / closeOnSelect / showClear', 'boolean', 'Behaviour toggles (default true).'],
    ['showYearNavigation', 'boolean', 'Previous/next year buttons in the calendar header (default global false).'],
    ['initialDate', 'TDate', 'Month shown when empty.'],
    ['selectionView', "'day' | 'month' | 'year'", 'Month or year picker; the value is the first day of the period, min/max checked per period.'],
    ['touchUi', "boolean | 'auto'", 'Bottom sheet over a backdrop; auto: small touch screens.'],
    ['showActions', 'boolean', 'Cancel / Set buttons; picks stay pending until Set.'],
    ['startView', "'day' | 'month' | 'year' | 'decade'", 'View the popup opens in (default: the selection view).'],
    ['cellTemplate', 'TemplateRef<MtrCellContext>', 'Custom day content.'],
    ['opened / closed', 'output', 'Popup events.'],
    ['openPopup() / closePopup(restoreFocus?) / focusInput() / focus() / blur()', 'methods', 'Programmatic control.'],
    ...COMMON,
  ];
}
