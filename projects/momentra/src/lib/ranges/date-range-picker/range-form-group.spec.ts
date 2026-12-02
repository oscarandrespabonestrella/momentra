import { Component } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { blur, createHost, settle, typeText } from '../../testing/test-helpers';
import { DateRangePickerComponent } from './date-range-picker.component';

/** Separate start/end controls: a `{ start, end }` FormGroup bound on the picker. */

@Component({
  imports: [DateRangePickerComponent, ReactiveFormsModule],
  template: `
    <mtr-date-range-picker id="direct" format="dd/MM/yyyy" [formGroup]="stay" />
    <form [formGroup]="form">
      <mtr-date-range-picker id="named" format="dd/MM/yyyy" formGroupName="trip" />
    </form>
  `,
})
class Host {
  stay = new FormGroup({
    start: new FormControl<Date | null>(new Date(2026, 10, 28), Validators.required),
    end: new FormControl<Date | null>(null),
  });
  form = new FormGroup({
    trip: new FormGroup({ start: new FormControl<Date | null>(null), end: new FormControl<Date | null>(null) }),
  });
}

const field = (el: HTMLElement, id: string, index: number) => el.querySelectorAll<HTMLInputElement>(`#${id} input`)[index];

describe('date range picker bound to a start/end FormGroup', () => {
  it('shows each control and writes each end to its own control', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    const { stay } = fixture.componentInstance;
    expect(field(el, 'direct', 0).value).toBe('28/11/2026');

    await typeText(fixture, field(el, 'direct', 1), '03/12/2026');
    expect(stay.controls.end.value).toEqual(new Date(2026, 11, 3));
    expect(stay.controls.end.dirty).toBe(true);
    expect(stay.controls.start.dirty).toBe(false);
    expect(stay.errors).toBeNull();
  });

  it('follows values set on the controls and reports range errors on the group', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    const { stay } = fixture.componentInstance;
    stay.controls.end.setValue(new Date(2026, 10, 20));
    await settle(fixture);
    expect(field(el, 'direct', 1).value).toBe('20/11/2026');
    expect(stay.errors).toHaveProperty('mtrRangeOrder');

    stay.reset();
    await settle(fixture);
    expect(field(el, 'direct', 0).value).toBe('');
    expect(stay.errors).toBeNull();
  });

  it('keeps unparsable text and reports it on the group', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    const { stay } = fixture.componentInstance;
    await typeText(fixture, field(el, 'direct', 1), 'soon');
    expect(field(el, 'direct', 1).value).toBe('soon');
    expect(stay.errors).toHaveProperty('mtrInvalidDate');
  });

  it('shows the errors of the child controls once touched', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    const { stay } = fixture.componentInstance;
    await typeText(fixture, field(el, 'direct', 0), '');
    await blur(fixture, field(el, 'direct', 0));
    expect(stay.controls.start.errors).toHaveProperty('required');
    expect(stay.controls.start.touched).toBe(true);
    expect(el.querySelector('#direct .mtr-error, #direct [role="alert"]')).not.toBeNull();
  });

  it('follows the group disabled state', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.stay.disable();
    await settle(fixture);
    expect(field(el, 'direct', 0).disabled).toBe(true);
  });

  it('works with formGroupName inside a form', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    await typeText(fixture, field(el, 'named', 0), '28/11/2026');
    expect(fixture.componentInstance.form.value.trip).toEqual({ start: new Date(2026, 10, 28), end: null });
    expect(fixture.componentInstance.form.controls.trip.errors).toHaveProperty('mtrRangeIncomplete');
  });
});
