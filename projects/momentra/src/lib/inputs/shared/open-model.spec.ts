import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { DateRangePickerComponent } from '../../ranges/date-range-picker/date-range-picker.component';
import { createHost, overlay, settle } from '../../testing/test-helpers';
import { DatePickerComponent } from '../date-picker/date-picker.component';

/**
 * `[(open)]` written by the host goes through the same guarded logic as the toggle button: it
 * respects disabled/read-only, emits `opened`/`closed`, and reverts the binding when refused.
 */

@Component({
  imports: [DatePickerComponent, DateRangePickerComponent],
  template: `
    @if (kind() === 'date') {
      <mtr-date-picker
        ariaLabel="Due"
        [(open)]="open"
        [disabled]="disabled()"
        [readonly]="readonly()"
        (opened)="events.push('opened')"
        (closed)="events.push('closed')"
      />
    } @else {
      <mtr-date-range-picker
        ariaLabel="Stay"
        [(open)]="open"
        [disabled]="disabled()"
        [readonly]="readonly()"
        (opened)="events.push('opened')"
        (closed)="events.push('closed')"
      />
    }
  `,
})
class Host {
  kind = signal<'date' | 'range'>('date');
  open = signal(false);
  disabled = signal(false);
  readonly = signal(false);
  events: string[] = [];
}

const popup = () => overlay().querySelector('.mtr-popup');
const toggle = (el: HTMLElement) => el.querySelector<HTMLButtonElement>('.mtr-toggle')!;

async function setup(kind: 'date' | 'range'): Promise<{ fixture: ComponentFixture<Host>; el: HTMLElement; host: Host }> {
  const fixture = await createHost(Host);
  fixture.componentInstance.kind.set(kind);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  document.body.appendChild(el);
  return { fixture, el, host: fixture.componentInstance };
}

for (const kind of ['date', 'range'] as const) {
  describe(`[(open)] on the ${kind} picker`, () => {
    it('opens through the guarded logic when the host sets it', async () => {
      const { fixture, el, host } = await setup(kind);
      host.open.set(true);
      await settle(fixture);
      expect(popup()).not.toBeNull();
      expect(host.events).toEqual(['opened']);
      expect(toggle(el).getAttribute('aria-expanded')).toBe('true');
      el.remove();
    });

    it('closes and emits closed when the host clears it', async () => {
      const { fixture, el, host } = await setup(kind);
      host.open.set(true);
      await settle(fixture);
      host.open.set(false);
      await settle(fixture);
      expect(popup()).toBeNull();
      expect(host.events).toEqual(['opened', 'closed']);
      expect(toggle(el).getAttribute('aria-expanded')).toBe('false');
      el.remove();
    });

    it('refuses to open while disabled and reverts the binding', async () => {
      const { fixture, el, host } = await setup(kind);
      host.disabled.set(true);
      await settle(fixture);
      host.open.set(true);
      await settle(fixture);
      expect(popup()).toBeNull();
      expect(host.open()).toBe(false);
      expect(host.events).toEqual([]);
      el.remove();
    });

    it('refuses to open while read-only and reverts the binding', async () => {
      const { fixture, el, host } = await setup(kind);
      host.readonly.set(true);
      await settle(fixture);
      host.open.set(true);
      await settle(fixture);
      expect(popup()).toBeNull();
      expect(host.open()).toBe(false);
      el.remove();
    });

    it('closes when the field becomes disabled while open', async () => {
      const { fixture, el, host } = await setup(kind);
      host.open.set(true);
      await settle(fixture);
      host.disabled.set(true);
      await settle(fixture);
      expect(popup()).toBeNull();
      expect(host.open()).toBe(false);
      expect(host.events).toEqual(['opened', 'closed']);
      el.remove();
    });

    it('reports toggle-button opening back to the host binding', async () => {
      const { fixture, el, host } = await setup(kind);
      toggle(el).click();
      await settle(fixture);
      expect(host.open()).toBe(true);
      expect(host.events).toEqual(['opened']);
      el.remove();
    });
  });
}
