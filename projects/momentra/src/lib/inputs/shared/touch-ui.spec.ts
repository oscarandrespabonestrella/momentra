import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { provideMomentra, type MtrTouchUi } from '../../core/config/momentra-config';
import { DateRangePickerComponent } from '../../ranges/date-range-picker/date-range-picker.component';
import { clickEl, createHost, overlay, settle } from '../../testing/test-helpers';
import { DatePickerComponent } from '../date-picker/date-picker.component';
import { DateTimePickerComponent } from '../datetime-picker/datetime-picker.component';
import { TimePickerComponent } from '../time-picker/time-picker.component';

/** `touchUi`: the popup becomes a bottom sheet over a backdrop. */

type Kind = 'date' | 'time' | 'datetime' | 'range';

@Component({
  imports: [DatePickerComponent, TimePickerComponent, DateTimePickerComponent, DateRangePickerComponent],
  template: `
    @switch (kind()) {
      @case ('date') {
        <mtr-date-picker ariaLabel="Due" [touchUi]="touchUi()" />
      }
      @case ('time') {
        <mtr-time-picker ariaLabel="At" [touchUi]="touchUi()" />
      }
      @case ('datetime') {
        <mtr-datetime-picker ariaLabel="When" [touchUi]="touchUi()" />
      }
      @case ('range') {
        <mtr-date-range-picker ariaLabel="Stay" [touchUi]="touchUi()" />
      }
    }
  `,
})
class Host {
  kind = signal<Kind>('date');
  touchUi = signal<MtrTouchUi | undefined>(undefined);
}

const popup = () => overlay().querySelector<HTMLElement>('.mtr-popup');
const backdrop = () => overlay().querySelector<HTMLElement>('.cdk-overlay-backdrop');

async function open(kind: Kind, touchUi: MtrTouchUi | undefined) {
  const fixture = await createHost(Host);
  fixture.componentInstance.kind.set(kind);
  fixture.componentInstance.touchUi.set(touchUi);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  document.body.appendChild(el);
  await clickEl(fixture, el.querySelector('.mtr-toggle'));
  return { fixture, el };
}

function mockMatchMedia(matches: boolean): void {
  window.matchMedia = ((query: string) => ({ matches, media: query })) as unknown as typeof window.matchMedia;
}

const originalMatchMedia = window.matchMedia;
afterEach(() => {
  window.matchMedia = originalMatchMedia;
  document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = ''));
});

for (const kind of ['date', 'time', 'datetime', 'range'] as const) {
  describe(`touchUi on the ${kind} picker`, () => {
    it('opens a bottom sheet over a backdrop, with focus inside', async () => {
      const { el } = await open(kind, true);
      expect(popup()!.classList).toContain('mtr-touch');
      expect(backdrop()).not.toBeNull();
      expect(popup()!.contains(document.activeElement)).toBe(true);
      el.remove();
    });

    it('closes when the backdrop is clicked', async () => {
      const { fixture, el } = await open(kind, true);
      await clickEl(fixture, backdrop());
      expect(popup()).toBeNull();
      el.remove();
    });

    it('keeps the anchored popup without backdrop by default', async () => {
      const { el } = await open(kind, undefined);
      expect(popup()!.classList).not.toContain('mtr-touch');
      expect(backdrop()).toBeNull();
      el.remove();
    });
  });
}

describe("touchUi: 'auto'", () => {
  it('uses the bottom sheet on a small touch screen', async () => {
    mockMatchMedia(true);
    const { el } = await open('date', 'auto');
    expect(popup()!.classList).toContain('mtr-touch');
    el.remove();
  });

  it('keeps the anchored popup elsewhere', async () => {
    mockMatchMedia(false);
    const { el } = await open('date', 'auto');
    expect(popup()!.classList).not.toContain('mtr-touch');
    el.remove();
  });

  it('keeps the anchored popup where matchMedia is missing', async () => {
    (window as { matchMedia?: unknown }).matchMedia = undefined;
    const { el } = await open('date', 'auto');
    expect(popup()!.classList).not.toContain('mtr-touch');
    el.remove();
  });
});

describe('global touchUi', () => {
  @Component({ imports: [DatePickerComponent], template: `<mtr-date-picker ariaLabel="Due" />` })
  class GlobalHost {}

  it('provideMomentra({ touchUi }) sets the default', async () => {
    TestBed.configureTestingModule({ providers: [provideMomentra({ touchUi: true })] });
    const fixture = await createHost(GlobalHost);
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    await clickEl(fixture, el.querySelector('.mtr-toggle'));
    expect(popup()!.classList).toContain('mtr-touch');
    el.remove();
  });
});

describe('touchUi accessibility', () => {
  it('has no axe violations in the bottom sheet', async () => {
    const { el } = await open('date', true);
    const results = await axe.run(overlay(), { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(results.violations.map((v) => v.id)).toEqual([]);
    el.remove();
  });
});
