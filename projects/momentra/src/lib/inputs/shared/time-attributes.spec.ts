import { Component } from '@angular/core';
import { createHost } from '../../testing/test-helpers';
import { DateTimeInputComponent } from '../datetime-input/datetime-input.component';
import { DateTimePickerComponent } from '../datetime-picker/datetime-picker.component';
import { TimePickerComponent } from '../time-picker/time-picker.component';

/**
 * `hourFormat` and `showSeconds` written as plain attributes, as the docs show them. This file is
 * compiled with strict templates, so it does not build if the inputs stop accepting them.
 */
@Component({
  imports: [TimePickerComponent, DateTimePickerComponent, DateTimeInputComponent],
  template: `
    <mtr-time-picker hourFormat="24" showSeconds [value]="at" />
    <mtr-datetime-picker dateFormat="yyyy-MM-dd" hourFormat="24" showSeconds [value]="at" />
    <mtr-datetime-input dateFormat="yyyy-MM-dd" hourFormat="24" showSeconds [value]="at" />

    <mtr-time-picker locale="de-DE" hourFormat="12" showSeconds="false" [value]="at" />
    <mtr-datetime-picker locale="de-DE" hourFormat="12" [value]="at" />
    <mtr-datetime-input locale="de-DE" hourFormat="12" [value]="at" />

    <mtr-time-picker [hourFormat]="24" [showSeconds]="true" [value]="at" />
    <mtr-time-picker [hourFormat]="null" [showSeconds]="null" [value]="at" />
  `,
})
class Host {
  at = new Date(2026, 10, 28, 14, 5, 9);
}

describe('hourFormat and showSeconds', () => {
  it('work as plain attributes and as bindings', async () => {
    const fixture = await createHost(Host);
    const inputs = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input');
    expect(Array.from(inputs, (input) => input.value)).toEqual([
      '14:05:09',
      '2026-11-28 14:05:09',
      '2026-11-28 14:05:09',
      '02:05 PM',
      '28.11.2026 02:05 PM',
      '28.11.2026 02:05 PM',
      '14:05:09',
      '02:05 PM', // null: the locale's own clock
    ]);
  });
});
