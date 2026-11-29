import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { CalendarComponent } from '../../calendar/calendar/calendar.component';
import { DateInputComponent } from '../../inputs/date-input/date-input.component';
import { DatePickerComponent } from '../../inputs/date-picker/date-picker.component';
import { DateRangePickerComponent } from '../../ranges/date-range-picker/date-range-picker.component';
import { clickEl, createHost, overlay, settle, typeText } from '../../testing/test-helpers';
import { NativeDateAdapter } from '../adapters/native-date-adapter';
import { provideMomentra } from '../config/momentra-config';
import { MomentraValidators } from '../validators/momentra-validators';
import { readDateValue, writeDateValue, type DateValueFormat } from './date-value';

/**
 * How date-only controls exchange values with Angular Forms (`valueFormat`): adapter dates at local
 * midnight (default), ISO `yyyy-MM-dd` strings, or UTC-midnight `Date`s. Written values are always
 * normalized to the start of their calendar day.
 */

const adapter = new NativeDateAdapter();
const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m, d, h, min);
const utc = (y: number, m: number, d: number, h = 0, min = 0) => new Date(Date.UTC(y, m, d, h, min));

describe('readDateValue / writeDateValue', () => {
  it('normalizes dates to the start of the day', () => {
    expect(readDateValue(adapter, local(2026, 10, 28, 15, 30), 'date')).toEqual(local(2026, 10, 28));
    expect(readDateValue(adapter, '2026-11-28', 'date')).toEqual(local(2026, 10, 28));
    expect(readDateValue(adapter, null, 'date')).toBeNull();
    expect(readDateValue(adapter, '', 'iso')).toBeNull();
  });

  it('writes the format that was asked for', () => {
    const day = local(2026, 10, 28);
    expect(writeDateValue(adapter, day, 'date')).toBe(day);
    expect(writeDateValue(adapter, day, 'iso')).toBe('2026-11-28');
    expect(writeDateValue(adapter, day, 'utc-date')).toEqual(utc(2026, 10, 28));
    expect(writeDateValue(adapter, null, 'iso')).toBeNull();
  });

  it('reads UTC instants by their UTC calendar day in utc-date mode', () => {
    // 23:30 UTC on the 27th is the 28th in zones east of UTC, but the stored calendar day is the 27th.
    expect(readDateValue(adapter, utc(2026, 10, 27, 23, 30), 'utc-date')).toEqual(local(2026, 10, 27));
    expect(readDateValue(adapter, '2026-11-27T00:00:00Z', 'utc-date')).toEqual(local(2026, 10, 27));
    expect(readDateValue(adapter, '2026-11-27', 'utc-date')).toEqual(local(2026, 10, 27));
  });
});

@Component({
  imports: [DateInputComponent, DatePickerComponent, CalendarComponent, DateRangePickerComponent, ReactiveFormsModule],
  template: `
    <mtr-date-input id="di" [valueFormat]="format()" [formControl]="typed" />
    <mtr-date-picker id="dp" [valueFormat]="format()" [formControl]="picked" />
    <mtr-calendar id="cal" [valueFormat]="format()" [formControl]="inline" [initialDate]="initial" />
    <mtr-date-range-picker id="rp" [valueFormat]="format()" [formControl]="stay" />
  `,
})
class Host {
  format = signal<DateValueFormat | undefined>(undefined);
  initial = local(2026, 10, 15);
  typed = new FormControl<unknown>(null);
  picked = new FormControl<unknown>(null);
  inline = new FormControl<unknown>(null);
  stay = new FormControl<unknown>(null);
}

async function host(format?: DateValueFormat) {
  const fixture = await createHost(Host);
  fixture.componentInstance.format.set(format);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, el, h: fixture.componentInstance, input: (id: string, i = 0) => el.querySelectorAll<HTMLInputElement>(`#${id} input`)[i] };
}

describe('valueFormat on date-only controls', () => {
  it('normalizes a written Date with a time, so picking that day is not a change', async () => {
    const { fixture, el, h } = await host();
    document.body.appendChild(el);
    h.picked.setValue(local(2026, 10, 28, 15, 30));
    await settle(fixture);
    await clickEl(fixture, el.querySelector('#dp .mtr-toggle'));
    const day28 = Array.from(overlay().querySelectorAll<HTMLButtonElement>('button.mtr-cell:not(.mtr-outside)')).find(
      (b) => b.textContent!.trim() === '28',
    )!;
    await clickEl(fixture, day28);
    expect(h.picked.dirty).toBe(false);
    expect(h.picked.value).toEqual(local(2026, 10, 28, 15, 30)); // untouched: no change was emitted
    el.remove();
  });

  it("emits ISO yyyy-MM-dd strings with valueFormat='iso', and reads them back", async () => {
    const { fixture, el, h, input } = await host('iso');
    await typeText(fixture, input('di'), '11/28/2026');
    expect(h.typed.value).toBe('2026-11-28');
    h.typed.setValue('2026-12-03');
    await settle(fixture);
    expect(input('di').value).toBe('12/03/2026');
    await clickEl(fixture, Array.from(el.querySelectorAll<HTMLButtonElement>('#cal button.mtr-cell')).find((b) => b.textContent!.trim() === '20')!);
    expect(h.inline.value).toBe('2026-11-20');
    await typeText(fixture, input('rp', 0), '11/28/2026');
    await typeText(fixture, input('rp', 1), '11/30/2026');
    expect(h.stay.value).toEqual({ start: '2026-11-28', end: '2026-11-30' });
  });

  it("reads and writes UTC-midnight Dates with valueFormat='utc-date'", async () => {
    const { fixture, h, input } = await host('utc-date');
    h.picked.setValue(utc(2026, 10, 27, 23, 30));
    await settle(fixture);
    expect(input('dp').value).toBe('11/27/2026');
    await typeText(fixture, input('dp'), '11/28/2026');
    expect(h.picked.value).toEqual(utc(2026, 10, 28));
  });

  it('takes the default from provideMomentra({ valueFormat })', async () => {
    TestBed.configureTestingModule({ providers: [provideMomentra({ valueFormat: 'iso' })] });
    const { fixture, h, input } = await host();
    await typeText(fixture, input('di'), '11/28/2026');
    expect(h.typed.value).toBe('2026-11-28');
  });
});

describe('MomentraValidators with ISO string values', () => {
  it('validates yyyy-MM-dd strings as calendar days', () => {
    const min = MomentraValidators.minDate(local(2026, 10, 10));
    expect(min(new FormControl('2026-11-05'))).toHaveProperty('mtrMinDate');
    expect(min(new FormControl('2026-11-20'))).toBeNull();
    expect(MomentraValidators.validDate()(new FormControl('2026-02-30'))).toHaveProperty('mtrInvalidDate');
    const range = MomentraValidators.dateRange({ maxLength: 3 });
    expect(range(new FormControl({ start: '2026-11-01', end: '2026-11-09' }))).toHaveProperty('mtrMaxRangeLength');
  });
});
