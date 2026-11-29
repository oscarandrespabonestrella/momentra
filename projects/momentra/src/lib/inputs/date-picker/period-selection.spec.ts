import { Component, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import axe from 'axe-core';
import type { CalendarView } from '../../core/utils/calendar-engine';
import { blur, clickEl, createHost, overlay, press, settle, typeText } from '../../testing/test-helpers';
import { DatePickerComponent, type MtrSelectionView } from './date-picker.component';

/** `selectionView` turns the date picker into a month or year picker; `startView` picks the opening view. */

@Component({
  imports: [DatePickerComponent, ReactiveFormsModule],
  template: `
    <mtr-date-picker
      ariaLabel="Period"
      [selectionView]="selectionView()"
      [startView]="startView()"
      [min]="min()"
      [formControl]="control"
    />
  `,
})
class Host {
  selectionView = signal<MtrSelectionView>('month');
  startView = signal<CalendarView | undefined>(undefined);
  min = signal<Date | null>(null);
  control = new FormControl<Date | null>(null);
}

const popup = () => overlay().querySelector<HTMLElement>('.mtr-popup');
const cells = () => Array.from(popup()?.querySelectorAll<HTMLButtonElement>('button.mtr-cell') ?? []);

async function setup(selectionView: MtrSelectionView, startView?: CalendarView) {
  const fixture = await createHost(Host);
  const host = fixture.componentInstance;
  host.selectionView.set(selectionView);
  host.startView.set(startView);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  document.body.appendChild(el);
  return { fixture, el, host, input: el.querySelector('input')! };
}

afterEach(() => {
  document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = ''));
});

describe('date picker with selectionView="month"', () => {
  it('shows the locale pattern without the day', async () => {
    const { el, input } = await setup('month');
    expect(input.placeholder).toBe('mm/yyyy');
    el.remove();
  });

  it('parses typed months to the first day of the month, whatever the day today', async () => {
    const { fixture, el, host, input } = await setup('month');
    await typeText(fixture, input, '02/2026');
    expect(host.control.value).toEqual(new Date(2026, 1, 1));
    await typeText(fixture, input, '2026-11');
    expect(host.control.value).toEqual(new Date(2026, 10, 1));
    await blur(fixture, input);
    expect(input.value).toBe('11/2026');
    el.remove();
  });

  it('opens on the month view and selects the first day of the picked month', async () => {
    const { fixture, el, host, input } = await setup('month');
    host.control.setValue(new Date(2026, 10, 1));
    await clickEl(fixture, el.querySelector('.mtr-toggle'));
    expect(cells().length).toBe(12);
    await clickEl(fixture, cells().find((c) => c.textContent?.includes('Mar'))!);
    expect(host.control.value).toEqual(new Date(2026, 2, 1));
    expect(popup()).toBeNull();
    expect(input.value).toBe('03/2026');
    el.remove();
  });

  it('normalizes a value written by the form to its month', async () => {
    const { fixture, el, host, input } = await setup('month');
    host.control.setValue(new Date(2026, 10, 15));
    await settle(fixture);
    expect(input.value).toBe('11/2026');
    el.remove();
  });

  it('validates min/max per month', async () => {
    const { fixture, el, host, input } = await setup('month');
    host.min.set(new Date(2026, 10, 15));
    await settle(fixture);
    await typeText(fixture, input, '11/2026');
    expect(host.control.errors).toBeNull();
    await typeText(fixture, input, '10/2026');
    expect(host.control.errors).toEqual({ mtrMinDate: minPayload(new Date(2026, 10, 15)) });
    el.remove();
  });

  it('steps by month with the arrow keys outside a segment and stays on the first day', async () => {
    const { fixture, el, host, input } = await setup('month');
    host.control.setValue(new Date(2026, 10, 1));
    await settle(fixture);
    await press(fixture, input, 'ArrowUp', { shiftKey: true });
    expect(host.control.value).toEqual(new Date(2027, 10, 1));
    el.remove();
  });
});

describe('date picker with selectionView="year"', () => {
  it('shows and parses only the year', async () => {
    const { fixture, el, host, input } = await setup('year');
    expect(input.placeholder).toBe('yyyy');
    await typeText(fixture, input, '2027');
    expect(host.control.value).toEqual(new Date(2027, 0, 1));
    await clickEl(fixture, el.querySelector('.mtr-toggle'));
    expect(cells().some((c) => c.textContent?.trim() === '2027')).toBe(true);
    expect(cells().some((c) => c.textContent?.includes('Jan'))).toBe(false);
    el.remove();
  });
});

describe('month and year pickers for assistive technology', () => {
  for (const view of ['month', 'year'] as const) {
    it(`has no axe violations with the ${view} popup open, and marks the selected ${view}`, async () => {
      const { fixture, el, host } = await setup(view);
      host.control.setValue(new Date(2026, 10, 1));
      await clickEl(fixture, el.querySelector('.mtr-toggle'));
      expect(popup()!.querySelector('[aria-selected="true"], [aria-pressed="true"]')).not.toBeNull();
      const results = await axe.run(overlay(), { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
      expect(results.violations.map((v) => v.id)).toEqual([]);
      el.remove();
    });
  }
});

describe('startView', () => {
  it('opens a day picker on the year view and drills down to days', async () => {
    const { fixture, el, host } = await setup('day', 'year');
    host.control.setValue(new Date(2026, 10, 28));
    await clickEl(fixture, el.querySelector('.mtr-toggle'));
    expect(cells().some((c) => c.textContent?.trim() === '2026')).toBe(true);
    await clickEl(fixture, cells().find((c) => c.textContent?.trim() === '2026')!);
    expect(cells().length).toBe(12); // month view
    await clickEl(fixture, cells().find((c) => c.textContent?.includes('Dec'))!);
    expect(cells().length).toBeGreaterThanOrEqual(28); // day view
    expect(host.control.value).toEqual(new Date(2026, 10, 28)); // drilling selects nothing
    el.remove();
  });

  it('never opens on a view finer than the selection view', async () => {
    const { fixture, el } = await setup('year', 'day');
    await clickEl(fixture, el.querySelector('.mtr-toggle'));
    expect(cells().some((c) => c.textContent?.includes('Jan'))).toBe(false);
    expect(cells().some((c) => /^\d{4}$/.test(c.textContent?.trim() ?? ''))).toBe(true);
    el.remove();
  });
});

/** The `mtrMinDate` payload, compared on `min` only (`actual` is the parsed month). */
function minPayload(min: Date) {
  return expect.objectContaining({ min });
}
