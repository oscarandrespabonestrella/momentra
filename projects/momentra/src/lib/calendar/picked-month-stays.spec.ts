import { Component, signal, viewChild } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { clickEl, createHost, press, settle } from '../testing/test-helpers';
import { InfiniteCalendarComponent } from './infinite-calendar/infinite-calendar.component';
import { MultiviewCalendarComponent, type MtrMultiviewMode } from './multiview-calendar/multiview-calendar.component';

/** Picking a day must not move the months under the user's pointer or drop keyboard focus. */

@Component({
  imports: [InfiniteCalendarComponent],
  template: `<mtr-infinite-calendar [initialDate]="start" [(value)]="value" />`,
})
class InfiniteHost {
  readonly start = new Date(2026, 10, 1);
  readonly value = signal<Date | null>(null);
  readonly calendar = viewChild.required(InfiniteCalendarComponent);
}

@Component({
  imports: [MultiviewCalendarComponent],
  template: `<mtr-multiview-calendar [views]="views()" [mode]="mode()" [initialDate]="start" [min]="min()" [(value)]="value" />`,
})
class MultiviewHost {
  readonly start = new Date(2026, 10, 1);
  readonly views = signal(2);
  readonly mode = signal<MtrMultiviewMode>('single');
  readonly min = signal<Date | null>(null);
  readonly value = signal<Date[]>([]);
}

const root = (fixture: ComponentFixture<unknown>) => fixture.nativeElement as HTMLElement;
const day = (fixture: ComponentFixture<unknown>, label: string) => root(fixture).querySelector<HTMLElement>(`button.mtr-cell[aria-label*="${label}"]`)!;
const titles = (fixture: ComponentFixture<unknown>) => Array.from(root(fixture).querySelectorAll('[role=grid]'), (g) => g.getAttribute('aria-label'));
const tabStops = (fixture: ComponentFixture<unknown>) =>
  Array.from(root(fixture).querySelectorAll('button.mtr-cell[tabindex="0"]'), (b) => b.getAttribute('aria-label'));
const button = (fixture: ComponentFixture<unknown>, name: string) =>
  Array.from(root(fixture).querySelectorAll<HTMLElement>('button')).find((b) => (b.getAttribute('aria-label') ?? b.textContent!.trim()) === name)!;

describe('infinite calendar', () => {
  it('keeps every month in place, and focus on the day, when a day is picked', async () => {
    const fixture = await createHost(InfiniteHost);
    const el = root(fixture);
    document.body.appendChild(el);
    const before = titles(fixture);
    const cell = day(fixture, 'February 15, 2027');
    cell.focus();
    await clickEl(fixture, cell);
    expect(titles(fixture)).toEqual(before);
    expect(document.activeElement).toBe(cell);
    expect(tabStops(fixture)).toEqual(['Monday, February 15, 2027']);
    el.remove();
  });

  it('brings a value written from outside into view, rendered or not', async () => {
    const fixture = await createHost(InfiniteHost);
    const header = () => root(fixture).querySelector('.mtr-inf-title')!.textContent!.trim();
    fixture.componentInstance.value.set(new Date(2027, 1, 15)); // inside the rendered months
    await settle(fixture);
    expect(header()).toBe('February 2027');
    fixture.componentInstance.value.set(new Date(2040, 4, 3)); // far outside them
    await settle(fixture);
    expect(header()).toBe('May 2040');
    expect(tabStops(fixture)).toEqual(['Thursday, May 3, 2040']);
  });

  it('stays where it is when the value is cleared', async () => {
    const fixture = await createHost(InfiniteHost);
    fixture.componentInstance.value.set(new Date(2040, 4, 3));
    await settle(fixture);
    const before = titles(fixture);
    fixture.componentInstance.value.set(null);
    await settle(fixture);
    expect(titles(fixture)).toEqual(before);
    expect(tabStops(fixture).length).toBe(1);
  });

  it('focusActiveCell() focuses the keyboard entry point', async () => {
    const fixture = await createHost(InfiniteHost);
    const el = root(fixture);
    document.body.appendChild(el);
    fixture.componentInstance.calendar().focusActiveCell();
    expect(document.activeElement!.getAttribute('aria-label')).toBe('Sunday, November 1, 2026');
    el.remove();
  });
});

describe('multiview calendar', () => {
  it('keeps its months when a day of the second one is picked', async () => {
    const fixture = await createHost(MultiviewHost);
    await clickEl(fixture, day(fixture, 'December 5, 2026'));
    expect(titles(fixture)).toEqual(['November 2026', 'December 2026']);
    expect(tabStops(fixture)).toEqual(['Saturday, December 5, 2026']);
  });

  for (const mode of ['multiple', 'range'] as const) {
    it(`keeps its months when a second day is picked after paging (${mode})`, async () => {
      const fixture = await createHost(MultiviewHost);
      fixture.componentInstance.mode.set(mode);
      await settle(fixture);
      await clickEl(fixture, day(fixture, 'November 10, 2026'));
      await clickEl(fixture, button(fixture, 'Next month'));
      await clickEl(fixture, button(fixture, 'Next month'));
      await clickEl(fixture, day(fixture, 'January 5, 2027'));
      expect(titles(fixture)).toEqual(['January 2027', 'February 2027']);
      expect(tabStops(fixture).map((name) => name!.replace(', End date', ''))).toEqual(['Tuesday, January 5, 2027']);
    });
  }

  it('moves only when a value written from outside is not visible', async () => {
    const fixture = await createHost(MultiviewHost);
    fixture.componentInstance.value.set([new Date(2026, 11, 5)]);
    await settle(fixture);
    expect(titles(fixture)).toEqual(['November 2026', 'December 2026']);
    fixture.componentInstance.value.set([new Date(2027, 5, 5)]);
    await settle(fixture);
    expect(titles(fixture)).toEqual(['June 2027', 'July 2027']);
    expect(tabStops(fixture)).toEqual(['Saturday, June 5, 2027']);
  });

  it('always has one keyboard entry point: after paging, Today, and with fewer months', async () => {
    const fixture = await createHost(MultiviewHost);
    await clickEl(fixture, button(fixture, 'Next month'));
    await clickEl(fixture, button(fixture, 'Next month'));
    expect(tabStops(fixture)).toEqual(['Friday, January 1, 2027']);
    await clickEl(fixture, button(fixture, 'Today'));
    const today = new Date();
    expect(tabStops(fixture).length).toBe(1);
    expect(tabStops(fixture)[0]).toContain(`${today.toLocaleDateString('en-US', { month: 'long' })} ${today.getDate()}, ${today.getFullYear()}`);
    await clickEl(fixture, button(fixture, 'Previous month'));
    fixture.componentInstance.views.set(1);
    await settle(fixture);
    expect(tabStops(fixture).length).toBe(1);
  });

  it('has an entry point in months before min, and arrow keys continue from the visible months', async () => {
    const fixture = await createHost(MultiviewHost);
    await clickEl(fixture, button(fixture, 'Next month'));
    await clickEl(fixture, button(fixture, 'Next month'));
    await press(fixture, root(fixture).querySelector('button.mtr-cell[tabindex="0"]')!, 'ArrowRight');
    expect(tabStops(fixture)).toEqual(['Saturday, January 2, 2027']);
    fixture.componentInstance.min.set(new Date(2027, 11, 1));
    await settle(fixture);
    expect(titles(fixture)).toEqual(['January 2027', 'February 2027']);
    expect(tabStops(fixture).length).toBe(1);
  });
});
