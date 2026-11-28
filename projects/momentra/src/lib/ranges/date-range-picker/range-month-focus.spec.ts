import { Component } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { clickEl, createHost, overlay, press } from '../../testing/test-helpers';
import { DateRangePickerComponent } from './date-range-picker.component';

/**
 * In the two-month range popup, keyboard focus moves between the months like one continuous grid:
 * leaving the left month towards the right one (and back) hands focus to the other calendar without
 * paging. Only leaving both visible months pages them.
 */

@Component({
  imports: [DateRangePickerComponent],
  template: `<mtr-date-range-picker ariaLabel="Stay" [initialDate]="initial" />`,
})
class Host {
  initial = new Date(2026, 10, 26); // 26 Nov 2026: November on the left, December on the right
}

const calendars = () => Array.from(overlay().querySelectorAll('mtr-calendar'));
const titles = () => calendars().map((c) => c.querySelector('.mtr-title')!.textContent!.trim());
const focused = () => {
  const cell = document.activeElement as HTMLElement;
  const panel = calendars().findIndex((c) => c.contains(cell));
  return { panel, label: cell.getAttribute('aria-label') };
};

async function open(): Promise<{ fixture: ComponentFixture<Host>; el: HTMLElement }> {
  const fixture = await createHost(Host);
  const el = fixture.nativeElement as HTMLElement;
  document.body.appendChild(el);
  await clickEl(fixture, el.querySelector('.mtr-toggle'));
  return { fixture, el };
}

const key = (fixture: ComponentFixture<Host>, k: string) => press(fixture, document.activeElement!, k);

describe('keyboard focus across the two range months', () => {
  it('moves from the last day of the left month into the right month, and back', async () => {
    const { fixture, el } = await open();
    expect(focused()).toEqual({ panel: 0, label: 'Thursday, November 26, 2026' });
    for (let i = 0; i < 4; i++) {
      await key(fixture, 'ArrowRight');
    }
    expect(focused()).toEqual({ panel: 0, label: 'Monday, November 30, 2026' });
    await key(fixture, 'ArrowRight');
    expect(focused()).toEqual({ panel: 1, label: 'Tuesday, December 1, 2026' });
    expect(titles()).toEqual(['November 2026', 'December 2026']);
    await key(fixture, 'ArrowLeft');
    expect(focused()).toEqual({ panel: 0, label: 'Monday, November 30, 2026' });
    expect(titles()).toEqual(['November 2026', 'December 2026']);
    el.remove();
  });

  it('moves down a week from the left month into the right month', async () => {
    const { fixture, el } = await open();
    await key(fixture, 'ArrowDown');
    expect(focused()).toEqual({ panel: 1, label: 'Thursday, December 3, 2026' });
    expect(titles()).toEqual(['November 2026', 'December 2026']);
    el.remove();
  });

  it('pages both months only when focus leaves them', async () => {
    const { fixture, el } = await open();
    await key(fixture, 'ArrowDown'); // Dec 3, right panel
    for (let i = 0; i < 4; i++) {
      await key(fixture, 'ArrowDown'); // Dec 10, 17, 24, 31
    }
    expect(focused()).toEqual({ panel: 1, label: 'Thursday, December 31, 2026' });
    await key(fixture, 'ArrowRight'); // Jan 1: leaves both months
    expect(focused()).toEqual({ panel: 1, label: 'Friday, January 1, 2027' });
    expect(titles()).toEqual(['December 2026', 'January 2027']);
    el.remove();
  });
});
