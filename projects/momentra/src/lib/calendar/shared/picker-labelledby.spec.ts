import { Component } from '@angular/core';
import { createHost } from '../../testing/test-helpers';
import { DecadePickerComponent } from '../decade-picker/decade-picker.component';
import { MonthPickerComponent } from '../month-picker/month-picker.component';
import { YearPickerComponent } from '../year-picker/year-picker.component';

@Component({
  imports: [MonthPickerComponent, YearPickerComponent, DecadePickerComponent],
  template: `
    <h2 id="period">Billing period</h2>
    <mtr-month-picker ariaLabelledby="period" />
    <mtr-year-picker ariaLabelledby="period" />
    <mtr-decade-picker ariaLabelledby="period" />
  `,
})
class Host {}

describe('month, year and decade pickers', () => {
  it('are named by ariaLabelledby', async () => {
    const fixture = await createHost(Host);
    const groups = (fixture.nativeElement as HTMLElement).querySelectorAll('[role="group"]');
    expect(Array.from(groups, (g) => [g.getAttribute('aria-labelledby'), g.getAttribute('aria-label')])).toEqual([
      ['period', null],
      ['period', null],
      ['period', null],
    ]);
  });
});
