import { Component, viewChild } from '@angular/core';
import { FormControl, FormGroup, FormsModule, NgForm, ReactiveFormsModule, Validators } from '@angular/forms';
import { DateInputComponent } from '../../inputs/date-input/date-input.component';
import { DatePickerComponent } from '../../inputs/date-picker/date-picker.component';
import { DateRangePickerComponent } from '../../ranges/date-range-picker/date-range-picker.component';
import type { DateRange } from '../models/date-range';
import { blur, createHost, settle } from '../../testing/test-helpers';

/**
 * The visible error state (messages, `aria-invalid`, `mtr-invalid`) must follow the Angular form
 * control: touched via `markAllAsTouched()`, untouched again after `reset()`, and invalid when a
 * validator attached to the `FormControl` fails.
 */

@Component({
  imports: [DateInputComponent, DatePickerComponent, DateRangePickerComponent, ReactiveFormsModule],
  template: `
    <form [formGroup]="form">
      <mtr-date-input id="own" formControlName="own" required />
      <mtr-date-input id="external" formControlName="external" />
      <mtr-date-picker id="picker" formControlName="picker" />
      <mtr-date-range-picker id="range" formControlName="range" />
    </form>
  `,
})
class ReactiveHost {
  form = new FormGroup({
    own: new FormControl<Date | null>(null),
    external: new FormControl<Date | null>(null, Validators.required),
    picker: new FormControl<Date | null>(null, Validators.required),
    range: new FormControl<DateRange<Date> | null>(null, Validators.required),
  });
}

@Component({
  imports: [DateInputComponent, FormsModule],
  template: `<form #f="ngForm"><mtr-date-input name="due" [(ngModel)]="due" required /></form>`,
})
class TemplateHost {
  due: Date | null = null;
  readonly ngForm = viewChild.required(NgForm);
}

const host = (el: HTMLElement, id: string) => el.querySelector<HTMLElement>(`#${id}`)!;
const inputOf = (el: HTMLElement, id: string) => host(el, id).querySelector<HTMLInputElement>('input')!;
const alertOf = (el: HTMLElement, id: string) => host(el, id).querySelector('[role="alert"]');

describe('error state follows the Angular form control', () => {
  it('shows errors after markAllAsTouched() without any user interaction', async () => {
    const fixture = await createHost(ReactiveHost);
    const el = fixture.nativeElement as HTMLElement;
    expect(alertOf(el, 'own')).toBeNull();

    fixture.componentInstance.form.markAllAsTouched();
    await settle(fixture);

    expect(alertOf(el, 'own')!.textContent).toContain('required');
    expect(inputOf(el, 'own').getAttribute('aria-invalid')).toBe('true');
    expect(host(el, 'own').classList.contains('mtr-invalid')).toBe(true);
  });

  it('hides errors again after form.reset()', async () => {
    const fixture = await createHost(ReactiveHost);
    const el = fixture.nativeElement as HTMLElement;
    await blur(fixture, inputOf(el, 'own'));
    expect(alertOf(el, 'own')).not.toBeNull();

    fixture.componentInstance.form.reset();
    await settle(fixture);

    expect(alertOf(el, 'own')).toBeNull();
    expect(inputOf(el, 'own').getAttribute('aria-invalid')).toBeNull();
    expect(host(el, 'own').classList.contains('mtr-invalid')).toBe(false);
  });

  it('marks the field invalid and shows the message for a validator on the FormControl', async () => {
    const fixture = await createHost(ReactiveHost);
    const el = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.form.markAllAsTouched();
    await settle(fixture);

    for (const id of ['external', 'picker']) {
      expect(inputOf(el, id).getAttribute('aria-invalid')).toBe('true');
      expect(host(el, id).classList.contains('mtr-invalid')).toBe(true);
      expect(alertOf(el, id)!.textContent).toContain('required');
    }
    host(el, 'range')
      .querySelectorAll('input')
      .forEach((input) => expect(input.getAttribute('aria-invalid')).toBe('true'));
    expect(alertOf(el, 'range')!.textContent).toContain('required');
  });

  it('clears the external error state once the control becomes valid', async () => {
    const fixture = await createHost(ReactiveHost);
    const el = fixture.nativeElement as HTMLElement;
    const { form } = fixture.componentInstance;
    form.markAllAsTouched();
    await settle(fixture);
    expect(inputOf(el, 'external').getAttribute('aria-invalid')).toBe('true');

    form.controls.external.setValue(new Date(2026, 10, 28));
    await settle(fixture);

    expect(inputOf(el, 'external').getAttribute('aria-invalid')).toBeNull();
    expect(alertOf(el, 'external')).toBeNull();
  });

  it('works with template-driven forms', async () => {
    const fixture = await createHost(TemplateHost);
    const el = fixture.nativeElement as HTMLElement;
    await settle(fixture);
    fixture.componentInstance.ngForm().form.markAllAsTouched();
    await settle(fixture);
    expect(el.querySelector('input')!.getAttribute('aria-invalid')).toBe('true');
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('required');
  });
});
