import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { DatePickerComponent } from '../../inputs/date-picker/date-picker.component';
import { DateRangePickerComponent } from '../../ranges/date-range-picker/date-range-picker.component';
import type { DateRange } from '../models/date-range';
import { MomentraValidators } from '../validators/momentra-validators';
import { createHost, settle } from '../../testing/test-helpers';

/**
 * `MomentraValidators` attached to the form control use the same `mtr*` error keys as the
 * component's own rules. When the component has no matching rule (`[max]`, …) those errors must
 * still be shown and mark the field invalid.
 */

const maxDate = new Date(2026, 0, 10);
const day = new Date(2026, 0, 5);

@Component({
  imports: [DatePickerComponent, DateRangePickerComponent, ReactiveFormsModule],
  template: `
    <mtr-date-picker id="picker" [formControl]="picker" />
    <mtr-date-range-picker id="range" [formControl]="range" />
  `,
})
class Host {
  picker = new FormControl<Date | null>(new Date(2026, 0, 20), MomentraValidators.maxDate(() => maxDate));
  range = new FormControl<DateRange<Date> | null>(
    { start: day, end: day },
    MomentraValidators.dateRange({ required: true, minLength: 2 }),
  );
}

const host = (el: HTMLElement, id: string) => el.querySelector<HTMLElement>(`#${id}`)!;

describe('MomentraValidators on the bound form control', () => {
  it('shows a maxDate error from the control on a picker without [max]', async () => {
    const fixture = await createHost(Host);
    fixture.componentInstance.picker.markAsTouched();
    await settle(fixture);
    const el = host(fixture.nativeElement as HTMLElement, 'picker');

    expect(el.querySelector('.mtr-errors')!.textContent).toContain('on or before');
    expect(el.querySelector('input')!.getAttribute('aria-invalid')).toBe('true');
  });

  it('shows a dateRange minLength error from the control on the range picker', async () => {
    const fixture = await createHost(Host);
    fixture.componentInstance.range.markAsTouched();
    await settle(fixture);
    const el = host(fixture.nativeElement as HTMLElement, 'range');

    expect(el.querySelector('.mtr-errors')!.textContent).toContain('at least 2 days');
    expect(el.querySelector('input')!.getAttribute('aria-invalid')).toBe('true');
  });
});
