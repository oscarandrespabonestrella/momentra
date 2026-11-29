import { Component, signal } from '@angular/core';
import { DatePickerComponent } from '../date-picker/date-picker.component';
import { DateRangePickerComponent } from '../../ranges/date-range-picker/date-range-picker.component';
import type { MtrPopupOpenOn } from './popup-controller';
import { clickEl, createHost, overlay, press, settle } from '../../testing/test-helpers';

/**
 * Where focus goes when a popup closes: an outside click that started with focus inside the popup
 * returns it to the field (instead of dropping it on `<body>`), and the range picker returns it to
 * the edge that was being edited.
 */

@Component({
  imports: [DatePickerComponent],
  template: `
    <mtr-date-picker ariaLabel="Due" [openOn]="openOn()" [touchUi]="touch()" />
    <p class="outside">Some text</p>
    <input class="other" aria-label="Other" />
    <section class="landmark" tabindex="-1"><p class="inside-landmark">Skip-link target</p></section>
  `,
})
class PickerHost {
  openOn = signal<MtrPopupOpenOn>('toggle');
  touch = signal(false);
}

@Component({
  imports: [DateRangePickerComponent],
  template: `
    <mtr-date-range-picker ariaLabel="Stay" />
    <p class="outside">Some text</p>
  `,
})
class RangeHost {}

/** A pointer click the way a browser delivers it: focus moves first, then pointerdown and click. */
async function clickOutside(fixture: Parameters<typeof settle>[0], target: HTMLElement): Promise<void> {
  const focusable = target.closest<HTMLElement>('input, button, [tabindex]');
  if (focusable) {
    focusable.focus(); // the browser focuses the nearest focusable ancestor, even tabindex="-1"
  } else {
    (document.activeElement as HTMLElement | null)?.blur(); // a non-focusable target drops focus on <body>
  }
  target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
  target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  target.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await settle(fixture);
}

const popupOpen = () => overlay().querySelector('.mtr-popup') !== null;

describe('focus return', () => {
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = '')));

  it('returns focus to the field after an outside click that started in the popup', async () => {
    const fixture = await createHost(PickerHost);
    const el = fixture.nativeElement as HTMLElement;
    await clickEl(fixture, el.querySelector('.mtr-toggle'));
    expect(overlay().contains(document.activeElement)).toBe(true);

    await clickOutside(fixture, el.querySelector<HTMLElement>('.outside')!);

    expect(popupOpen()).toBe(false);
    expect(document.activeElement).toBe(el.querySelector('mtr-date-picker input'));
  });

  it('treats focus on a non-interactive container (tabindex="-1") as lost', async () => {
    const fixture = await createHost(PickerHost);
    const el = fixture.nativeElement as HTMLElement;
    await clickEl(fixture, el.querySelector('.mtr-toggle'));

    await clickOutside(fixture, el.querySelector<HTMLElement>('.inside-landmark')!);

    expect(popupOpen()).toBe(false);
    expect(document.activeElement).toBe(el.querySelector('mtr-date-picker input'));
  });

  it('leaves focus on a focusable element the outside click landed on', async () => {
    const fixture = await createHost(PickerHost);
    const el = fixture.nativeElement as HTMLElement;
    await clickEl(fixture, el.querySelector('.mtr-toggle'));
    const other = el.querySelector<HTMLInputElement>('.other')!;

    await clickOutside(fixture, other);

    expect(popupOpen()).toBe(false);
    expect(document.activeElement).toBe(other);
  });

  it('does not pull focus back when it was in the field, not the popup', async () => {
    const fixture = await createHost(PickerHost);
    const el = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.openOn.set('focus');
    await settle(fixture);
    const input = el.querySelector<HTMLInputElement>('mtr-date-picker input')!;
    input.focus();
    await settle(fixture);
    expect(popupOpen()).toBe(true);

    await clickOutside(fixture, el.querySelector<HTMLElement>('.outside')!);

    expect(popupOpen()).toBe(false);
    expect(document.activeElement).not.toBe(input);
  });

  it('does not refocus the field when the bottom sheet closes (no on-screen keyboard)', async () => {
    const fixture = await createHost(PickerHost);
    const el = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.touch.set(true);
    await settle(fixture);
    await clickEl(fixture, el.querySelector('.mtr-toggle'));

    await clickOutside(fixture, el.querySelector<HTMLElement>('.outside')!);

    expect(popupOpen()).toBe(false);
    expect(document.activeElement).not.toBe(el.querySelector('mtr-date-picker input'));
  });

  describe('range picker', () => {
    it('returns focus to the end input when the popup was opened from it', async () => {
      const fixture = await createHost(RangeHost);
      const el = fixture.nativeElement as HTMLElement;
      const [, end] = Array.from(el.querySelectorAll<HTMLInputElement>('input'));
      end.focus();
      await press(fixture, end, 'ArrowDown', { altKey: true });
      expect(overlay().contains(document.activeElement)).toBe(true);

      await press(fixture, document.activeElement!, 'Escape');

      expect(popupOpen()).toBe(false);
      expect(document.activeElement).toBe(end);
    });

    it('returns focus to the edge being edited after an outside click', async () => {
      const fixture = await createHost(RangeHost);
      const el = fixture.nativeElement as HTMLElement;
      const [, end] = Array.from(el.querySelectorAll<HTMLInputElement>('input'));
      end.focus();
      await press(fixture, end, 'ArrowDown', { altKey: true });

      await clickOutside(fixture, el.querySelector<HTMLElement>('.outside')!);

      expect(popupOpen()).toBe(false);
      expect(document.activeElement).toBe(end);
    });

    it('still returns focus to the start input by default', async () => {
      const fixture = await createHost(RangeHost);
      const el = fixture.nativeElement as HTMLElement;
      const [start] = Array.from(el.querySelectorAll<HTMLInputElement>('input'));
      await clickEl(fixture, el.querySelector('.mtr-toggle'));

      await press(fixture, document.activeElement!, 'Escape');

      expect(document.activeElement).toBe(start);
    });
  });
});
