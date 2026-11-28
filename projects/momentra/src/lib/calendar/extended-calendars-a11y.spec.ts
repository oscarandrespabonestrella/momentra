import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import axe from 'axe-core';
import { DateTimeInputComponent } from '../inputs/datetime-input/datetime-input.component';
import { clickEl, createHost, settle } from '../testing/test-helpers';
import { InfiniteCalendarComponent } from './infinite-calendar/infinite-calendar.component';
import { MultiviewCalendarComponent, type MtrMultiviewMode } from './multiview-calendar/multiview-calendar.component';

/**
 * Selection must be exposed to assistive technology the same way as in `mtr-calendar`:
 * `aria-selected` on the gridcell, `aria-pressed` on the focusable day button, and the ends of a
 * committed range named "…, Start date" / "…, End date". A hover preview is visual only.
 */

@Component({
  imports: [MultiviewCalendarComponent],
  template: `<mtr-multiview-calendar [views]="2" [mode]="mode()" [(value)]="value" [initialDate]="start" />`,
})
class MultiviewHost {
  start = new Date(2026, 10, 1);
  mode = signal<MtrMultiviewMode>('range');
  value = signal<Date[]>([]);
}

@Component({
  imports: [InfiniteCalendarComponent, DateTimeInputComponent],
  template: `
    <mtr-infinite-calendar ariaLabel="Delivery date" [(value)]="single" [initialDate]="start" />
    <mtr-datetime-input ariaLabel="Meeting" [(value)]="stamp" />
  `,
})
class OtherHost {
  start = new Date(2026, 10, 1);
  single = signal<Date | null>(null);
  stamp = signal<Date | null>(new Date(2026, 10, 1, 10, 30));
}

// jsdom has no layout: the infinite calendar scrolls to its first month after rendering.
Element.prototype.scrollTo ??= function scrollTo() {};

async function violations(root: Element): Promise<string[]> {
  const results = await axe.run(root, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  return results.violations.map((v) => `${v.id}: ${v.help} -> ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

const grids = (root: Element) => Array.from(root.querySelectorAll('table'));
const dayIn = (grid: Element, label: string) =>
  Array.from(grid.querySelectorAll<HTMLButtonElement>('button.mtr-cell')).find((b) => b.textContent!.trim() === label)!;
const selectedIn = (grid: Element) =>
  Array.from(grid.querySelectorAll('td[aria-selected="true"] button.mtr-cell')).map((b) => b.textContent!.trim());
const pressedIn = (grid: Element) =>
  Array.from(grid.querySelectorAll('button.mtr-cell[aria-pressed="true"]')).map((b) => b.textContent!.trim());
const hover = async (fixture: ComponentFixture<unknown>, el: Element) => {
  el.dispatchEvent(new MouseEvent('mouseenter'));
  await settle(fixture);
};

async function multiview(mode: MtrMultiviewMode) {
  const fixture = await createHost(MultiviewHost);
  fixture.componentInstance.mode.set(mode);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  const [nov, dec] = grids(el);
  return { fixture, el, nov, dec };
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i));

describe('multiview calendar selection for assistive technology', () => {
  it('marks every day of a committed range as selected, across both months', async () => {
    const { fixture, nov, dec } = await multiview('range');
    await clickEl(fixture, dayIn(nov, '20'));
    await clickEl(fixture, dayIn(dec, '5'));
    expect(selectedIn(nov)).toEqual(range(20, 30));
    expect(selectedIn(dec)).toEqual(range(1, 5));
    expect(pressedIn(nov)).toEqual(range(20, 30));
    expect(pressedIn(dec)).toEqual(range(1, 5));
    expect(dayIn(nov, '19').getAttribute('aria-pressed')).toBe('false');
  });

  it('names the start and the end of the range', async () => {
    const { fixture, nov, dec } = await multiview('range');
    await clickEl(fixture, dayIn(nov, '20'));
    await clickEl(fixture, dayIn(dec, '5'));
    expect(dayIn(nov, '20').getAttribute('aria-label')).toBe('Friday, November 20, 2026, Start date');
    expect(dayIn(dec, '5').getAttribute('aria-label')).toBe('Saturday, December 5, 2026, End date');
    expect(dayIn(nov, '21').getAttribute('aria-label')).toBe('Saturday, November 21, 2026');
  });

  it('reports only the start while the end is being chosen, not the hover preview', async () => {
    const { fixture, nov } = await multiview('range');
    await clickEl(fixture, dayIn(nov, '20'));
    await hover(fixture, dayIn(nov, '25'));
    expect(nov.querySelectorAll('button.mtr-cell.mtr-in-range').length).toBe(6); // preview is still drawn
    expect(selectedIn(nov)).toEqual(['20']);
    expect(pressedIn(nov)).toEqual(['20']);
    expect(dayIn(nov, '20').getAttribute('aria-label')).toBe('Friday, November 20, 2026, Start date');
  });

  it('keeps the visual selection style on the range ends only', async () => {
    const { fixture, nov } = await multiview('range');
    await clickEl(fixture, dayIn(nov, '20'));
    await clickEl(fixture, dayIn(nov, '22'));
    expect(nov.querySelectorAll('button.mtr-cell.mtr-selected').length).toBe(0);
    expect(dayIn(nov, '20').classList.contains('mtr-range-start')).toBe(true);
    expect(dayIn(nov, '22').classList.contains('mtr-range-end')).toBe(true);
  });

  it('exposes each picked day in multiple mode on the button too', async () => {
    const { fixture, nov } = await multiview('multiple');
    await clickEl(fixture, dayIn(nov, '3'));
    await clickEl(fixture, dayIn(nov, '7'));
    expect(selectedIn(nov)).toEqual(['3', '7']);
    expect(pressedIn(nov)).toEqual(['3', '7']);
  });

  it('exposes the selected day in single mode on the button too', async () => {
    const { fixture, nov } = await multiview('single');
    await clickEl(fixture, dayIn(nov, '12'));
    expect(pressedIn(nov)).toEqual(['12']);
  });

  it('has no axe violations at rest and with a range selected', async () => {
    const { fixture, el, nov, dec } = await multiview('range');
    expect(await violations(el)).toEqual([]);
    await clickEl(fixture, dayIn(nov, '20'));
    await clickEl(fixture, dayIn(dec, '5'));
    expect(await violations(el)).toEqual([]);
  });
});

describe('infinite calendar and date-time input accessibility', () => {
  it('exposes the selected day of the infinite calendar on the button too', async () => {
    const fixture = await createHost(OtherHost);
    const el = (fixture.nativeElement as HTMLElement).querySelector('mtr-infinite-calendar')!;
    const november = el.querySelector('section[data-i] table')!;
    const nov = grids(el).find((g) => g.getAttribute('aria-label') === 'November 2026') ?? november;
    await clickEl(fixture, dayIn(nov, '15'));
    expect(pressedIn(nov)).toEqual(['15']);
    expect(selectedIn(nov)).toEqual(['15']);
  });

  it('has no axe violations at rest and with a day selected', async () => {
    const fixture = await createHost(OtherHost);
    const root = fixture.nativeElement as HTMLElement;
    expect(await violations(root)).toEqual([]);
    const nov = grids(root).find((g) => g.getAttribute('aria-label') === 'November 2026')!;
    await clickEl(fixture, dayIn(nov, '15'));
    expect(await violations(root)).toEqual([]);
  });
});
