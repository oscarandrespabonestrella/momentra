import { Component, signal } from '@angular/core';
import { CalendarComponent } from '../calendar/calendar/calendar.component';
import { InfiniteCalendarComponent } from '../calendar/infinite-calendar/infinite-calendar.component';
import { MultiviewCalendarComponent } from '../calendar/multiview-calendar/multiview-calendar.component';
import { isRtl, logicalArrowKey } from '../core/utils/direction';
import { DatePickerComponent } from '../inputs/date-picker/date-picker.component';
import { TimePickerComponent } from '../inputs/time-picker/time-picker.component';
import { DateRangePickerComponent } from '../ranges/date-range-picker/date-range-picker.component';
import { clickEl, createHost, overlay, press, settle } from './test-helpers';

/**
 * Right-to-left support: in RTL, ArrowLeft moves *forward* (to the next day / next list) and
 * ArrowRight moves back, and popups (rendered in the overlay container, outside the field's DOM)
 * take the direction of their field.
 */

// jsdom has no layout: the infinite calendar scrolls to its first month after rendering.
Element.prototype.scrollTo ??= function scrollTo() {};

@Component({
  imports: [CalendarComponent, MultiviewCalendarComponent, InfiniteCalendarComponent],
  template: `
    <div [attr.dir]="dir()">
      <mtr-calendar id="cal" [initialDate]="initial" />
      <mtr-multiview-calendar id="mv" [initialDate]="initial" />
      <mtr-infinite-calendar id="inf" [initialDate]="initial" />
    </div>
  `,
})
class GridsHost {
  dir = signal<'rtl' | 'ltr'>('rtl');
  initial = new Date(2026, 10, 15);
}

@Component({
  imports: [DatePickerComponent, DateRangePickerComponent, TimePickerComponent],
  template: `
    <div [attr.dir]="dir()">
      <mtr-date-picker id="dp" ariaLabel="Due" [initialDate]="initial" />
      <mtr-date-range-picker id="rp" ariaLabel="Stay" [initialDate]="initial" />
      <mtr-time-picker id="tp" ariaLabel="Start" [hourFormat]="24" [value]="time" />
    </div>
  `,
})
class PopupsHost {
  dir = signal<'rtl' | 'ltr'>('rtl');
  initial = new Date(2026, 10, 15);
  time = new Date(2026, 10, 15, 10, 30);
}

const focusedLabel = () => document.activeElement?.textContent?.trim();

async function focusDay(fixture: Parameters<typeof settle>[0], root: Element, label: string) {
  const cell = Array.from(root.querySelectorAll<HTMLButtonElement>('button.mtr-cell')).find(
    (c) => c.textContent!.trim() === label && !c.classList.contains('mtr-outside') && c.tabIndex === 0,
  )!;
  cell.focus();
  await settle(fixture);
  return cell;
}

describe('direction helpers', () => {
  it('reads the nearest dir attribute, nested directions included', () => {
    const outer = document.createElement('div');
    outer.dir = 'rtl';
    outer.innerHTML = '<span id="a"></span><div dir="ltr"><span id="b"></span></div>';
    document.body.appendChild(outer);
    expect(isRtl(outer.querySelector('#a')!)).toBe(true);
    expect(isRtl(outer.querySelector('#b')!)).toBe(false);
    outer.remove();
    expect(isRtl(document.createElement('span'))).toBe(false);
  });

  it('swaps only the horizontal arrows in RTL', () => {
    expect(logicalArrowKey('ArrowLeft', true)).toBe('ArrowRight');
    expect(logicalArrowKey('ArrowRight', true)).toBe('ArrowLeft');
    expect(logicalArrowKey('ArrowUp', true)).toBe('ArrowUp');
    expect(logicalArrowKey('ArrowLeft', false)).toBe('ArrowLeft');
  });
});

describe('calendar grids in RTL', () => {
  for (const id of ['cal', 'mv', 'inf']) {
    it(`${id}: ArrowLeft moves to the next day and ArrowRight to the previous one`, async () => {
      const fixture = await createHost(GridsHost);
      const el = fixture.nativeElement as HTMLElement;
      document.body.appendChild(el);
      const root = el.querySelector(`#${id}`)!;
      const start = await focusDay(fixture, root, '15');
      await press(fixture, start, 'ArrowLeft');
      expect(focusedLabel()).toBe('16');
      await press(fixture, document.activeElement!, 'ArrowRight');
      await press(fixture, document.activeElement!, 'ArrowRight');
      expect(focusedLabel()).toBe('14');
      el.remove();
    });
  }

  it('keeps the LTR behaviour when the direction is ltr', async () => {
    const fixture = await createHost(GridsHost);
    fixture.componentInstance.dir.set('ltr');
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    const start = await focusDay(fixture, el.querySelector('#cal')!, '15');
    await press(fixture, start, 'ArrowLeft');
    expect(focusedLabel()).toBe('14');
    el.remove();
  });
});

describe('popups in RTL', () => {
  it('gives the date picker popup the direction of its field', async () => {
    const fixture = await createHost(PopupsHost);
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    await clickEl(fixture, el.querySelector('#dp .mtr-toggle'));
    expect(overlay().querySelector('.mtr-popup')!.getAttribute('dir')).toBe('rtl');
    expect(focusedLabel()).toBe('15');
    await press(fixture, document.activeElement!, 'ArrowLeft');
    expect(focusedLabel()).toBe('16');
    el.remove();
  });

  it('gives the date range popup the direction of its field', async () => {
    const fixture = await createHost(PopupsHost);
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    await clickEl(fixture, el.querySelector('#rp .mtr-toggle'));
    expect(overlay().querySelector('.mtr-popup')!.getAttribute('dir')).toBe('rtl');
    el.remove();
  });

  it('uses an ltr popup on an ltr page', async () => {
    const fixture = await createHost(PopupsHost);
    fixture.componentInstance.dir.set('ltr');
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    await clickEl(fixture, el.querySelector('#dp .mtr-toggle'));
    expect(overlay().querySelector('.mtr-popup')!.getAttribute('dir')).toBe('ltr');
    el.remove();
  });

  it('moves between the time lists with mirrored arrows', async () => {
    const fixture = await createHost(PopupsHost);
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    await clickEl(fixture, el.querySelector('#tp .mtr-toggle'));
    const column = (id: string) => overlay().querySelector<HTMLElement>(`[data-col="${id}"]`)!;
    expect(column('hours').contains(document.activeElement)).toBe(true);
    await press(fixture, document.activeElement!, 'ArrowLeft'); // next list in RTL
    expect(column('minutes').contains(document.activeElement)).toBe(true);
    await press(fixture, document.activeElement!, 'ArrowRight'); // back
    expect(column('hours').contains(document.activeElement)).toBe(true);
    el.remove();
  });
});
