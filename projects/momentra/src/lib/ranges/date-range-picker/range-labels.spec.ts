import { Component } from '@angular/core';
import { DateRangePickerComponent } from './date-range-picker.component';
import { accessibleName, createHost } from '../../testing/test-helpers';

/** The range inputs must keep the author's label in their accessible names (WCAG 2.5.3, 4.1.2). */

@Component({
  imports: [DateRangePickerComponent],
  template: `<label for="stay">Stay dates</label><mtr-date-range-picker inputId="stay" />`,
})
class LabelForHost {}

@Component({
  imports: [DateRangePickerComponent],
  template: `<h2 id="trip">Trip</h2><mtr-date-range-picker ariaLabelledby="trip" />`,
})
class LabelledbyHost {}

@Component({
  imports: [DateRangePickerComponent],
  template: `<mtr-date-range-picker />`,
})
class UnlabelledHost {}

const inputs = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLInputElement>('mtr-date-range-picker input'));

describe('date range picker input names', () => {
  it('includes a <label for> pointing at the start input in both names', async () => {
    const fixture = await createHost(LabelForHost);
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const [start, end] = inputs(el);
    expect(accessibleName(start)).toBe('Stay dates Start date');
    expect(accessibleName(end)).toBe('Stay dates End date');
    el.remove();
  });

  it('includes the elements named by ariaLabelledby', async () => {
    const fixture = await createHost(LabelledbyHost);
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    const [start, end] = inputs(el);
    expect(accessibleName(start)).toBe('Trip Start date');
    expect(accessibleName(end)).toBe('Trip End date');
    el.remove();
  });

  it('falls back to the localized edge names without an author label', async () => {
    const fixture = await createHost(UnlabelledHost);
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    const [start, end] = inputs(el);
    expect(accessibleName(start)).toBe('Start date');
    expect(accessibleName(end)).toBe('End date');
    el.remove();
  });
});
