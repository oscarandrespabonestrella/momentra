import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import type { DateAdapter } from '../adapters/date-adapter';
import { NativeDateAdapter } from '../adapters/native-date-adapter';
import type { DateRange } from '../models/date-range';
import {
  validateDate,
  validateRange,
  validateTime,
  type DateGranularity,
  type RangeRules,
} from './validation';

/** A bound that is either fixed or computed on every validation (e.g. "today"). */
export type Bound<TDate> = TDate | null | (() => TDate | null);

const resolve = <TDate>(bound: Bound<TDate> | undefined): TDate | null =>
  typeof bound === 'function' ? (bound as () => TDate | null)() : (bound ?? null);

/**
 * Control values may be ISO strings (`valueFormat: 'iso'`); validate them as the dates they name.
 * An unparsable string counts as an invalid date.
 */
function asDate<TDate>(adapter: DateAdapter<TDate>, value: unknown): TDate | null {
  if (typeof value !== 'string') {
    return value as TDate | null;
  }
  return value.trim() === '' ? null : (adapter.deserialize(value) ?? adapter.invalid());
}

function asRange<TDate>(adapter: DateAdapter<TDate>, value: unknown): DateRange<TDate> | null {
  if (!value || typeof value !== 'object') {
    return value as DateRange<TDate> | null;
  }
  const range = value as { start?: unknown; end?: unknown };
  return { start: asDate(adapter, range.start ?? null), end: asDate(adapter, range.end ?? null) };
}

const nativeAdapter = new NativeDateAdapter();
const defaultAdapter = <TDate>() => nativeAdapter as unknown as DateAdapter<TDate>;

/**
 * The validators that take a date (or a function over dates) are overloaded: without an adapter the
 * date is a native `Date`, with one it is that adapter's type. A bound of another type would not be a
 * valid date for the adapter, and the rule would be skipped in silence.
 */
type DateArg<TDate> = Bound<NoInfer<TDate>>;

/** Rules of {@link MomentraValidators.dateRange}; the bounds may be fixed or computed on every validation. */
type RangeValidatorRules<TDate> = Omit<RangeRules<TDate>, 'min' | 'max'> & {
  min?: Bound<TDate>;
  max?: Bound<TDate>;
  required?: boolean;
};

/** The date must not be before `min`. */
function minDate<TDate extends Date = Date>(min: Bound<TDate>, adapter?: undefined, granularity?: DateGranularity): ValidatorFn;
function minDate<TDate>(min: DateArg<TDate>, adapter: DateAdapter<TDate>, granularity?: DateGranularity): ValidatorFn;
function minDate<TDate>(
  min: Bound<TDate>,
  adapter: DateAdapter<TDate> = defaultAdapter<TDate>(),
  granularity: DateGranularity = 'day',
): ValidatorFn {
  return (c: AbstractControl): ValidationErrors | null => {
    const error = validateDate(adapter, asDate(adapter, c.value), { min: resolve(min), granularity });
    return error && 'mtrMinDate' in error ? error : null;
  };
}

/** The date must not be after `max`. */
function maxDate<TDate extends Date = Date>(max: Bound<TDate>, adapter?: undefined, granularity?: DateGranularity): ValidatorFn;
function maxDate<TDate>(max: DateArg<TDate>, adapter: DateAdapter<TDate>, granularity?: DateGranularity): ValidatorFn;
function maxDate<TDate>(
  max: Bound<TDate>,
  adapter: DateAdapter<TDate> = defaultAdapter<TDate>(),
  granularity: DateGranularity = 'day',
): ValidatorFn {
  return (c: AbstractControl): ValidationErrors | null => {
    const error = validateDate(adapter, asDate(adapter, c.value), { max: resolve(max), granularity });
    return error && 'mtrMaxDate' in error ? error : null;
  };
}

/** Rejects dates for which `isDisabled` returns `true` (weekends, holidays, …). */
function disabledDates<TDate extends Date = Date>(isDisabled: (date: TDate) => boolean, adapter?: undefined): ValidatorFn;
function disabledDates<TDate>(isDisabled: (date: NoInfer<TDate>) => boolean, adapter: DateAdapter<TDate>): ValidatorFn;
function disabledDates<TDate>(
  isDisabled: (date: TDate) => boolean,
  adapter: DateAdapter<TDate> = defaultAdapter<TDate>(),
): ValidatorFn {
  return (c: AbstractControl): ValidationErrors | null => {
    const error = validateDate(adapter, asDate(adapter, c.value), { isDisabled });
    return error && 'mtrDisabledDate' in error ? error : null;
  };
}

/** Time of day must not be before the time of day of `min` (the date part is ignored). */
function minTime<TDate extends Date = Date>(min: Bound<TDate>, adapter?: undefined): ValidatorFn;
function minTime<TDate>(min: DateArg<TDate>, adapter: DateAdapter<TDate>): ValidatorFn;
function minTime<TDate>(min: Bound<TDate>, adapter: DateAdapter<TDate> = defaultAdapter<TDate>()): ValidatorFn {
  return (c: AbstractControl): ValidationErrors | null => {
    const error = validateTime(adapter, asDate(adapter, c.value), { min: resolve(min) });
    return error && 'mtrMinTime' in error ? error : null;
  };
}

/** Time of day must not be after the time of day of `max` (the date part is ignored). */
function maxTime<TDate extends Date = Date>(max: Bound<TDate>, adapter?: undefined): ValidatorFn;
function maxTime<TDate>(max: DateArg<TDate>, adapter: DateAdapter<TDate>): ValidatorFn;
function maxTime<TDate>(max: Bound<TDate>, adapter: DateAdapter<TDate> = defaultAdapter<TDate>()): ValidatorFn {
  return (c: AbstractControl): ValidationErrors | null => {
    const error = validateTime(adapter, asDate(adapter, c.value), { max: resolve(max) });
    return error && 'mtrMaxTime' in error ? error : null;
  };
}

/** Validates a {@link DateRange}: completeness, ordering, bounds and length. */
function dateRange<TDate extends Date = Date>(rules?: RangeValidatorRules<TDate>, adapter?: undefined): ValidatorFn;
function dateRange<TDate>(rules: RangeValidatorRules<NoInfer<TDate>> | undefined, adapter: DateAdapter<TDate>): ValidatorFn;
function dateRange<TDate>(
  rules: RangeValidatorRules<TDate> = {},
  adapter: DateAdapter<TDate> = defaultAdapter<TDate>(),
): ValidatorFn {
  return (c: AbstractControl): ValidationErrors | null =>
    validateRange(adapter, asRange(adapter, c.value), {
      ...rules,
      min: resolve(rules.min),
      max: resolve(rules.max),
    });
}

/**
 * Angular `ValidatorFn` factories for Momentra values. They work with any form control holding a
 * date (or a {@link DateRange}) and share their rules with the components' built-in validation.
 *
 * Pass the adapter you configured when you use something other than native `Date`: bounds and
 * predicates then take that adapter's dates. Without one they take a `Date`, and nothing else compiles.
 *
 * Error keys: `required`, `mtrInvalidDate`, `mtrMinDate`, `mtrMaxDate`, `mtrDisabledDate`,
 * `mtrInvalidTime`, `mtrMinTime`, `mtrMaxTime`, `mtrRangeIncomplete`, `mtrRangeOrder`,
 * `mtrMinRangeLength`, `mtrMaxRangeLength`, `mtrRangeIncludesDisabled` (with `allowDisabledInRange: false`).
 */
export const MomentraValidators = {
  /** The control must hold a date. */
  required<TDate = Date>(adapter: DateAdapter<TDate> = defaultAdapter<TDate>()): ValidatorFn {
    return (c: AbstractControl) => validateDate(adapter, asDate(adapter, c.value), { required: true });
  },

  /** The value must be a valid date object (not `Invalid Date`). */
  validDate<TDate = Date>(adapter: DateAdapter<TDate> = defaultAdapter<TDate>()): ValidatorFn {
    return (c: AbstractControl): ValidationErrors | null => {
      const error = validateDate(adapter, asDate(adapter, c.value));
      return error && 'mtrInvalidDate' in error ? error : null;
    };
  },

  minDate,
  maxDate,
  disabledDates,

  /** The value must be a valid date object whose time of day is meaningful. */
  validTime<TDate = Date>(adapter: DateAdapter<TDate> = defaultAdapter<TDate>()): ValidatorFn {
    return (c: AbstractControl): ValidationErrors | null => {
      const error = validateTime(adapter, asDate(adapter, c.value));
      return error && 'mtrInvalidTime' in error ? error : null;
    };
  },

  minTime,
  maxTime,
  dateRange,

  /** Range must span at least `days` days (inclusive count). */
  minRangeLength<TDate = Date>(days: number, adapter: DateAdapter<TDate> = defaultAdapter<TDate>()): ValidatorFn {
    return (c: AbstractControl): ValidationErrors | null => {
      const error = validateRange(adapter, asRange(adapter, c.value), { minLength: days });
      return error && 'mtrMinRangeLength' in error ? error : null;
    };
  },

  /** Range must span at most `days` days (inclusive count). */
  maxRangeLength<TDate = Date>(days: number, adapter: DateAdapter<TDate> = defaultAdapter<TDate>()): ValidatorFn {
    return (c: AbstractControl): ValidationErrors | null => {
      const error = validateRange(adapter, asRange(adapter, c.value), { maxLength: days });
      return error && 'mtrMaxRangeLength' in error ? error : null;
    };
  },
} as const;
