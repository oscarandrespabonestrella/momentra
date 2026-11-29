import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { DateInputComponent } from '../date-input/date-input.component';
import { DateTimeInputComponent } from '../datetime-input/datetime-input.component';
import { DateRangePickerComponent } from '../../ranges/date-range-picker/date-range-picker.component';
import type { DateRange } from '../../core/models/date-range';
import { blur, createHost, press, settle } from '../../testing/test-helpers';

/**
 * Typing a date key by key must not hand the form the intermediate dates it passes through
 * (`2026-11-2` is 2 November on the way to `2026-11-28`). A value is committed while typing only
 * once no further digit at the caret could change it; otherwise on blur, `Enter` or opening the popup.
 */

@Component({
  imports: [DateInputComponent, DateTimeInputComponent, ReactiveFormsModule],
  template: `
    <mtr-date-input id="date" ariaLabel="Date" [formControl]="date" />
    <mtr-datetime-input id="at" ariaLabel="At" [formControl]="at" />
  `,
})
class Host {
  date = new FormControl<Date | null>(null);
  at = new FormControl<Date | null>(null);
}

@Component({
  imports: [DateRangePickerComponent, ReactiveFormsModule],
  template: `<mtr-date-range-picker ariaLabel="Stay" [formControl]="stay" />`,
})
class RangeHost {
  stay = new FormControl<DateRange<Date>>({ start: null, end: null });
}

const d = (y: number, m: number, day: number, h = 0, mi = 0) => new Date(y, m, day, h, mi);
const field = (el: HTMLElement, id: string) => el.querySelector<HTMLInputElement>(`#${id} input`)!;

/** Types `text` one character at a time, with the caret at the end. */
async function typeKeys(fixture: { detectChanges(): void }, input: HTMLInputElement, text: string, from = ''): Promise<void> {
  for (let i = from.length + 1; i <= text.length; i++) {
    input.value = text.slice(0, i);
    input.setSelectionRange(i, i);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle(fixture as never);
  }
}

/** Collects the values a form control changes to (re-validation re-emits the same value; those are skipped). */
function emissions<T>(control: FormControl<T>): T[] {
  const seen: T[] = [];
  let last = JSON.stringify(control.value);
  control.valueChanges.subscribe((v) => {
    const key = JSON.stringify(v);
    if (key !== last) {
      seen.push(v);
      last = key;
    }
  });
  return seen;
}

describe('partial typing', () => {
  it('emits one value while typing a date in the display format', async () => {
    const fixture = await createHost(Host);
    const seen = emissions(fixture.componentInstance.date);
    await typeKeys(fixture, field(fixture.nativeElement, 'date'), '11/28/2026');
    expect(seen).toEqual([d(2026, 10, 28)]);
  });

  it('emits one value while typing an ISO date', async () => {
    const fixture = await createHost(Host);
    const seen = emissions(fixture.componentInstance.date);
    await typeKeys(fixture, field(fixture.nativeElement, 'date'), '2026-11-28');
    expect(seen).toEqual([d(2026, 10, 28)]);
  });

  it('commits a date that no further digit could change while still typing', async () => {
    const fixture = await createHost(Host);
    const seen = emissions(fixture.componentInstance.date);
    await typeKeys(fixture, field(fixture.nativeElement, 'date'), '2026-02-3'); // no 30th or 31st of February
    expect(seen).toEqual([d(2026, 1, 3)]);
  });

  it('commits a held-back date on blur and on Enter', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    const control = fixture.componentInstance.date;
    const input = field(el, 'date');

    await typeKeys(fixture, input, '2026-11-2');
    expect(control.value).toBeNull();
    expect(input.getAttribute('aria-invalid')).not.toBe('true'); // incomplete, not invalid
    await blur(fixture, input);
    expect(control.value).toEqual(d(2026, 10, 2));
    expect(input.value).toBe('11/02/2026');

    control.setValue(null);
    await settle(fixture);
    await typeKeys(fixture, input, '2026-11-1');
    await press(fixture, input, 'Enter');
    expect(control.value).toEqual(d(2026, 10, 1));
  });

  it('holds back an edit in the middle of the text until it is complete', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    const control = fixture.componentInstance.date;
    control.setValue(d(2026, 10, 28));
    await settle(fixture);
    const seen = emissions(control);
    const input = field(el, 'date');

    input.value = '11/2/2026'; // the user deleted the 8; the caret is after the 2
    input.setSelectionRange(4, 4);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle(fixture);
    expect(seen).toEqual([]);

    input.value = '11/29/2026';
    input.setSelectionRange(5, 5);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle(fixture);
    expect(seen).toEqual([d(2026, 10, 29)]);
  });

  it('still reports unparsable text at once', async () => {
    const fixture = await createHost(Host);
    const input = field(fixture.nativeElement, 'date');
    await typeKeys(fixture, input, '11/28/2026x');
    expect(fixture.componentInstance.date.value).toBeNull();
    expect(fixture.componentInstance.date.errors).toEqual({ mtrInvalidDate: { value: '11/28/2026x' } });
  });

  it('emits one value while typing a date and time', async () => {
    const fixture = await createHost(Host);
    const seen = emissions(fixture.componentInstance.at);
    await typeKeys(fixture, field(fixture.nativeElement, 'at'), '2026-11-28 14:35');
    expect(seen.filter((v) => v !== null)).toEqual([d(2026, 10, 28), d(2026, 10, 28, 14, 35)]);
  });

  it('emits one value per edge while typing a range', async () => {
    const fixture = await createHost(RangeHost);
    const el = fixture.nativeElement as HTMLElement;
    const seen = emissions(fixture.componentInstance.stay);
    const [start, end] = Array.from(el.querySelectorAll<HTMLInputElement>('input'));

    await typeKeys(fixture, start, '11/20/2026');
    await typeKeys(fixture, end, '11/28/2026');
    expect(seen).toEqual([
      { start: d(2026, 10, 20), end: null },
      { start: d(2026, 10, 20), end: d(2026, 10, 28) },
    ]);
  });

  it('commits a held-back range edge on blur', async () => {
    const fixture = await createHost(RangeHost);
    const el = fixture.nativeElement as HTMLElement;
    const [start] = Array.from(el.querySelectorAll<HTMLInputElement>('input'));
    await typeKeys(fixture, start, '2026-11-2');
    expect(fixture.componentInstance.stay.value?.start).toBeNull();
    await blur(fixture, start);
    expect(fixture.componentInstance.stay.value?.start).toEqual(d(2026, 10, 2));
  });
});
