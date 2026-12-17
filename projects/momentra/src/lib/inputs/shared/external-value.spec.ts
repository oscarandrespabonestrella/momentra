import { Component, signal } from '@angular/core';
import { DateRangePickerComponent } from '../../ranges/date-range-picker/date-range-picker.component';
import type { DateRange } from '../../core/models/date-range';
import { blur, createHost, settle, typeText } from '../../testing/test-helpers';
import { DateInputComponent } from '../date-input/date-input.component';
import { TimePickerComponent } from '../time-picker/time-picker.component';

/** A value written with `[(value)]` replaces text that could not be parsed, and its error. */

@Component({
  imports: [DateInputComponent, TimePickerComponent, DateRangePickerComponent],
  template: `
    <mtr-date-input id="date" ariaLabel="Date" [(value)]="date" />
    <mtr-time-picker id="time" ariaLabel="Time" [(value)]="time" />
    <mtr-date-range-picker id="range" ariaLabel="Stay" [(value)]="range" />
  `,
})
class Host {
  date = signal<Date | null>(null);
  time = signal<Date | null>(null);
  range = signal<DateRange<Date>>({ start: null, end: null });
}

async function setup() {
  const fixture = await createHost(Host);
  const el = fixture.nativeElement as HTMLElement;
  const inputs = (id: string) => Array.from(el.querySelectorAll<HTMLInputElement>(`#${id} input`));
  const errors = (id: string) => el.querySelector(`#${id} .mtr-errors`)?.textContent?.trim() ?? null;
  return { fixture, host: fixture.componentInstance, inputs, errors };
}

describe('[(value)] written while the text cannot be parsed', () => {
  it('clears the error of a date input', async () => {
    const { fixture, host, inputs, errors } = await setup();
    const [input] = inputs('date');
    await typeText(fixture, input, 'garbage');
    await blur(fixture, input);
    expect(errors('date')).toBe('Enter a valid date.');

    host.date.set(new Date(2026, 10, 28));
    await settle(fixture);
    expect(input.value).toBe('11/28/2026');
    expect(errors('date')).toBeNull();
    expect(input.getAttribute('aria-invalid')).toBeNull();
  });

  it('replaces the text even while the user is in the field', async () => {
    const { fixture, host, inputs, errors } = await setup();
    const [input] = inputs('date');
    await typeText(fixture, input, 'garbage');
    host.date.set(new Date(2026, 10, 28));
    await settle(fixture);
    await blur(fixture, input);
    expect(input.value).toBe('11/28/2026');
    expect(errors('date')).toBeNull();
  });

  it('clears the error of a picker', async () => {
    const { fixture, host, inputs, errors } = await setup();
    const [input] = inputs('time');
    await typeText(fixture, input, '25:99');
    await blur(fixture, input);
    expect(errors('time')).toBe('Enter a valid time.');

    host.time.set(new Date(2026, 10, 28, 14, 5));
    await settle(fixture);
    expect(input.value).toBe('02:05 PM');
    expect(errors('time')).toBeNull();
  });

  it('clears the error of the range end that was written, and only that one', async () => {
    const { fixture, host, inputs, errors } = await setup();
    const [start, end] = inputs('range');
    await typeText(fixture, start, 'garbage');
    await blur(fixture, start);
    await typeText(fixture, end, 'nonsense');
    await blur(fixture, end);

    host.range.set({ start: new Date(2026, 10, 28), end: null });
    await settle(fixture);
    expect([start.value, end.value]).toEqual(['11/28/2026', 'nonsense']);
    expect(errors('range')).toBe('Enter a valid date.');

    host.range.set({ start: new Date(2026, 10, 28), end: new Date(2026, 10, 30) });
    await settle(fixture);
    expect([start.value, end.value]).toEqual(['11/28/2026', '11/30/2026']);
    expect(errors('range')).toBeNull();
  });

  it('keeps the text and the error when nothing was written', async () => {
    const { fixture, host, inputs, errors } = await setup();
    host.date.set(new Date(2026, 10, 28));
    await settle(fixture);
    const [input] = inputs('date');
    await typeText(fixture, input, 'garbage');
    await blur(fixture, input);
    expect(host.date()).toBeNull();
    expect(input.value).toBe('garbage');
    expect(errors('date')).toBe('Enter a valid date.');
  });
});
