import type { DateAdapter } from '../adapters/date-adapter';
import { formatIsoDate, parseIsoDate } from '../models/calendar-date';

/**
 * How a date-only control exchanges its value with Angular Forms:
 *
 * - `'date'` (default): an adapter date at local midnight of the day;
 * - `'iso'`: an ISO 8601 calendar-date string, `yyyy-MM-dd` (no time zone can shift it);
 * - `'utc-date'`: a JavaScript `Date` at UTC midnight of the day, for back ends that store calendar
 *   dates as UTC-midnight instants. Incoming instants are read by their UTC calendar day.
 */
export type DateValueFormat = 'date' | 'iso' | 'utc-date';

/** Converts a value written by the forms API into a local start-of-day adapter date (or `null`). */
export function readDateValue<TDate>(adapter: DateAdapter<TDate>, value: unknown, format: DateValueFormat): TDate | null {
  if (value == null || (typeof value === 'string' && value.trim() === '')) {
    return null;
  }
  if (format === 'utc-date') {
    const instant = utcInstant(value);
    if (instant) {
      const day = adapter.create(instant.getUTCFullYear(), instant.getUTCMonth(), instant.getUTCDate());
      return adapter.isValid(day) ? day : null;
    }
  }
  const date = adapter.deserialize(value);
  return date !== null && adapter.isValid(date) ? adapter.startOfDay(date) : null;
}

/** Converts the control's day into the value handed to the forms API. */
export function writeDateValue<TDate>(adapter: DateAdapter<TDate>, date: TDate | null, format: DateValueFormat): unknown {
  if (date === null || !adapter.isValid(date)) {
    return date;
  }
  const year = adapter.getYear(date);
  const month = adapter.getMonth(date);
  const day = adapter.getDate(date);
  switch (format) {
    case 'iso':
      return formatIsoDate({ year, month, day });
    case 'utc-date': {
      const utc = new Date(Date.UTC(2000, month, day));
      utc.setUTCFullYear(year); // years 0–99 are not mapped to 1900–1999
      return utc;
    }
    default:
      return date;
  }
}

/** A `Date`, a timestamp or an ISO date-time string as an instant; a date without a time, or other text, is not an instant. */
function utcInstant(value: unknown): Date | null {
  if (value instanceof Date || typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof value === 'string') {
    const text = value.trim();
    // `Date` alone would roll 30 February over and guess a date from free text.
    if (parseIsoDate(text.slice(0, 10)) && /^t\d/i.test(text.slice(10))) {
      const date = new Date(text);
      return Number.isNaN(date.getTime()) ? null : date;
    }
  }
  return null;
}
