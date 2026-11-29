import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { CalendarComponent } from '../../calendar/calendar/calendar.component';
import { DateInputComponent } from '../../inputs/date-input/date-input.component';
import { createHost, settle } from '../../testing/test-helpers';
import { MomentraSettings } from './momentra-settings';

/** `MomentraSettings.locale` switches the global locale at runtime, like `theme`. */

@Component({
  imports: [CalendarComponent, DateInputComponent, ReactiveFormsModule],
  template: `
    <mtr-calendar id="global" [initialDate]="initial" />
    <mtr-calendar id="pinned" locale="es-ES" [initialDate]="initial" />
    <mtr-date-input ariaLabel="Due" [formControl]="due" />
  `,
})
class Host {
  initial = new Date(2026, 10, 15);
  due = new FormControl<Date | null>(new Date(2026, 10, 28));
}

describe('runtime global locale', () => {
  it('re-renders components without their own locale when MomentraSettings.locale changes', async () => {
    const fixture = await createHost(Host);
    const el = fixture.nativeElement as HTMLElement;
    const settings = TestBed.inject(MomentraSettings);
    const today = (id: string) => el.querySelector(`#${id} .mtr-today-btn`)!.textContent!.trim();
    const input = el.querySelector<HTMLInputElement>('mtr-date-input input')!;

    expect(settings.locale()).toBe('en-US');
    expect(today('global')).toBe('Today');
    expect(input.value).toBe('11/28/2026');

    settings.locale.set('fr-FR');
    await settle(fixture);

    expect(today('global')).toBe('Aujourd’hui');
    expect(el.querySelector('#global .mtr-title')!.textContent!.trim()).toBe('novembre 2026');
    expect(input.value).toBe('28/11/2026');
    expect(input.placeholder).toBe('dd/mm/yyyy');
    expect(today('pinned')).toBe('Hoy'); // an explicit locale input wins
  });
});
