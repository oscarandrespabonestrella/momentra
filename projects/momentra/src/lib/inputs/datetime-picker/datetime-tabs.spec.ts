import { Component } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { clickEl, createHost, overlay, press, settle, typeText } from '../../testing/test-helpers';
import { DateTimePickerComponent } from './datetime-picker.component';

/** `layout="tabs"`: everything must work from the keyboard, and only *Set* keeps the changes. */
@Component({
  imports: [DateTimePickerComponent, ReactiveFormsModule],
  template: `<mtr-datetime-picker ariaLabel="When" layout="tabs" format="yyyy-MM-dd HH:mm" openOn="click" [formControl]="when" />`,
})
class Host {
  readonly when = new FormControl<Date | null>(new Date(2026, 10, 10, 9, 30));
}

const field = (fixture: ComponentFixture<unknown>) => (fixture.nativeElement as HTMLElement).querySelector('input')!;
const tabs = () => Array.from(overlay().querySelectorAll<HTMLElement>('[role=tab]'));
const active = () => document.activeElement as HTMLElement;
const day = (label: string) => overlay().querySelector<HTMLElement>(`button.mtr-cell[aria-label*="${label}"]`);
const isOpen = () => overlay().querySelector('[role=dialog]') !== null;

describe('mtr-datetime-picker layout="tabs"', () => {
  let fixture: ComponentFixture<Host>;
  let el: HTMLElement;
  beforeEach(async () => {
    fixture = await createHost(Host);
    el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    field(fixture).focus();
    await press(fixture, field(fixture), 'ArrowDown', { altKey: true });
  });
  afterEach(() => el.remove());

  it('moves focus to the selected day when it opens', () => {
    expect(active().getAttribute('aria-label')).toBe('Tuesday, November 10, 2026');
  });

  it('moves focus to the time lists after a day is picked', async () => {
    await clickEl(fixture, day('November 12, 2026'));
    expect(active().getAttribute('role')).toBe('option');
    expect(active().closest('[role=listbox]')!.getAttribute('aria-label')).toBe('Hours');
  });

  it('switches tabs with the arrow keys, Home and End', async () => {
    tabs()[0].focus();
    for (const [key, selected] of [['ArrowRight', 1], ['ArrowRight', 0], ['ArrowLeft', 1], ['Home', 0], ['End', 1]] as const) {
      await press(fixture, active(), key);
      expect(tabs().map((t) => t.getAttribute('aria-selected'))).toEqual(selected ? ['false', 'true'] : ['true', 'false']);
      expect(active()).toBe(tabs()[selected]);
    }
  });

  it('Escape discards what was picked', async () => {
    await clickEl(fixture, day('November 12, 2026'));
    await press(fixture, active(), 'Escape');
    expect(isOpen()).toBe(false);
    expect(fixture.componentInstance.when.value).toEqual(new Date(2026, 10, 10, 9, 30));
    expect(field(fixture).value).toBe('2026-11-10 09:30');
  });

  it('an outside click discards what was picked', async () => {
    await clickEl(fixture, day('November 12, 2026'));
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle(fixture);
    expect(isOpen()).toBe(false);
    expect(fixture.componentInstance.when.value).toEqual(new Date(2026, 10, 10, 9, 30));
  });

  it('Set keeps it', async () => {
    await clickEl(fixture, day('November 12, 2026'));
    await clickEl(fixture, overlay().querySelector('.mtr-btn-primary'));
    expect(isOpen()).toBe(false);
    expect(fixture.componentInstance.when.value).toEqual(new Date(2026, 10, 12, 9, 30));
  });

  it('keeps text typed in the field while the popup is open', async () => {
    await press(fixture, active(), 'Escape');
    await clickEl(fixture, field(fixture)); // openOn="click": focus stays in the field
    expect(isOpen()).toBe(true);
    await typeText(fixture, field(fixture), '2026-11-20 10:45');
    await press(fixture, field(fixture), 'Escape');
    expect(fixture.componentInstance.when.value).toEqual(new Date(2026, 10, 20, 10, 45));
  });
});
