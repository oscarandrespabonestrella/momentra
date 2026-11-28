import { Component, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { NativeDateAdapter } from '../../core/adapters/native-date-adapter';
import type { DateRange, DateRangePreset } from '../../core/models/date-range';
import { MomentraValidators } from '../../core/validators/momentra-validators';
import { validateRange } from '../../core/validators/validation';
import { blur, clickEl, createHost, overlay, settle, typeText } from '../../testing/test-helpers';
import { DateRangePickerComponent } from './date-range-picker.component';

/**
 * With `allowDisabledInRange = false` a range may not contain a disabled day (e.g. a booked night):
 * the calendar stops at the next disabled day after the start, typed ranges get an error, and
 * presets that would cross one are disabled. The default (`true`) keeps checking only the ends.
 */

const d = (m: number, day: number) => new Date(2026, m, day);
const booked = (x: Date) => x.getMonth() === 10 && (x.getDate() === 12 || x.getDate() === 13); // 12–13 Nov
const adapter = new NativeDateAdapter();

describe('validateRange with allowDisabledInRange', () => {
  it('reports the first disabled day inside the range', () => {
    expect(
      validateRange(adapter, { start: d(10, 10), end: d(10, 15) }, { isDisabled: booked, allowDisabledInRange: false }),
    ).toEqual({ mtrRangeIncludesDisabled: { start: d(10, 10), end: d(10, 15), date: d(10, 12) } });
  });

  it('accepts ranges that stop before a disabled day, and checks only the ends by default', () => {
    expect(validateRange(adapter, { start: d(10, 9), end: d(10, 11) }, { isDisabled: booked, allowDisabledInRange: false })).toBeNull();
    expect(validateRange(adapter, { start: d(10, 10), end: d(10, 15) }, { isDisabled: booked })).toBeNull();
  });

  it('is available through MomentraValidators.dateRange', () => {
    const validator = MomentraValidators.dateRange({ isDisabled: booked, allowDisabledInRange: false });
    expect(validator(new FormControl({ start: d(10, 10), end: d(10, 15) }))).toHaveProperty('mtrRangeIncludesDisabled');
  });
});

@Component({
  imports: [DateRangePickerComponent, ReactiveFormsModule],
  template: `<mtr-date-range-picker
    ariaLabel="Stay"
    [formControl]="stay"
    [disabledDates]="booked"
    [allowDisabledInRange]="allow()"
    [presets]="presets"
    [closeOnSelect]="false"
    [initialDate]="initial"
  />`,
})
class Host {
  allow = signal(false);
  booked = booked;
  initial = d(10, 1);
  stay = new FormControl<DateRange<Date> | null>(null);
  presets: DateRangePreset<Date>[] = [
    { label: 'Crosses booking', range: { start: d(10, 10), end: d(10, 15) } },
    { label: 'Before booking', range: { start: d(10, 8), end: d(10, 11) } },
  ];
}

const day = (label: string) =>
  Array.from(overlay().querySelectorAll<HTMLButtonElement>('mtr-calendar')[0].querySelectorAll('button.mtr-cell')).find(
    (c) => c.textContent!.trim() === label && !c.classList.contains('mtr-outside'),
  )!;
const preset = (label: string) =>
  Array.from(overlay().querySelectorAll<HTMLButtonElement>('.mtr-preset')).find((b) => b.textContent!.trim() === label)!;

async function openPicker(allow: boolean) {
  const fixture = await createHost(Host);
  fixture.componentInstance.allow.set(allow);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  document.body.appendChild(el);
  await clickEl(fixture, el.querySelector('.mtr-toggle'));
  return { fixture, el, host: fixture.componentInstance };
}

describe('date range picker with allowDisabledInRange = false', () => {
  it('blocks end days beyond the next disabled day once a start is picked', async () => {
    const { fixture, el, host } = await openPicker(false);
    await clickEl(fixture, day('10'));
    expect(day('11').getAttribute('aria-disabled')).toBeNull();
    for (const blocked of ['14', '15', '30']) {
      expect(day(blocked).getAttribute('aria-disabled'), blocked).toBe('true');
    }
    expect(day('5').getAttribute('aria-disabled')).toBeNull(); // an earlier day restarts the range
    await clickEl(fixture, day('15'));
    expect(host.stay.value).toEqual({ start: d(10, 10), end: null });
    await clickEl(fixture, day('11'));
    expect(host.stay.value).toEqual({ start: d(10, 10), end: d(10, 11) });
    el.remove();
  });

  it('reports a typed range that crosses a disabled day, naming the day', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    const [start, end] = Array.from(el.querySelectorAll('input'));
    await typeText(fixture, start, '11/10/2026');
    await typeText(fixture, end, '11/15/2026');
    expect(fixture.componentInstance.stay.errors).toEqual({
      mtrRangeIncludesDisabled: { start: d(10, 10), end: d(10, 15), date: d(10, 12) },
    });
    await blur(fixture, end);
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('11/12/2026');
  });

  it('disables presets that would cross a disabled day', async () => {
    const { el } = await openPicker(false);
    expect(preset('Crosses booking').disabled).toBe(true);
    expect(preset('Before booking').disabled).toBe(false);
    el.remove();
  });
});

describe('date range picker by default (allowDisabledInRange = true)', () => {
  it('still lets a range span disabled days', async () => {
    const { fixture, el, host } = await openPicker(true);
    await clickEl(fixture, day('10'));
    expect(day('15').getAttribute('aria-disabled')).toBeNull();
    await clickEl(fixture, day('15'));
    expect(host.stay.value).toEqual({ start: d(10, 10), end: d(10, 15) });
    expect(host.stay.errors).toBeNull();
    expect(preset('Crosses booking').disabled).toBe(false);
    el.remove();
  });
});
