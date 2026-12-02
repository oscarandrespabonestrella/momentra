import { Component } from '@angular/core';
import { createHost, settle } from '../../testing/test-helpers';
import { CalendarComponent } from '../calendar/calendar.component';
import { InfiniteCalendarComponent } from '../infinite-calendar/infinite-calendar.component';
import { MultiviewCalendarComponent } from '../multiview-calendar/multiview-calendar.component';

/**
 * The three day grids (calendar, multiview, infinite) share their cell markup, so a day in the same
 * state exposes the same classes and ARIA in each.
 */

const nov = new Date(2026, 10, 1);
const selected = new Date(2026, 10, 10);
const disabled = (d: Date) => d.getMonth() === 10 && d.getDate() === 12;

@Component({
  imports: [CalendarComponent, MultiviewCalendarComponent, InfiniteCalendarComponent],
  template: `
    <mtr-calendar id="cal" ariaLabel="Calendar" [value]="selected" [initialDate]="nov" [disabledDates]="disabled" />
    <mtr-multiview-calendar id="mv" ariaLabel="Multiview" [views]="1" [value]="[selected]" [initialDate]="nov" [disabledDates]="disabled" />
    <mtr-infinite-calendar id="inf" ariaLabel="Infinite" [value]="selected" [initialDate]="nov" [disabledDates]="disabled" />
  `,
})
class Host {
  nov = nov;
  selected = selected;
  disabled = disabled;
}

/** The first November day button labelled `n` in the grid of `id` (the infinite calendar shows several months). */
function dayButton(root: HTMLElement, id: string, n: number): HTMLButtonElement {
  const grids = Array.from(root.querySelectorAll<HTMLTableElement>(`#${id} table[role="grid"]`));
  const november = grids.find((g) => /November 2026/.test(g.getAttribute('aria-label') ?? '')) ?? grids[0];
  return Array.from(november.querySelectorAll<HTMLButtonElement>('button.mtr-cell:not(.mtr-outside)')).find(
    (b) => b.textContent?.trim() === String(n),
  )!;
}

/** The parts of a cell's markup that must match across the grids. */
function semantics(button: HTMLButtonElement) {
  const td = button.closest('td')!;
  return {
    type: button.getAttribute('type'),
    classes: ['mtr-selected', 'mtr-disabled', 'mtr-today'].filter((c) => button.classList.contains(c)),
    role: button.getAttribute('role'),
    selected: button.getAttribute('aria-selected'),
    pressed: button.getAttribute('aria-pressed'),
    current: button.getAttribute('aria-current'),
    disabled: button.getAttribute('aria-disabled'),
    label: button.getAttribute('aria-label'),
    tdRole: td.getAttribute('role'),
  };
}

describe('shared calendar cell markup', () => {
  it('exposes the same semantics for a selected, a disabled and a plain day in all three grids', async () => {
    const fixture = await createHost(Host);
    await settle(fixture);
    const root = fixture.nativeElement as HTMLElement;
    for (const day of [10, 12, 13]) {
      const reference = semantics(dayButton(root, 'cal', day));
      expect(semantics(dayButton(root, 'mv', day))).toEqual(reference);
      expect(semantics(dayButton(root, 'inf', day))).toEqual(reference);
    }
    // The focused button is the gridcell (so NVDA enters focus mode); the <td> is presentational.
    expect(semantics(dayButton(root, 'cal', 10))).toMatchObject({ classes: ['mtr-selected'], role: 'gridcell', selected: 'true', pressed: null, tdRole: 'none' });
    expect(semantics(dayButton(root, 'cal', 12))).toMatchObject({ classes: ['mtr-disabled'], disabled: 'true' });
    expect(semantics(dayButton(root, 'cal', 13))).toMatchObject({ classes: [], selected: 'false', disabled: null });
  });
});
