import { NativeDateAdapter } from '../adapters/native-date-adapter';
import { readDateValue } from './date-value';

describe('readDateValue with "utc-date"', () => {
  const adapter = new NativeDateAdapter();
  const read = (text: string) => readDateValue(adapter, text, 'utc-date');

  it('reads the UTC calendar day of an ISO date-time', () => {
    expect(read('2026-03-15T00:00:00.000Z')).toEqual(new Date(2026, 2, 15));
    expect(read('2026-03')).toEqual(new Date(2026, 2, 1));
  });

  it('reads the UTC calendar day of a timestamp, like that of a Date', () => {
    // Midnight UTC is the day before west of Greenwich, 23:59 UTC the day after east of it: one of the two fails anywhere but in UTC.
    for (const instant of [Date.UTC(2026, 10, 28), Date.UTC(2026, 10, 28, 23, 59), 0]) {
      expect(readDateValue(adapter, instant, 'utc-date')).toEqual(readDateValue(adapter, new Date(instant), 'utc-date'));
    }
    expect(readDateValue(adapter, Date.UTC(2026, 10, 28, 23, 59), 'utc-date')).toEqual(new Date(2026, 10, 28));
    expect(readDateValue(adapter, NaN, 'utc-date')).toBeNull();
  });

  it('rejects impossible dates and text that is not ISO', () => {
    for (const text of ['2026-02-30T10:00:00Z', 'hello 5', 'May 5, 2026']) {
      expect(read(text), text).toBeNull();
    }
  });
});
