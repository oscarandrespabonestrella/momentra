import { Component, signal, viewChild } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideMomentra } from '../../core/config/momentra-config';
import { DateRangePickerComponent } from '../../ranges/date-range-picker/date-range-picker.component';
import { clickEl, createHost, overlay, press, settle } from '../../testing/test-helpers';
import { DateInputComponent } from '../date-input/date-input.component';
import { DatePickerComponent } from '../date-picker/date-picker.component';
import { DateTimePickerComponent } from '../datetime-picker/datetime-picker.component';
import { TimePickerComponent } from '../time-picker/time-picker.component';
import type { MtrPopupOpenOn } from './popup-controller';

/**
 * `openOn` (what opens the popup besides the toggle button), the public `focus()` / `blur()` methods
 * and `Alt+ArrowUp` to close.
 */

type Kind = 'date' | 'time' | 'datetime' | 'range';

@Component({
  imports: [DatePickerComponent, TimePickerComponent, DateTimePickerComponent, DateRangePickerComponent],
  template: `
    @switch (kind()) {
      @case ('date') {
        <mtr-date-picker ariaLabel="Due" [openOn]="openOn()" [(value)]="value" (opened)="events.push('opened')" />
      }
      @case ('time') {
        <mtr-time-picker ariaLabel="At" [openOn]="openOn()" (opened)="events.push('opened')" />
      }
      @case ('datetime') {
        <mtr-datetime-picker ariaLabel="When" [openOn]="openOn()" (opened)="events.push('opened')" />
      }
      @case ('range') {
        <mtr-date-range-picker ariaLabel="Stay" [openOn]="openOn()" (opened)="events.push('opened')" />
      }
    }
    <button type="button" id="after">after</button>
  `,
})
class Host {
  kind = signal<Kind>('date');
  openOn = signal<MtrPopupOpenOn | undefined>(undefined);
  value = signal<Date | null>(null);
  events: string[] = [];
}

const popup = () => overlay().querySelector<HTMLElement>('.mtr-popup');
const firstInput = (el: HTMLElement) => el.querySelector<HTMLInputElement>('input')!;

async function setup(kind: Kind, openOn?: MtrPopupOpenOn): Promise<{ fixture: ComponentFixture<Host>; el: HTMLElement; host: Host }> {
  const fixture = await createHost(Host);
  fixture.componentInstance.kind.set(kind);
  fixture.componentInstance.openOn.set(openOn);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  document.body.appendChild(el);
  return { fixture, el, host: fixture.componentInstance };
}

async function focus(fixture: ComponentFixture<unknown>, input: HTMLElement): Promise<void> {
  input.focus();
  await settle(fixture);
}

afterEach(() => {
  document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = ''));
});

for (const kind of ['date', 'time', 'datetime', 'range'] as const) {
  describe(`openOn on the ${kind} picker`, () => {
    it('defaults to the toggle button only: focus and click leave the popup closed', async () => {
      const { fixture, el } = await setup(kind);
      await focus(fixture, firstInput(el));
      await clickEl(fixture, firstInput(el));
      expect(popup()).toBeNull();
      el.remove();
    });

    it("'focus' opens on focus and keeps focus in the field", async () => {
      const { fixture, el, host } = await setup(kind, 'focus');
      const input = firstInput(el);
      await focus(fixture, input);
      expect(popup()).not.toBeNull();
      expect(host.events).toEqual(['opened']);
      expect(document.activeElement).toBe(input);
      el.remove();
    });

    it("'focus': Escape closes and the returned focus does not reopen", async () => {
      const { fixture, el, host } = await setup(kind, 'focus');
      const input = firstInput(el);
      await focus(fixture, input);
      await press(fixture, input, 'Escape');
      expect(popup()).toBeNull();
      expect(document.activeElement).toBe(input);
      expect(host.events).toEqual(['opened']);
      el.remove();
    });

    it("'focus': clicking the focused field after closing reopens it", async () => {
      const { fixture, el } = await setup(kind, 'focus');
      const input = firstInput(el);
      await focus(fixture, input);
      await press(fixture, input, 'Escape');
      await clickEl(fixture, input);
      expect(popup()).not.toBeNull();
      el.remove();
    });

    it("'click' opens on click, not on focus", async () => {
      const { fixture, el } = await setup(kind, 'click');
      const input = firstInput(el);
      await focus(fixture, input);
      expect(popup()).toBeNull();
      await clickEl(fixture, input);
      expect(popup()).not.toBeNull();
      expect(document.activeElement).toBe(input);
      el.remove();
    });

    it('Alt+ArrowDown on an open popup moves focus into it', async () => {
      const { fixture, el } = await setup(kind, 'focus');
      const input = firstInput(el);
      await focus(fixture, input);
      await press(fixture, input, 'ArrowDown', { altKey: true });
      expect(popup()!.contains(document.activeElement)).toBe(true);
      el.remove();
    });

    it('closes when focus moves from the field to the rest of the page', async () => {
      const { fixture, el } = await setup(kind, 'focus');
      const input = firstInput(el);
      await focus(fixture, input);
      const after = el.querySelector<HTMLElement>('#after')!;
      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: after }));
      after.focus();
      await settle(fixture);
      expect(popup()).toBeNull();
      el.remove();
    });

    it('closes when focus leaves from the toggle button, not when it moves within the field', async () => {
      const { fixture, el } = await setup(kind, 'focus');
      const input = firstInput(el);
      await focus(fixture, input);
      const toggleButton = el.querySelector<HTMLElement>('.mtr-toggle')!;
      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: toggleButton }));
      await settle(fixture);
      expect(popup()).not.toBeNull();
      const after = el.querySelector<HTMLElement>('#after')!;
      toggleButton.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: after }));
      await settle(fixture);
      expect(popup()).toBeNull();
      el.remove();
    });

    it('Alt+ArrowUp in the field closes the popup', async () => {
      const { fixture, el } = await setup(kind, 'focus');
      const input = firstInput(el);
      await focus(fixture, input);
      const event = await press(fixture, input, 'ArrowUp', { altKey: true });
      expect(popup()).toBeNull();
      expect(event.defaultPrevented).toBe(true);
      el.remove();
    });

    it('Alt+ArrowUp inside the popup closes it and returns focus to the field', async () => {
      const { fixture, el } = await setup(kind);
      await clickEl(fixture, el.querySelector('.mtr-toggle'));
      const inside = popup()!.contains(document.activeElement) ? (document.activeElement as HTMLElement) : popup()!;
      await press(fixture, inside, 'ArrowUp', { altKey: true });
      expect(popup()).toBeNull();
      expect(document.activeElement).toBe(firstInput(el));
      el.remove();
    });
  });
}

describe('openOn with selections', () => {
  it("'focus': picking a day closes the popup without reopening it", async () => {
    const { fixture, el, host } = await setup('date', 'focus');
    const input = firstInput(el);
    await focus(fixture, input);
    await clickEl(fixture, popup()!.querySelector('button.mtr-cell:not(.mtr-outside):not([disabled])'));
    expect(host.value()).not.toBeNull();
    expect(popup()).toBeNull();
    expect(document.activeElement).toBe(input);
    expect(host.events).toEqual(['opened']);
    el.remove();
  });

  it('the clear button does not reopen a focus-opened popup', async () => {
    const { fixture, el, host } = await setup('date', 'focus');
    host.value.set(new Date(2026, 10, 28));
    await settle(fixture);
    await clickEl(fixture, el.querySelector('.mtr-clear'));
    expect(host.value()).toBeNull();
    expect(popup()).toBeNull();
    el.remove();
  });
});

describe('global openOn', () => {
  @Component({
    imports: [DatePickerComponent],
    template: `<mtr-date-picker ariaLabel="Due" />`,
  })
  class GlobalHost {}

  it('provideMomentra({ openOn }) sets the default', async () => {
    TestBed.configureTestingModule({ providers: [provideMomentra({ openOn: 'focus' })] });
    const fixture = await createHost(GlobalHost);
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    await focus(fixture, firstInput(el));
    expect(popup()).not.toBeNull();
    el.remove();
  });
});

describe('public focus() / blur()', () => {
  @Component({
    imports: [DatePickerComponent, DateInputComponent, DateRangePickerComponent],
    template: `
      <mtr-date-input ariaLabel="Plain" />
      <mtr-date-picker ariaLabel="Due" />
      <mtr-date-range-picker ariaLabel="Stay" />
    `,
  })
  class FocusHost {
    readonly input = viewChild.required(DateInputComponent);
    readonly picker = viewChild.required(DatePickerComponent);
    readonly range = viewChild.required(DateRangePickerComponent);
  }

  it('focus() and blur() move focus to and from the text field', async () => {
    const fixture = await createHost(FocusHost);
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    const host = fixture.componentInstance;
    const [plain, due, start, end] = Array.from(el.querySelectorAll('input'));

    host.input().focus();
    expect(document.activeElement).toBe(plain);
    host.input().blur();
    expect(document.activeElement).not.toBe(plain);

    host.picker().focus();
    expect(document.activeElement).toBe(due);
    host.picker().blur();
    expect(document.activeElement).not.toBe(due);

    host.range().focus();
    expect(document.activeElement).toBe(start);
    host.range().focusEnd();
    expect(document.activeElement).toBe(end);
    host.range().blur();
    expect(document.activeElement).not.toBe(end);
    el.remove();
  });
});
