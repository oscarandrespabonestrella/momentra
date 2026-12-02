import { Component, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import axe from 'axe-core';
import { clickEl, createHost, overlay, press, settle } from '../../testing/test-helpers';
import { DatePickerComponent, type MtrSelectionView } from './date-picker.component';

/** `showActions`: picks in the popup stay pending until *Set*; *Cancel*, `Escape` or an outside click discard them. */

@Component({
  imports: [DatePickerComponent, ReactiveFormsModule],
  template: `
    <mtr-date-picker
      ariaLabel="Due"
      format="dd/MM/yyyy"
      [showActions]="showActions()"
      [selectionView]="selectionView()"
      [formControl]="control"
      (closed)="events.push('closed')"
    />
    <button type="button" id="outside">outside</button>
  `,
})
class Host {
  showActions = signal(true);
  selectionView = signal<MtrSelectionView>('day');
  control = new FormControl<Date | null>(new Date(2026, 10, 10));
  events: string[] = [];
}

const popup = () => overlay().querySelector<HTMLElement>('.mtr-popup');
const day = (n: number) =>
  Array.from(popup()!.querySelectorAll<HTMLButtonElement>('button.mtr-cell:not(.mtr-outside)')).find(
    (c) => c.textContent?.trim() === String(n),
  )!;
const button = (label: string) =>
  Array.from(popup()!.querySelectorAll<HTMLButtonElement>('.mtr-popup-footer button')).find((b) => b.textContent?.trim() === label)!;

async function open(showActions = true) {
  const fixture = await createHost(Host);
  const host = fixture.componentInstance;
  host.showActions.set(showActions);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  document.body.appendChild(el);
  await clickEl(fixture, el.querySelector('.mtr-toggle'));
  return { fixture, el, host, input: el.querySelector('input')! };
}

afterEach(() => {
  document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = ''));
});

describe('date picker with showActions', () => {
  it('keeps a picked day pending: the form value is unchanged and the popup stays open', async () => {
    const { fixture, el, host, input } = await open();
    await clickEl(fixture, day(20));
    expect(host.control.value).toEqual(new Date(2026, 10, 10));
    expect(input.value).toBe('10/11/2026');
    expect(popup()).not.toBeNull();
    expect(day(20).getAttribute('aria-selected')).toBe('true');
    expect(day(10).getAttribute('aria-selected')).toBe('false');
    el.remove();
  });

  it('commits the pending day with Set, closes and returns focus to the field', async () => {
    const { fixture, el, host, input } = await open();
    await clickEl(fixture, day(20));
    await clickEl(fixture, button('Set'));
    expect(host.control.value).toEqual(new Date(2026, 10, 20));
    expect(input.value).toBe('20/11/2026');
    expect(popup()).toBeNull();
    expect(document.activeElement).toBe(input);
    expect(host.control.touched).toBe(true);
    el.remove();
  });

  it('discards the pending day with Cancel', async () => {
    const { fixture, el, host, input } = await open();
    await clickEl(fixture, day(20));
    await clickEl(fixture, button('Cancel'));
    expect(host.control.value).toEqual(new Date(2026, 10, 10));
    expect(popup()).toBeNull();
    expect(document.activeElement).toBe(input);
    el.remove();
  });

  it('discards the pending day on Escape, and reopens on the committed value', async () => {
    const { fixture, el, host } = await open();
    await clickEl(fixture, day(20));
    await press(fixture, day(20), 'Escape');
    expect(popup()).toBeNull();
    expect(host.control.value).toEqual(new Date(2026, 10, 10));
    await clickEl(fixture, el.querySelector('.mtr-toggle'));
    expect(day(10).getAttribute('aria-selected')).toBe('true');
    expect(day(20).getAttribute('aria-selected')).toBe('false');
    el.remove();
  });

  it('Set without a pick just closes', async () => {
    const { fixture, el, host } = await open();
    await clickEl(fixture, button('Set'));
    expect(popup()).toBeNull();
    expect(host.control.value).toEqual(new Date(2026, 10, 10));
    el.remove();
  });

  it('also makes the Today button pending', async () => {
    const { fixture, el, host } = await open();
    await clickEl(fixture, popup()!.querySelector('.mtr-today-btn'));
    expect(host.control.value).toEqual(new Date(2026, 10, 10));
    await clickEl(fixture, button('Set'));
    const today = new Date();
    expect(host.control.value).toEqual(new Date(today.getFullYear(), today.getMonth(), today.getDate()));
    el.remove();
  });

  it('works with month selection', async () => {
    const fixture = await createHost(Host);
    const host = fixture.componentInstance;
    host.selectionView.set('month');
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    await clickEl(fixture, el.querySelector('.mtr-toggle'));
    const march = Array.from(popup()!.querySelectorAll<HTMLButtonElement>('button.mtr-cell')).find((c) => c.textContent?.includes('Mar'))!;
    await clickEl(fixture, march);
    expect(host.control.value).toEqual(new Date(2026, 10, 10));
    await clickEl(fixture, button('Set'));
    expect(host.control.value).toEqual(new Date(2026, 2, 1));
    el.remove();
  });

  it('has no axe violations with the actions shown', async () => {
    const { el } = await open();
    const results = await axe.run(overlay(), { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(results.violations.map((v) => v.id)).toEqual([]);
    el.remove();
  });

  it('shows no actions by default, and a pick commits and closes as before', async () => {
    const { fixture, el, host } = await open(false);
    expect(popup()!.querySelector('.mtr-popup-footer')).toBeNull();
    await clickEl(fixture, day(20));
    expect(host.control.value).toEqual(new Date(2026, 10, 20));
    expect(popup()).toBeNull();
    el.remove();
  });
});
