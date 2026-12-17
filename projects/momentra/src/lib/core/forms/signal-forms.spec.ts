import { Component, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { CalendarComponent } from '../../calendar/calendar/calendar.component';
import { DatePickerComponent } from '../../inputs/date-picker/date-picker.component';
import { DateRangePickerComponent } from '../../ranges/date-range-picker/date-range-picker.component';
import { blur, clickEl, createHost, settle, typeText } from '../../testing/test-helpers';
import type { DateRange } from '../models/date-range';

/**
 * Signal Forms (`[formField]`) drive the controls through their `ControlValueAccessor`. The bound
 * control they provide is not an `AbstractControl`: it has no `events` stream.
 */
@Component({
  imports: [DatePickerComponent, CalendarComponent, DateRangePickerComponent, FormField],
  template: `
    <mtr-date-picker format="yyyy-MM-dd" [disabledDates]="booked()" [formField]="f.date" />
    <mtr-calendar [formField]="f.day" />
    <mtr-date-range-picker format="yyyy-MM-dd" [formField]="f.stay" />
  `,
})
class Host {
  readonly booked = signal<Date[]>([]);
  readonly model = signal<{ date: Date | null; day: Date | null; stay: DateRange<Date> }>({
    date: new Date(2026, 10, 10),
    day: new Date(2026, 10, 12),
    stay: { start: new Date(2026, 10, 1), end: new Date(2026, 10, 3) },
  });
  readonly f = form(this.model, (path) => required(path.date));
}

const picker = (el: HTMLElement) => el.querySelector<HTMLElement>('mtr-date-picker')!;
const field = (el: HTMLElement) => picker(el).querySelector('input')!;

describe('Signal Forms', () => {
  it('shows the model in every kind of control', async () => {
    const fixture = await createHost(Host);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(field(el).value).toBe('2026-11-10');
    expect(el.querySelector('mtr-calendar [aria-selected="true"]')!.textContent!.trim()).toBe('12');
    expect(Array.from(el.querySelectorAll<HTMLInputElement>('mtr-date-range-picker input'), (i) => i.value)).toEqual(['2026-11-01', '2026-11-03']);
  });

  it('writes user input to the model', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    await typeText(fixture, field(el), '2026-11-28');
    await clickEl(fixture, el.querySelector('mtr-calendar button[aria-label*="November 20,"]'));
    const { date, day } = fixture.componentInstance.model();
    expect([date!.getDate(), day!.getDate()]).toEqual([28, 20]);
  });

  it('shows an error once the field is touched, follows later changes and hides it after reset()', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    const { f, model } = fixture.componentInstance;
    model.update((m) => ({ ...m, date: null }));
    await settle(fixture);
    expect(field(el).getAttribute('aria-invalid')).toBeNull();

    f.date().markAsTouched();
    await settle(fixture);
    expect(field(el).getAttribute('aria-invalid')).toBe('true');
    expect(picker(el).querySelectorAll('[role="alert"] p').length).toBe(1);
    expect(f.date().errors().map((e) => e.kind)).toEqual(['required']); // not once more by the component

    model.update((m) => ({ ...m, date: new Date(2026, 10, 5) }));
    await settle(fixture);
    expect(field(el).getAttribute('aria-invalid')).toBeNull();

    model.update((m) => ({ ...m, date: null }));
    await settle(fixture);
    expect(field(el).getAttribute('aria-invalid')).toBe('true');
    f.date().reset();
    await settle(fixture);
    expect(field(el).getAttribute('aria-invalid')).toBeNull();
  });

  it("reports the component's own rules to the field, and re-checks them when they change", async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    const { f, booked } = fixture.componentInstance;
    expect(f.date().valid()).toBe(true);
    booked.set([new Date(2026, 10, 10)]);
    await settle(fixture);
    expect(f.date().valid()).toBe(false);
    await blur(fixture, field(el));
    expect(picker(el).querySelector('[role="alert"]')).not.toBeNull();
    booked.set([]);
    await settle(fixture);
    expect(f.date().valid()).toBe(true);
  });
});
