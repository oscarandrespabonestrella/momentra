import { FormControl } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { DateInputComponent } from '../../inputs/date-input/date-input.component';
import { describeAdapterContract } from '../../testing/adapter-contract';
import { provideMomentra } from '../config/momentra-config';
import { MomentraValidators } from '../validators/momentra-validators';
import { DateAdapter } from './date-adapter';
import { NativeDateAdapter } from './native-date-adapter';

/**
 * A date type with no invalid value, like `Temporal`: the constructor throws. Its adapter hands out a
 * sentinel for "invalid" instead. Reading the sentinel throws, so these tests also prove that the
 * library passes such a value to nothing but `isValid`.
 */
class StrictDate {
  constructor(readonly at: number) {
    if (!Number.isFinite(at)) {
      throw new RangeError('StrictDate has no invalid value');
    }
  }
}

const INVALID = new Proxy({} as StrictDate, {
  get(_, key) {
    throw new Error(`The invalid date was read (${String(key)})`);
  },
});

class StrictDateAdapter extends DateAdapter<StrictDate> {
  private readonly native = new NativeDateAdapter();

  now = () => new StrictDate(Date.now());
  create(...fields: Parameters<NativeDateAdapter['create']>): StrictDate {
    const date = this.native.create(...fields);
    return this.native.isValid(date) ? new StrictDate(date.getTime()) : this.invalid();
  }
  clone = (date: StrictDate) => date;
  invalid = () => INVALID;
  isValid(date: StrictDate | null | undefined): date is StrictDate {
    return date !== INVALID && date instanceof StrictDate;
  }
  deserialize(value: unknown): StrictDate | null {
    if (value === INVALID) {
      return null;
    }
    const date = value instanceof StrictDate ? this.js(value) : this.native.deserialize(value);
    return date && new StrictDate(date.getTime());
  }
  getYear = (date: StrictDate) => this.js(date).getFullYear();
  getMonth = (date: StrictDate) => this.js(date).getMonth();
  getDate = (date: StrictDate) => this.js(date).getDate();
  getDayOfWeek = (date: StrictDate) => this.js(date).getDay();
  getHours = (date: StrictDate) => this.js(date).getHours();
  getMinutes = (date: StrictDate) => this.js(date).getMinutes();
  getSeconds = (date: StrictDate) => this.js(date).getSeconds();
  getMilliseconds = (date: StrictDate) => this.js(date).getMilliseconds();
  toTimestamp = (date: StrictDate) => date.at;
  addDays = (date: StrictDate, amount: number) => new StrictDate(this.native.addDays(this.js(date), amount).getTime());

  private js(date: StrictDate): Date {
    return new Date(date.at);
  }
}

describeAdapterContract('Adapter with an invalid-date sentinel', () => new StrictDateAdapter());

describe('a date type without an invalid value', () => {
  const adapter = new StrictDateAdapter();

  it('is validated without reading the sentinel', () => {
    const min = adapter.create(2026, 0, 1);
    const validator = MomentraValidators.dateRange({ min }, adapter);
    expect(MomentraValidators.minDate(min, adapter)(new FormControl('2026-02-30'))).toBeNull();
    expect(validator(new FormControl({ start: '2026-02-30', end: '2026-03-01' }))).toHaveProperty('mtrInvalidDate');
  });

  it('works in a field: impossible text is an error, real text a value', () => {
    TestBed.configureTestingModule({ providers: [provideMomentra({ dateAdapter: StrictDateAdapter })] });
    const fixture = TestBed.createComponent<DateInputComponent<StrictDate>>(DateInputComponent);
    fixture.detectChanges();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    const type = (text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      fixture.detectChanges();
    };
    type('02/30/2026');
    expect(fixture.componentInstance.value()).toBeNull();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    type('02/28/2026');
    expect(adapter.getDate(fixture.componentInstance.value()!)).toBe(28);
    expect(input.getAttribute('aria-invalid')).not.toBe('true');
  });
});
