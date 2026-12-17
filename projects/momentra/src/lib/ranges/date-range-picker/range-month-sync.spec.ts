import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import type { DateRange } from '../../core/models/date-range';
import { clickEl, createHost, overlay } from '../../testing/test-helpers';
import { DateRangePickerComponent } from './date-range-picker.component';

/** The two months of the range popup always stay consecutive, whatever the user does in either one. */
@Component({
  imports: [DateRangePickerComponent],
  template: `<mtr-date-range-picker ariaLabel="Stay" [initialDate]="initial" [(value)]="value" [closeOnSelect]="false" showToday />`,
})
class Host {
  readonly initial = new Date(2026, 10, 1);
  readonly value = signal<DateRange<Date>>({ start: null, end: null });
}

const calendars = () => Array.from(overlay().querySelectorAll<HTMLElement>('mtr-calendar'));
const titles = () => calendars().map((c) => c.querySelector('.mtr-title')!.textContent!.trim());
const day = (panel: number, label: string) =>
  calendars()[panel].querySelector<HTMLElement>(`button.mtr-cell:not(.mtr-outside)[aria-label*="${label}"]`);
const next = () => calendars()[1].querySelector('.mtr-nav-next');

async function open(): Promise<ComponentFixture<Host>> {
  const fixture = await createHost(Host);
  await clickEl(fixture, (fixture.nativeElement as HTMLElement).querySelector('.mtr-toggle'));
  expect(titles()).toEqual(['November 2026', 'December 2026']);
  return fixture;
}

describe('months of the range popup', () => {
  it('page together after a start was picked in the left month', async () => {
    const fixture = await open();
    await clickEl(fixture, day(0, 'November 10,'));
    await clickEl(fixture, next());
    expect(titles()).toEqual(['December 2026', 'January 2027']);
  });

  it('page together after a start was picked in the right month', async () => {
    const fixture = await open();
    await clickEl(fixture, day(1, 'December 10,'));
    await clickEl(fixture, calendars()[0].querySelector('.mtr-nav-prev'));
    expect(titles()).toEqual(['October 2026', 'November 2026']);
  });

  it('move together when the left one drills into another month', async () => {
    const fixture = await open();
    await clickEl(fixture, calendars()[0].querySelector('.mtr-title'));
    const june = Array.from(calendars()[0].querySelectorAll<HTMLElement>('button.mtr-cell')).find((b) => b.textContent!.includes('Jun'))!;
    await clickEl(fixture, june);
    expect(titles()).toEqual(['June 2026', 'July 2026']);
  });

  it('only show the days of the current range as selected', async () => {
    const fixture = await open();
    await clickEl(fixture, day(0, 'November 10,'));
    await clickEl(fixture, day(1, 'December 5,'));
    await clickEl(fixture, day(0, 'November 20,')); // starts a new range
    const solid = Array.from(overlay().querySelectorAll('.mtr-cell.mtr-selected, .mtr-cell.mtr-range-end'), (c) => c.getAttribute('aria-label'));
    expect(solid.filter((label) => label!.includes('December 5,'))).toEqual([]);
    expect(overlay().querySelectorAll('.mtr-cell:not(.mtr-outside)[aria-selected="true"]').length).toBe(1);
  });

  it('keep the picked day as the keyboard entry point', async () => {
    const fixture = await open();
    await clickEl(fixture, day(0, 'November 10,'));
    expect(day(0, 'November 10,')!.tabIndex).toBe(0);
  });
});
