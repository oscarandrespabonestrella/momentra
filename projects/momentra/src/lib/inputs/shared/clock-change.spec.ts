import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { DateTime } from 'luxon';
import { LuxonDateAdapter } from '../../../../luxon/luxon-date-adapter';
import { MOMENTRA_DATE_ADAPTER } from '../../core/tokens/tokens';
import { createHost, press, settle } from '../../testing/test-helpers';
import { DateTimeInputComponent } from '../datetime-input/datetime-input.component';
import { DateTimePickerComponent } from '../datetime-picker/datetime-picker.component';
import { TimePickerComponent } from '../time-picker/time-picker.component';

/**
 * Stepping with the arrow keys on the day the clocks go forward. A zoned Luxon adapter gives every
 * machine the same clock change: in Madrid 02:00–02:59 does not exist on 29 March 2026.
 */

@Component({
  imports: [DateTimeInputComponent, DateTimePickerComponent, TimePickerComponent],
  template: `
    <mtr-datetime-input id="input" ariaLabel="Input" format="yyyy-MM-dd HH:mm" [(value)]="value" />
    <mtr-datetime-picker id="picker" ariaLabel="Picker" format="yyyy-MM-dd HH:mm" [(value)]="value" />
    <mtr-time-picker id="time" ariaLabel="Time" format="HH:mm" [(value)]="value" />
  `,
})
class Host {
  value = signal<DateTime | null>(null);
}

const HOUR = 11; // caret positions in yyyy-MM-dd HH:mm
const MINUTE = 14;

async function setup(zone = 'Europe/Madrid') {
  const adapter = new LuxonDateAdapter({ zone });
  TestBed.configureTestingModule({ providers: [{ provide: MOMENTRA_DATE_ADAPTER, useValue: adapter }] });
  const fixture = await createHost(Host);
  const el = fixture.nativeElement as HTMLElement;
  /** Presses `key` in the field with the caret at `caret`, starting from `from`; returns the new wall-clock time. */
  const step = async (id: string, from: string, key: string, caret: number | null, init: KeyboardEventInit = {}) => {
    fixture.componentInstance.value.set(adapter.deserialize(from));
    await settle(fixture);
    const input = el.querySelector<HTMLInputElement>(`#${id} input`)!;
    if (caret === null) {
      input.blur(); // no caret: the key steps the control's own unit
    } else {
      input.focus();
      input.setSelectionRange(caret, caret);
    }
    await press(fixture, input, key, init);
    return fixture.componentInstance.value()!.toFormat('yyyy-MM-dd HH:mm');
  };
  return { step };
}

describe('stepping the time on the day the clocks go forward', () => {
  for (const id of ['input', 'picker']) {
    it(`mtr-datetime-${id} steps back over the missing hour`, async () => {
      const { step } = await setup();
      expect(await step(id, '2026-03-29T03:00', 'ArrowDown', HOUR)).toBe('2026-03-29 01:00');
      expect(await step(id, '2026-03-29T03:30', 'ArrowDown', HOUR)).toBe('2026-03-29 01:30');
      expect(await step(id, '2026-03-29T03:00', 'ArrowDown', MINUTE)).toBe('2026-03-29 01:59');
      expect(await step(id, '2026-03-29T03:00', 'ArrowDown', null)).toBe('2026-03-29 01:59');
      expect(await step(id, '2026-03-29T03:30', 'ArrowDown', null, { ctrlKey: true })).toBe('2026-03-29 01:30');
    });

    it(`mtr-datetime-${id} still steps forward over it`, async () => {
      const { step } = await setup();
      expect(await step(id, '2026-03-29T01:00', 'ArrowUp', HOUR)).toBe('2026-03-29 03:00');
      expect(await step(id, '2026-03-29T01:59', 'ArrowUp', MINUTE)).toBe('2026-03-29 03:00');
    });

    it(`mtr-datetime-${id} steps back to the day before when midnight is missing`, async () => {
      const { step } = await setup('America/Santiago'); // 6 September 2026 starts at 01:00
      expect(await step(id, '2026-09-06T01:00', 'ArrowDown', HOUR)).toBe('2026-09-05 23:00');
      expect(await step(id, '2026-09-06T01:00', 'ArrowDown', MINUTE)).toBe('2026-09-05 23:59');
    });
  }

  it('mtr-time-picker steps back over the missing hour', async () => {
    const { step } = await setup();
    expect(await step('time', '2026-03-29T03:00', 'ArrowDown', 0)).toBe('2026-03-29 01:00');
    expect(await step('time', '2026-03-29T03:00', 'ArrowDown', null)).toBe('2026-03-29 01:59');
    expect(await step('time', '2026-03-29T03:30', 'ArrowDown', null, { shiftKey: true })).toBe('2026-03-29 01:30');
  });

  it('is unchanged on other days', async () => {
    const { step } = await setup();
    expect(await step('input', '2026-03-28T03:00', 'ArrowDown', HOUR)).toBe('2026-03-28 02:00');
    expect(await step('input', '2026-03-28T00:00', 'ArrowDown', HOUR)).toBe('2026-03-27 23:00');
    expect(await step('input', '2026-03-28T23:59', 'ArrowUp', MINUTE)).toBe('2026-03-29 00:00');
    expect(await step('time', '2026-03-28T00:00', 'ArrowDown', 0)).toBe('2026-03-28 23:00'); // wraps within the day
    expect(await step('time', '2026-03-28T00:00', 'ArrowDown', null)).toBe('2026-03-28 00:00'); // stops at midnight
  });
});
