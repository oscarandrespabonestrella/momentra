import { Component } from '@angular/core';
import { DatePickerComponent } from '../inputs/date-picker/date-picker.component';
import { DateTimePickerComponent } from '../inputs/datetime-picker/datetime-picker.component';
import { TimePickerComponent } from '../inputs/time-picker/time-picker.component';
import { DateRangePickerComponent } from '../ranges/date-range-picker/date-range-picker.component';
import { clickEl, createHost, overlay, press } from './test-helpers';

/**
 * The text inputs are plain text fields (WAI-ARIA APG "Date Picker Dialog" pattern), not comboboxes:
 * `ArrowUp`/`ArrowDown` edit the date/time segment under the caret, which a combobox would promise
 * to open the popup instead. The popup semantics live on the toggle button, and the input
 * advertises its shortcut with `aria-keyshortcuts`.
 */

@Component({
  imports: [DatePickerComponent, TimePickerComponent, DateTimePickerComponent, DateRangePickerComponent],
  template: `
    <mtr-date-picker id="date" ariaLabel="Due" />
    <mtr-time-picker id="time" ariaLabel="Start" />
    <mtr-datetime-picker id="datetime" ariaLabel="Meeting" />
    <mtr-date-range-picker id="range" ariaLabel="Stay" />
  `,
})
class Host {}

const POPUP_ONLY_ATTRIBUTES = ['role', 'aria-haspopup', 'aria-expanded', 'aria-controls', 'aria-autocomplete'];

describe('picker fields are text fields; the toggle owns the popup semantics', () => {
  for (const id of ['date', 'time', 'datetime', 'range']) {
    it(`${id}: inputs are plain text fields that advertise Alt+ArrowDown`, async () => {
      const fixture = await createHost(Host);
      const inputs = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>(`#${id} input`);
      expect(inputs.length).toBeGreaterThan(0);
      inputs.forEach((input) => {
        expect(input.type).toBe('text');
        for (const attribute of POPUP_ONLY_ATTRIBUTES) {
          expect(input.hasAttribute(attribute), `${attribute} on ${id}`).toBe(false);
        }
        expect(input.getAttribute('aria-keyshortcuts')).toBe('Alt+ArrowDown');
      });
    });

    it(`${id}: the toggle button announces and controls the popup`, async () => {
      const fixture = await createHost(Host);
      const el = fixture.nativeElement as HTMLElement;
      document.body.appendChild(el);
      const toggle = el.querySelector<HTMLButtonElement>(`#${id} .mtr-toggle`)!;
      expect(toggle.getAttribute('aria-haspopup')).toBe('dialog');
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(toggle.getAttribute('aria-controls')).toBeNull();
      await clickEl(fixture, toggle);
      const popup = overlay().querySelector<HTMLElement>('.mtr-popup')!;
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      expect(toggle.getAttribute('aria-controls')).toBe(popup.id);
      el.remove();
    });
  }

  it('still opens the popup with Alt+ArrowDown from the text field', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    const input = el.querySelector<HTMLInputElement>('#date input')!;
    input.focus();
    await press(fixture, input, 'ArrowDown', { altKey: true });
    expect(overlay().querySelector('.mtr-popup')).not.toBeNull();
    el.remove();
  });
});
