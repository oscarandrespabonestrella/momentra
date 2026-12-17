import { Component, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { clickEl, createHost, settle } from '../testing/test-helpers';
import { MultiviewCalendarComponent } from './multiview-calendar/multiview-calendar.component';

/** `allowDisabledInRange` on the multiview calendar's range mode, like on the range picker. */

const d = (m: number, day: number) => new Date(2026, m, day);
const booked = (x: Date) => x.getMonth() === 10 && (x.getDate() === 12 || x.getDate() === 13);

@Component({
  imports: [MultiviewCalendarComponent, ReactiveFormsModule],
  template: `<mtr-multiview-calendar
    mode="range"
    [views]="2"
    [initialDate]="initial"
    [disabledDates]="booked"
    [allowDisabledInRange]="allow()"
    [formControl]="stay"
  />`,
})
class Host {
  allow = signal(false);
  booked = booked;
  initial = d(10, 1);
  stay = new FormControl<Date[]>([]);
}

async function setup(allow: boolean) {
  const fixture = await createHost(Host);
  fixture.componentInstance.allow.set(allow);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  const nov = el.querySelectorAll('table')[0];
  const day = (label: string) =>
    Array.from(nov.querySelectorAll<HTMLButtonElement>('button.mtr-cell')).find((b) => b.textContent!.trim() === label)!;
  return { fixture, host: fixture.componentInstance, day };
}

describe('multiview calendar with allowDisabledInRange = false', () => {
  it('blocks end days beyond the next disabled day once a start is picked', async () => {
    const { fixture, host, day } = await setup(false);
    await clickEl(fixture, day('10'));
    expect(day('11').getAttribute('aria-disabled')).toBeNull();
    expect(day('14').getAttribute('aria-disabled')).toBe('true');
    expect(day('5').getAttribute('aria-disabled')).toBeNull();
    await clickEl(fixture, day('15'));
    expect(host.stay.value).toEqual([d(10, 10)]);
    await clickEl(fixture, day('11'));
    expect(host.stay.value).toEqual([d(10, 10), d(10, 11)]);
  });

  it('reports a written range that crosses a disabled day', async () => {
    const { fixture, host } = await setup(false);
    host.stay.setValue([d(10, 10), d(10, 15)]);
    await settle(fixture);
    expect(host.stay.errors).toEqual({ mtrRangeIncludesDisabled: { start: d(10, 10), end: d(10, 15), date: d(10, 12) } });
  });

  it('reports a disabled day more than ten years after the start', async () => {
    const { fixture, host } = await setup(false);
    const start = new Date(2026, 10, 14);
    const far = new Date(2040, 5, 15);
    host.booked = (x: Date) => x.getTime() === far.getTime();
    fixture.changeDetectorRef.markForCheck();
    host.stay.setValue([start, new Date(2041, 0, 1)]);
    await settle(fixture);
    expect(host.stay.errors).toEqual({ mtrRangeIncludesDisabled: { start, end: new Date(2041, 0, 1), date: far } });
  });
});

describe('multiview calendar by default', () => {
  it('still lets a range span disabled days', async () => {
    const { fixture, host, day } = await setup(true);
    await clickEl(fixture, day('10'));
    expect(day('15').getAttribute('aria-disabled')).toBeNull();
    await clickEl(fixture, day('15'));
    expect(host.stay.value).toEqual([d(10, 10), d(10, 15)]);
    expect(host.stay.errors).toBeNull();
  });
});
