import { parseIsoDate } from '../models/calendar-date';
import { DateAdapter, daysInMonthOf } from './date-adapter';

/** Year, month, day, hours, minutes, seconds, fraction and offset of an ISO 8601 date or date-time. */
const ISO_TEXT =
  /^(\d{4})(?:-(\d{2})(?:-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d+))?)?(Z|[+-]\d{2}(?::?\d{2})?)?)?)?)?$/i;

/** Minutes east of UTC of an ISO offset: `Z`, `+02:00`, `-0500`, `+02`. */
function offsetMinutes(offset: string): number {
  if (/^z$/i.test(offset)) {
    return 0;
  }
  const digits = offset.replace(/\D/g, '');
  const minutes = Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2) || 0);
  return offset.startsWith('-') ? -minutes : minutes;
}

/**
 * Default adapter backed by the JavaScript `Date` object, operating in the **local** time zone.
 *
 * Date-only values are represented as local midnight and are only ever read through local
 * getters, so a selected calendar day never shifts with the UTC offset.
 */
export class NativeDateAdapter extends DateAdapter<Date> {
  override now(): Date {
    return new Date();
  }

  override create(
    year: number,
    month: number,
    day: number,
    hours = 0,
    minutes = 0,
    seconds = 0,
    milliseconds = 0,
  ): Date {
    const inRange =
      Number.isInteger(year) &&
      Number.isInteger(month) &&
      month >= 0 &&
      month <= 11 &&
      Number.isInteger(day) &&
      day >= 1 &&
      day <= daysInMonthOf(year, month) &&
      hours >= 0 &&
      hours <= 23 &&
      minutes >= 0 &&
      minutes <= 59 &&
      seconds >= 0 &&
      seconds <= 59 &&
      milliseconds >= 0 &&
      milliseconds <= 999;
    if (!inRange) {
      return this.invalid();
    }
    const date = new Date(2000, 0, 1, 0, 0, 0, 0);
    // setFullYear (unlike the Date constructor) does not map years 0–99 to 1900–1999.
    date.setFullYear(year, month, day);
    date.setHours(hours, minutes, seconds, milliseconds);
    return date;
  }

  override clone(date: Date): Date {
    return new Date(date.getTime());
  }

  override invalid(): Date {
    return new Date(NaN);
  }

  override isValid(date: Date | null | undefined): date is Date {
    return date instanceof Date && !Number.isNaN(date.getTime());
  }

  override deserialize(value: unknown): Date | null {
    if (value instanceof Date) {
      return this.isValid(value) ? this.clone(value) : null;
    }
    if (typeof value === 'number') {
      const date = new Date(value);
      return this.isValid(date) ? date : null;
    }
    if (typeof value === 'string') {
      const text = value.trim();
      if (text === '') {
        return null;
      }
      return this.parseIso(text);
    }
    return null;
  }

  /**
   * Reads ISO 8601 text: `yyyy`, `yyyy-MM` and `yyyy-MM-dd` are local calendar days, a date-time is
   * local unless it has an offset. Anything else is `null`: `Date.parse` would guess a date from free
   * text (`'hello 5'`), roll 30 February over, and read partial dates as UTC.
   */
  private parseIso(text: string): Date | null {
    const match = ISO_TEXT.exec(text);
    const day = match && parseIsoDate(`${match[1]}-${match[2] ?? '01'}-${match[3] ?? '01'}`);
    if (!match || !day) {
      return null;
    }
    const [hours, minutes, seconds] = [match[4], match[5], match[6]].map((part) => Number(part ?? 0));
    const milliseconds = Number((match[7] ?? '').slice(0, 3).padEnd(3, '0'));
    const offset = match[8];
    let date = this.create(day.year, day.month, day.day, hours, minutes, seconds, milliseconds);
    if (offset && this.isValid(date)) {
      date = new Date(0);
      date.setUTCFullYear(day.year, day.month, day.day);
      date.setUTCHours(hours, minutes - offsetMinutes(offset), seconds, milliseconds);
    }
    return this.isValid(date) ? date : null;
  }

  override getYear(date: Date): number {
    return date.getFullYear();
  }

  override getMonth(date: Date): number {
    return date.getMonth();
  }

  override getDate(date: Date): number {
    return date.getDate();
  }

  override getDayOfWeek(date: Date): number {
    return date.getDay();
  }

  override getHours(date: Date): number {
    return date.getHours();
  }

  override getMinutes(date: Date): number {
    return date.getMinutes();
  }

  override getSeconds(date: Date): number {
    return date.getSeconds();
  }

  override getMilliseconds(date: Date): number {
    return date.getMilliseconds();
  }

  override toTimestamp(date: Date): number {
    return date.getTime();
  }

  override addDays(date: Date, amount: number): Date {
    const result = new Date(date.getTime());
    result.setDate(result.getDate() + amount);
    return result;
  }
}
