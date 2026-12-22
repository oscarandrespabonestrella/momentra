import { Component, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { blur, createHost, press, settle, typeText } from '../../testing/test-helpers';
import { DateRangePickerComponent } from './date-range-picker.component';

const d = (y: number, m: number, day: number) => new Date(y, m, day);

@Component({
  imports: [DateRangePickerComponent],
  template: `
    <mtr-date-range-picker format="yyyy-MM-dd" [(value)]="range" [min]="min()" [max]="max()" [readonly]="readonly()" [maxRangeLength]="maxLength()" />
  `,
})
class Host {
  range = signal<{ start: Date | null; end: Date | null }>({ start: null, end: null });
  min = signal<Date | null>(null);
  max = signal<Date | null>(null);
  readonly = signal(false);
  maxLength = signal<number | null>(null);
}

async function setup() {
  const fixture = await createHost(Host);
  const el = fixture.nativeElement as HTMLElement;
  document.body.appendChild(el);
  const [start, end] = Array.from(el.querySelectorAll<HTMLInputElement>('input'));
  const host = fixture.componentInstance;
  const set = async (from: Date | null, to: Date | null) => {
    host.range.set({ start: from, end: to });
    await settle(fixture);
  };
  const at = (input: HTMLInputElement, caret: number) => {
    input.focus();
    input.setSelectionRange(caret, caret);
  };
  return { fixture, host, start, end, set, at, remove: () => el.remove() };
}

describe('date range picker: ↑/↓ in the inputs', () => {
  it('step the part of the date under the caret, in that input only', async () => {
    const { fixture, start, end, set, at, remove } = await setup();
    await set(d(2026, 10, 14), d(2026, 10, 20));
    at(start, 9);
    const event = await press(fixture, start, 'ArrowUp');
    expect(event.defaultPrevented).toBe(true);
    expect([start.value, end.value]).toEqual(['2026-11-15', '2026-11-20']);
    expect([start.selectionStart, start.selectionEnd]).toEqual([8, 10]);
    at(end, 6);
    await press(fixture, end, 'ArrowUp');
    expect([start.value, end.value]).toEqual(['2026-11-15', '2026-12-20']);
    at(end, 2);
    await press(fixture, end, 'ArrowDown');
    expect(end.value).toBe('2025-12-20');
    remove();
  });

  it('step by a month with Shift and by a year with Ctrl', async () => {
    const { fixture, start, set, at, remove } = await setup();
    await set(d(2026, 10, 14), d(2027, 10, 20));
    at(start, 9);
    await press(fixture, start, 'ArrowUp', { shiftKey: true });
    expect(start.value).toBe('2026-12-14');
    await press(fixture, start, 'ArrowDown', { ctrlKey: true });
    expect(start.value).toBe('2025-12-14');
    remove();
  });

  it('start from the typed text, stay inside min and max, and from the other end when empty', async () => {
    const { fixture, host, start, end, set, at, remove } = await setup();
    await typeText(fixture, start, '2026-11-2');
    at(start, 9);
    await press(fixture, start, 'ArrowUp');
    expect(start.value).toBe('2026-11-03');
    at(end, 0);
    await press(fixture, end, 'ArrowUp');
    expect(end.value).toBe('2026-11-04');

    host.min.set(d(2026, 10, 10));
    host.max.set(d(2026, 10, 20));
    await set(d(2026, 10, 10), d(2026, 10, 20));
    at(start, 9);
    await press(fixture, start, 'ArrowDown');
    at(end, 9);
    await press(fixture, end, 'ArrowUp');
    expect([start.value, end.value]).toEqual(['2026-11-10', '2026-11-20']);
    remove();
  });

  it('do nothing when read-only', async () => {
    const { fixture, host, start, set, at, remove } = await setup();
    host.readonly.set(true);
    await set(d(2026, 10, 14), d(2026, 10, 20));
    at(start, 9);
    await press(fixture, start, 'ArrowUp');
    expect(start.value).toBe('2026-11-14');
    remove();
  });
});

describe('date range picker: aria-invalid', () => {
  const state = (...inputs: HTMLInputElement[]) => inputs.map((i) => i.getAttribute('aria-invalid') === 'true');

  it('marks only the end that is wrong', async () => {
    const { fixture, host, start, end, set, remove } = await setup();
    await typeText(fixture, start, '2026-11-14');
    await typeText(fixture, end, 'nope');
    await blur(fixture, end);
    expect(state(start, end)).toEqual([false, true]);
    expect([start, end].map((i) => i.hasAttribute('aria-describedby'))).toEqual([false, true]);

    await typeText(fixture, end, '');
    await blur(fixture, end);
    expect(state(start, end)).toEqual([false, true]); // missing

    host.min.set(d(2026, 10, 10));
    await set(d(2026, 10, 1), d(2026, 10, 20));
    expect(state(start, end)).toEqual([true, false]); // before min
    await set(d(2026, 10, 1), d(2026, 10, 2));
    expect(state(start, end)).toEqual([true, true]);
    remove();
  });

  it('marks both ends when the range itself is wrong', async () => {
    const { fixture, host, start, end, set, remove } = await setup();
    await blur(fixture, start);
    await set(d(2026, 10, 20), d(2026, 10, 10));
    expect(state(start, end)).toEqual([true, true]);
    host.maxLength.set(3);
    await set(d(2026, 10, 10), d(2026, 10, 20));
    expect(state(start, end)).toEqual([true, true]);
    remove();
  });

  it('keeps its state while the user types', async () => {
    const { fixture, start, end, set, remove } = await setup();
    await set(d(2026, 10, 14), d(2026, 10, 20));
    await blur(fixture, start);
    await typeText(fixture, end, '2026-1x');
    expect(state(start, end)).toEqual([false, false]);
    await blur(fixture, end);
    expect(state(start, end)).toEqual([false, true]);
    remove();
  });

  it('follows the validators of separate start and end controls', async () => {
    @Component({
      imports: [DateRangePickerComponent, ReactiveFormsModule],
      template: `<mtr-date-range-picker [formGroup]="group" />`,
    })
    class GroupHost {
      group = new FormGroup({
        start: new FormControl<Date | null>(d(2026, 10, 14)),
        end: new FormControl<Date | null>(d(2026, 10, 20), [Validators.required, () => ({ closed: true })]),
      });
    }
    const fixture = await createHost(GroupHost);
    fixture.componentInstance.group.markAllAsTouched();
    await settle(fixture);
    const inputs = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input');
    expect(state(...Array.from(inputs))).toEqual([false, true]);
  });
});
