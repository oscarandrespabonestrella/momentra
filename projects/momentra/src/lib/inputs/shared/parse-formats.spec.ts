import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { provideMomentra } from '../../core/config/momentra-config';
import type { DateRange } from '../../core/models/date-range';
import { DateRangePickerComponent } from '../../ranges/date-range-picker/date-range-picker.component';
import { blur, createHost, settle, typeText } from '../../testing/test-helpers';
import { DateInputComponent } from '../date-input/date-input.component';
import { DatePickerComponent } from '../date-picker/date-picker.component';

/** Text fields accept extra formats, ISO and alternative separators, and reformat to the display format. */

@Component({
  imports: [DateInputComponent, DatePickerComponent, DateRangePickerComponent, ReactiveFormsModule],
  template: `
    <mtr-date-input id="di" format="dd/MM/yyyy" [parseFormats]="formats()" [formControl]="date" />
    <mtr-date-picker id="dp" format="dd/MM/yyyy" [formControl]="picked" />
    <mtr-date-range-picker id="rp" format="dd/MM/yyyy" [parseFormats]="formats()" [formControl]="stay" />
  `,
})
class Host {
  formats = signal<string[] | null>(null);
  date = new FormControl<Date | null>(null);
  picked = new FormControl<Date | null>(null);
  stay = new FormControl<DateRange<Date> | null>(null);
}

@Component({
  imports: [DateInputComponent, ReactiveFormsModule],
  template: `<mtr-date-input format="dd/MM/yyyy" [formControl]="date" />`,
})
class ConfigHost {
  date = new FormControl<Date | null>(null);
}

const nov28 = new Date(2026, 10, 28);
const field = (el: HTMLElement, id: string, index = 0) => el.querySelectorAll<HTMLInputElement>(`#${id} input`)[index];

describe('parsing several formats in text fields', () => {
  it('accepts pasted ISO text and reformats it to the display format on blur', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    await typeText(fixture, field(el, 'di'), '2026-11-28');
    expect(fixture.componentInstance.date.value).toEqual(nov28);
    expect(fixture.componentInstance.date.errors).toBeNull();
    await blur(fixture, field(el, 'di'));
    expect(field(el, 'di').value).toBe('28/11/2026');
  });

  it('accepts other separators in the date picker field', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    await typeText(fixture, field(el, 'dp'), '28.11.2026');
    expect(fixture.componentInstance.picked.value).toEqual(nov28);
    await blur(fixture, field(el, 'dp'));
    expect(field(el, 'dp').value).toBe('28/11/2026');
  });

  it('accepts the formats given in parseFormats', async () => {
    const fixture = await createHost(Host);
    fixture.componentInstance.formats.set(['d MMMM yyyy']);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    await typeText(fixture, field(el, 'di'), '28 November 2026');
    expect(fixture.componentInstance.date.value).toEqual(nov28);
  });

  it('accepts extra formats and ISO in both range inputs', async () => {
    const fixture = await createHost(Host);
    fixture.componentInstance.formats.set(['d MMMM yyyy']);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    await typeText(fixture, field(el, 'rp', 0), '2026-11-28');
    await typeText(fixture, field(el, 'rp', 1), '3 December 2026');
    expect(fixture.componentInstance.stay.value).toEqual({ start: nov28, end: new Date(2026, 11, 3) });
    expect(fixture.componentInstance.stay.errors).toBeNull();
  });

  it('still reports unparsable text as mtrInvalidDate', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    await typeText(fixture, field(el, 'di'), '28 11 2026');
    expect(fixture.componentInstance.date.value).toBeNull();
    expect(fixture.componentInstance.date.errors).toHaveProperty('mtrInvalidDate');
  });

  it('takes global parseFormats from provideMomentra', async () => {
    TestBed.configureTestingModule({ providers: [provideMomentra({ parseFormats: ['yyyyMMdd'] })] });
    const fixture = await createHost(ConfigHost);
    const el = fixture.nativeElement as HTMLElement;
    await typeText(fixture, el.querySelector('input')!, '20261128');
    expect(fixture.componentInstance.date.value).toEqual(nov28);
  });

  it('takes dateSeparators and twoDigitYearPivot from provideMomentra', async () => {
    TestBed.configureTestingModule({
      providers: [provideMomentra({ dateSeparators: '/.-,', twoDigitYearPivot: 30, parseFormats: ['dd/MM/yy'] })],
    });
    const fixture = await createHost(ConfigHost);
    const input = (fixture.nativeElement as HTMLElement).querySelector('input')!;
    await typeText(fixture, input, '28,11,2026');
    expect(fixture.componentInstance.date.value).toEqual(nov28);
    await typeText(fixture, input, '28/11/45');
    expect(fixture.componentInstance.date.value).toEqual(new Date(1945, 10, 28));
  });
});

@Component({
  imports: [DateInputComponent],
  template: `<mtr-date-input [min]="min" [max]="max" />`,
})
class MinMaxHost {
  min = new Date(2026, 11, 31);
  max = new Date(2026, 0, 1);
}

describe('min/max misconfiguration', () => {
  it('warns in dev mode when min is later than max', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await createHost(MinMaxHost);
    expect(warn.mock.calls.some(([m]) => String(m).includes('is later than max'))).toBe(true);
    warn.mockRestore();
  });
});
