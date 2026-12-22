import { Component, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  DateRangePickerComponent, NativeDateAdapter, createPreset, lastDaysRange, thisMonthRange, lastMonthRange,
  type DateRange, type DateRangePreset,
} from '@momentra/angular';
import { Api, COMMON } from '../api';
import { Demo } from '../demo';

const adapter = new NativeDateAdapter();

@Component({
  imports: [DateRangePickerComponent, ReactiveFormsModule, Demo, Api],
  template: `
    <h1>DateRange</h1>
    <p>Two inputs and one calendar. First click sets the start, second completes the range; hovering previews it.</p>

    <h2>Basic</h2>
    <doc-demo [code]="basic">
      <mtr-date-range-picker ariaLabel="Range" [(value)]="range" />
      <span output>{{ range().start?.toDateString() ?? '—' }} → {{ range().end?.toDateString() ?? '—' }}</span>
    </doc-demo>

    <h2>Presets and length limits (2–31 days)</h2>
    <doc-demo [code]="presetsCode">
      <mtr-date-range-picker ariaLabel="Report period" [presets]="presets" [minRangeLength]="2" [maxRangeLength]="31" />
    </doc-demo>

    <h2>Bounds</h2>
    <doc-demo [code]="bounds">
      <mtr-date-range-picker ariaLabel="Future only" [min]="today" [closeOnSelect]="false" />
    </doc-demo>

    <h2>No booked nights inside a stay</h2>
    <p>The highlighted days are booked. With <code>[allowDisabledInRange]="false"</code> a stay cannot cross them: after you pick a start, the calendar stops at the next booked day, and typed ranges that cross one are reported.</p>
    <doc-demo [code]="bookedCode">
      <mtr-date-range-picker ariaLabel="Stay" [disabledDates]="booked" [allowDisabledInRange]="false" [closeOnSelect]="false" />
    </doc-demo>

    <h2>Separate start and end controls</h2>
    <p>Bind a <code>FormGroup</code> with <code>start</code> and <code>end</code> controls instead of one control: each end gets its own value and validators. The picker's range errors are set on the group.</p>
    <doc-demo [code]="groupCode">
      <mtr-date-range-picker ariaLabel="Trip" [formGroup]="trip" />
      <span output>start: {{ trip.value.start?.toDateString() ?? '—' }} · end: {{ trip.value.end?.toDateString() ?? '—' }}</span>
    </doc-demo>

    <h2>API</h2>
    <doc-api [rows]="api" />
  `,
})
export class DateRangePage {
  readonly range = signal<DateRange<Date>>({ start: null, end: null });
  readonly today = new Date();
  readonly presets: DateRangePreset<Date>[] = [
    createPreset('Last 7 days', () => lastDaysRange(adapter, 7)),
    createPreset('Last 30 days', () => lastDaysRange(adapter, 30)),
    createPreset('This month', () => thisMonthRange(adapter)),
    createPreset('Last month', () => lastMonthRange(adapter)),
  ];
  readonly basic = `<mtr-date-range-picker [(value)]="range" />`;
  readonly presetsCode = `presets = [createPreset('Last 7 days', () => lastDaysRange(adapter, 7))];
<mtr-date-range-picker [presets]="presets" [minRangeLength]="2" [maxRangeLength]="31" />`;
  readonly bounds = `<mtr-date-range-picker [min]="today" [closeOnSelect]="false" />`;
  /** Two booked nights a few days from now, and one more a week later. */
  readonly booked = (d: Date) => [4, 5, 12].includes(Math.round((adapter.startOfDay(d).getTime() - adapter.today().getTime()) / 86_400_000));
  readonly bookedCode = `booked = (d: Date) => isBooked(d);
<mtr-date-range-picker [disabledDates]="booked" [allowDisabledInRange]="false" />`;
  readonly trip = new FormGroup({ start: new FormControl<Date | null>(null), end: new FormControl<Date | null>(null) });
  readonly groupCode = `trip = new FormGroup({ start: new FormControl<Date | null>(null), end: new FormControl<Date | null>(null) });
<mtr-date-range-picker [formGroup]="trip" />`;
  readonly api = [
    ['value (model)', 'DateRange<TDate>', '{ start, end }; may be incomplete (mtrRangeIncomplete).'],
    ['[formGroup] / formGroupName', 'FormGroup<{ start, end }>', 'Instead of one control: each end in its own control; range errors on the group.'],
    ['min / max', 'TDate', 'Bounds for both ends.'],
    ['minRangeLength / maxRangeLength', 'number', 'Days spanned, inclusive.'],
    ['disabledDates', '(d) => boolean | TDate[]', 'Days that cannot be a start or an end.'],
    ['allowDisabledInRange', 'boolean', 'Default true. With false, a range cannot contain a disabled day (mtrRangeIncludesDisabled).'],
    ['presets', 'DateRangePreset<TDate>[]', '{ label, range }; range may be a function.'],
    ['format / placeholder', 'string', 'For both inputs.'],
    ['cellTemplate / showToday / showClear / closeOnSelect / initialDate', '…', 'As elsewhere.'],
    ['open (model) / opened / closed', '…', 'Popup state.'],
    ['openOn', "'toggle' | 'click' | 'focus'", 'As on the date picker; both inputs.'],
    ['touchUi', "boolean | 'auto'", 'Bottom sheet over a backdrop (as on the date picker).'],
    ['openPopup() / closePopup() / focusStart() (focus()) / focusEnd() / blur()', 'methods', 'Programmatic control.'],
    ...COMMON,
  ];
}
