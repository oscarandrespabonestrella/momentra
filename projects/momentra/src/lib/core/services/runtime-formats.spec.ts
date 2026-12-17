import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { CalendarComponent } from '../../calendar/calendar/calendar.component';
import { DateInputComponent } from '../../inputs/date-input/date-input.component';
import { DateTimeInputComponent } from '../../inputs/datetime-input/datetime-input.component';
import { DatePickerComponent } from '../../inputs/date-picker/date-picker.component';
import { DateTimePickerComponent } from '../../inputs/datetime-picker/datetime-picker.component';
import { DateRangePickerComponent } from '../../ranges/date-range-picker/date-range-picker.component';
import { provideMomentra } from '../config/momentra-config';
import { clickEl, createHost, overlay, settle } from '../../testing/test-helpers';
import { MomentraSettings } from './momentra-settings';

/**
 * `MomentraSettings.dateFormat`, `timeFormat`, `dateTimeFormat` and `firstDayOfWeek` change the
 * global formats and first day at runtime, like `locale`. Unset, the locale's own values apply.
 */

@Component({
  imports: [CalendarComponent, DateInputComponent, DateTimeInputComponent, ReactiveFormsModule],
  template: `
    <mtr-calendar id="global" [initialDate]="initial" />
    <mtr-calendar id="pinned" [firstDayOfWeek]="1" [initialDate]="initial" />
    <mtr-date-input id="due" ariaLabel="Due" [formControl]="due" />
    <mtr-date-input id="fixed" ariaLabel="Fixed" format="dd.MM.yyyy" [formControl]="due" />
    <mtr-datetime-input id="at" ariaLabel="At" [formControl]="at" />
  `,
})
class Host {
  initial = new Date(2026, 10, 15);
  due = new FormControl<Date | null>(new Date(2026, 10, 28));
  at = new FormControl<Date | null>(new Date(2026, 10, 28, 14, 5));
}

@Component({
  imports: [DateTimePickerComponent, ReactiveFormsModule],
  template: `
    <mtr-datetime-picker id="global" ariaLabel="Global" [formControl]="at" />
    <mtr-datetime-picker id="own" ariaLabel="Own" format="yyyy-MM-dd HH:mm" [formControl]="at" />
  `,
})
class PickerHost {
  at = new FormControl<Date | null>(new Date(2026, 10, 28, 14, 5));
}

@Component({
  imports: [DatePickerComponent, DateTimePickerComponent, DateRangePickerComponent],
  template: `
    <mtr-date-picker id="date" [firstDayOfWeek]="1" />
    <mtr-datetime-picker id="split" [firstDayOfWeek]="1" />
    <mtr-datetime-picker id="tabs" layout="tabs" [firstDayOfWeek]="1" />
    <mtr-date-range-picker id="range" [firstDayOfWeek]="1" />
    <mtr-date-picker id="inherits" />
  `,
})
class FirstDayHost {}

const firstWeekday = (el: HTMLElement, id: string) => el.querySelector(`#${id} .mtr-weekday`)!.getAttribute('abbr');
const field = (el: HTMLElement, id: string) => el.querySelector<HTMLInputElement>(`#${id} input`)!;

describe('runtime global formats and first day of the week', () => {
  it('uses the locale defaults when nothing is configured', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    const settings = TestBed.inject(MomentraSettings);

    expect(settings.dateFormat()).toBeUndefined();
    expect(settings.firstDayOfWeek()).toBeUndefined();
    expect(firstWeekday(el, 'global')).toBe('Sunday');
    expect(field(el, 'due').value).toBe('11/28/2026');
    expect(field(el, 'at').value).toBe('11/28/2026 02:05 PM');
  });

  it('re-renders components without their own input when the signals change, and resets with undefined', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    const settings = TestBed.inject(MomentraSettings);

    settings.dateFormat.set('yyyy-MM-dd');
    settings.timeFormat.set('HH:mm');
    settings.firstDayOfWeek.set(1);
    await settle(fixture);

    expect(firstWeekday(el, 'global')).toBe('Monday');
    expect(field(el, 'due').value).toBe('2026-11-28');
    expect(field(el, 'due').placeholder).toBe('yyyy-mm-dd');
    expect(field(el, 'at').value).toBe('2026-11-28 14:05');
    expect(field(el, 'fixed').value).toBe('28.11.2026'); // an explicit format input wins

    settings.dateTimeFormat.set('dd/MM/yyyy HH:mm');
    await settle(fixture);
    expect(field(el, 'at').value).toBe('28/11/2026 14:05');

    settings.dateFormat.set(undefined);
    settings.timeFormat.set(undefined);
    settings.dateTimeFormat.set(undefined);
    settings.firstDayOfWeek.set(undefined);
    await settle(fixture);

    expect(firstWeekday(el, 'global')).toBe('Sunday');
    expect(firstWeekday(el, 'pinned')).toBe('Monday'); // an explicit firstDayOfWeek input wins
    expect(field(el, 'due').value).toBe('11/28/2026');
    expect(field(el, 'at').value).toBe('11/28/2026 02:05 PM');
  });

  it('shows the picker’s own first day in its popup, not the global one', async () => {
    TestBed.configureTestingModule({ providers: [provideMomentra({ firstDayOfWeek: 6 })] });
    const fixture = await createHost(FirstDayHost);
    const el = fixture.nativeElement as HTMLElement;
    const shown: Record<string, string[]> = {};
    for (const id of ['date', 'split', 'tabs', 'range', 'inherits']) {
      const toggle = el.querySelector(`#${id} .mtr-toggle`);
      await clickEl(fixture, toggle);
      const calendars = overlay().querySelectorAll('mtr-calendar, mtr-infinite-calendar');
      shown[id] = Array.from(calendars, (c) => c.querySelector('.mtr-weekday')!.textContent!.trim());
      await clickEl(fixture, toggle);
    }
    expect(shown).toEqual({ date: ['Mo'], split: ['Mo'], tabs: ['Mo'], range: ['Mo', 'Mo'], inherits: ['Sa'] });
  });

  it('seeds the signals from provideMomentra', async () => {
    TestBed.configureTestingModule({ providers: [provideMomentra({ dateFormat: 'dd.MM.yyyy', firstDayOfWeek: 6 })] });
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    const settings = TestBed.inject(MomentraSettings);

    expect(settings.dateFormat()).toBe('dd.MM.yyyy');
    expect(settings.firstDayOfWeek()).toBe(6);
    expect(firstWeekday(el, 'global')).toBe('Saturday');
    expect(field(el, 'due').value).toBe('28.11.2026');
  });

  it('ignores an out-of-range first day and warns once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    const settings = TestBed.inject(MomentraSettings);

    settings.firstDayOfWeek.set(7);
    await settle(fixture);

    expect(firstWeekday(el, 'global')).toBe('Sunday');
    expect(warn.mock.calls.filter(([m]) => String(m).includes('firstDayOfWeek'))).toHaveLength(1);
    warn.mockRestore();
  });

  it('formats the date-time picker with the global dateTimeFormat, and its time lists follow the pattern', async () => {
    const fixture = await createHost(PickerHost);
    const el = fixture.nativeElement as HTMLElement;
    const settings = TestBed.inject(MomentraSettings);

    settings.dateTimeFormat.set('dd/MM/yyyy HH:mm');
    await settle(fixture);
    expect(field(el, 'global').value).toBe('28/11/2026 14:05');
    expect(field(el, 'own').value).toBe('2026-11-28 14:05');

    await clickEl(fixture, el.querySelector('#global .mtr-toggle'));
    expect(overlay().querySelector('[data-col="meridiem"]')).toBeNull(); // 24-hour lists
    expect(overlay().querySelectorAll('[data-col="hours"] .mtr-time-opt')).toHaveLength(24);
  });
});
