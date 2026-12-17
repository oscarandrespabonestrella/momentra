import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { DatePickerComponent } from '../../inputs/date-picker/date-picker.component';
import { DateRangePickerComponent } from '../../ranges/date-range-picker/date-range-picker.component';
import { createHost, settle, typeText } from '../../testing/test-helpers';
import type { DateRange } from '../models/date-range';

/**
 * A control must emit `valueChanges` once per change, like any other Angular control: apps autosave,
 * fetch or normalise from it.
 */
@Component({
  imports: [DatePickerComponent, DateRangePickerComponent, ReactiveFormsModule],
  template: `
    <mtr-date-picker format="yyyy-MM-dd" [formControl]="date" [min]="min()" />
    <mtr-date-range-picker format="yyyy-MM-dd" [formControl]="stay" [disabledDates]="booked" [allowDisabledInRange]="allow()" />
    <mtr-date-range-picker format="yyyy-MM-dd" [formGroup]="group" />
  `,
})
class Host {
  readonly date = new FormControl<Date | null>(null);
  readonly stay = new FormControl<DateRange<Date> | null>(null);
  readonly group = new FormGroup({ start: new FormControl<Date | null>(null), end: new FormControl<Date | null>(null) });
  readonly min = signal<Date | null>(null);
  readonly allow = signal(true);
  readonly booked = [new Date(2026, 10, 12)];
  readonly log: unknown[] = [];
  readonly groupLog: unknown[] = [];
  constructor() {
    this.date.valueChanges.subscribe((v) => this.log.push(v));
    this.group.valueChanges.subscribe((v) => this.groupLog.push(v));
  }
}

const input = (fixture: ComponentFixture<unknown>) => (fixture.nativeElement as HTMLElement).querySelector('input')!;
const NOV_5 = new Date(2026, 10, 5);

describe('valueChanges', () => {
  it('does not emit when the form is created', async () => {
    const fixture = await createHost(Host);
    await settle(fixture);
    expect(fixture.componentInstance.log).toEqual([]);
    expect(fixture.componentInstance.groupLog).toEqual([]);
  });

  it('emits once for a typed date', async () => {
    const fixture = await createHost(Host);
    await typeText(fixture, input(fixture), '2026-11-28');
    expect(fixture.componentInstance.log).toEqual([new Date(2026, 10, 28)]);
  });

  it('emits once for setValue(), and not at all with emitEvent: false', async () => {
    const fixture = await createHost(Host);
    const { date, log } = fixture.componentInstance;
    date.setValue(NOV_5);
    await settle(fixture);
    expect(log).toEqual([NOV_5]);
    date.setValue(new Date(2026, 10, 6), { emitEvent: false });
    await settle(fixture);
    expect(log).toEqual([NOV_5]);
  });

  it('lets a subscriber write a normalised value back without looping', async () => {
    const fixture = await createHost(Host);
    const { date } = fixture.componentInstance;
    let runs = 0;
    date.valueChanges.subscribe((v) => {
      if (v && runs++ < 50) {
        date.setValue(new Date(v.getTime()), { emitEvent: false });
      }
    });
    date.setValue(NOV_5);
    await settle(fixture);
    expect(runs).toBe(1);
  });

  it('emits the group value once per changed end', async () => {
    const fixture = await createHost(Host);
    const { group, groupLog } = fixture.componentInstance;
    group.setValue({ start: NOV_5, end: new Date(2026, 10, 8) });
    await settle(fixture);
    expect(groupLog.length).toBe(1);
  });
});

@Component({
  imports: [DateRangePickerComponent, ReactiveFormsModule],
  template: `<mtr-date-range-picker required [min]="min" [formGroup]="group" />`,
})
class GroupHost {
  readonly min = new Date(2026, 10, 7);
  readonly group = new FormGroup({
    start: new FormControl<Date | null>(new Date(2026, 10, 8)),
    end: new FormControl<Date | null>(new Date(2026, 10, 9)),
  });
  emitted = 0;
  constructor() {
    this.group.valueChanges.subscribe(() => this.emitted++);
  }
}

describe('a { start, end } group', () => {
  it('is validated with its initial values, silently', async () => {
    const fixture = await createHost(GroupHost);
    await settle(fixture);
    const { group, emitted } = fixture.componentInstance;
    expect([group.errors, emitted]).toEqual([null, 0]);
    group.controls.start.setValue(new Date(2026, 10, 5));
    await settle(fixture);
    expect(group.hasError('mtrMinDate')).toBe(true);
    expect(fixture.componentInstance.emitted).toBe(1);
  });
});

describe('re-validation without a value change', () => {
  it('marks the control invalid for unparsable text and valid again once corrected', async () => {
    const fixture = await createHost(Host);
    const { date } = fixture.componentInstance;
    await typeText(fixture, input(fixture), 'garbage');
    expect(date.hasError('mtrInvalidDate')).toBe(true);
    await typeText(fixture, input(fixture), '2026-11-28');
    expect(date.valid).toBe(true);
    await typeText(fixture, input(fixture), 'garbage');
    expect(date.hasError('mtrInvalidDate')).toBe(true);
    await typeText(fixture, input(fixture), '');
    expect(date.valid).toBe(true);
  });

  it('follows rule inputs', async () => {
    const fixture = await createHost(Host);
    const { date, min, stay, allow } = fixture.componentInstance;
    date.setValue(NOV_5);
    stay.setValue({ start: new Date(2026, 10, 10), end: new Date(2026, 10, 14) });
    await settle(fixture);
    expect([date.valid, stay.valid]).toEqual([true, true]);
    min.set(new Date(2026, 10, 10));
    allow.set(false);
    await settle(fixture);
    expect(date.hasError('mtrMinDate')).toBe(true);
    expect(stay.hasError('mtrRangeIncludesDisabled')).toBe(true);
    min.set(new Date(2026, 10, 20)); // still invalid, but the payload names the new limit
    await settle(fixture);
    expect((date.getError('mtrMinDate') as { min: Date }).min).toEqual(new Date(2026, 10, 20));
    min.set(null);
    allow.set(true);
    await settle(fixture);
    expect([date.valid, stay.valid]).toEqual([true, true]);
  });
});
