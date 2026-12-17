import { NativeDateAdapter } from '../adapters/native-date-adapter';
import { createLocale } from '../../localization/locale';
import { validatePeriod } from '../validators/validation';
import { isoPatternsFor } from './parse-text';
import { periodPattern } from './period-pattern';

describe('periodPattern', () => {
  it.each([
    ['MM/dd/yyyy', 'MM/yyyy'],
    ['dd/MM/yyyy', 'MM/yyyy'],
    ['dd.MM.yyyy', 'MM.yyyy'],
    ['yyyy-MM-dd', 'yyyy-MM'],
    ['yyyy/M/d', 'yyyy/M'],
    ['yyyy年M月d日', 'yyyy年M月'],
    ['EEEE, MMMM d, yyyy', 'MMMM yyyy'],
    ['yyyy. MM. dd.', 'yyyy. MM.'],
    ["d 'de' MMMM 'de' yyyy", "MMMM 'de' yyyy"],
  ])('drops the day from %s for months: %s', (pattern, expected) => {
    expect(periodPattern(pattern, 'month')).toBe(expected);
  });

  it.each([
    ['MM/dd/yyyy', 'yyyy'],
    ['dd.MM.yyyy', 'yyyy'],
    ['yyyy-MM-dd', 'yyyy'],
    ['yyyy年M月d日', 'yyyy年'],
    ['yyyy. MM. dd.', 'yyyy.'],
    ['dd. MM. yyyy', 'yyyy'],
  ])('keeps only the year of %s for years: %s', (pattern, expected) => {
    expect(periodPattern(pattern, 'year')).toBe(expected);
  });

  it('reads back the text it shows, in every language', () => {
    const a = new NativeDateAdapter();
    const nov = new Date(2026, 10, 1);
    for (const code of ['ko-KR', 'hu-HU', 'cs-CZ', 'hr-HR', 'sr-RS', 'bg-BG', 'de-DE', 'ja-JP', 'en-US']) {
      const locale = createLocale(code);
      const pattern = periodPattern(locale.dateFormat, 'month');
      const text = a.format(nov, pattern, locale);
      expect(text, code).toBe(text.trim());
      expect(a.parse(text, pattern, locale, nov), `${code}: ${text}`).toEqual(nov);
    }
  });

  it('leaves the pattern alone for days', () => {
    expect(periodPattern('dd/MM/yyyy', 'day')).toBe('dd/MM/yyyy');
  });
});

describe('isoPatternsFor month and year fields', () => {
  it('accepts yyyy-MM (and a full ISO date) for a month field', () => {
    expect(isoPatternsFor('MM/yyyy')).toEqual(['yyyy-MM', 'yyyy-MM-dd']);
  });

  it('accepts a full ISO date for a year field', () => {
    expect(isoPatternsFor('yyyy')).toEqual(['yyyy-MM-dd']);
  });
});

describe('validatePeriod', () => {
  const a = new NativeDateAdapter();
  const nov = new Date(2026, 10, 1);

  it('accepts a month that contains part of the allowed span', () => {
    expect(validatePeriod(a, nov, 'month', { min: new Date(2026, 10, 15), max: new Date(2026, 10, 2) })).toBeNull();
  });

  it('reports a month entirely before min or after max', () => {
    expect(validatePeriod(a, nov, 'month', { min: new Date(2026, 11, 1) })).toEqual({
      mtrMinDate: { min: new Date(2026, 11, 1), actual: nov },
    });
    expect(validatePeriod(a, nov, 'month', { max: new Date(2026, 9, 31) })).toEqual({
      mtrMaxDate: { max: new Date(2026, 9, 31), actual: nov },
    });
  });

  it('checks years as a whole', () => {
    const y = new Date(2026, 0, 1);
    expect(validatePeriod(a, y, 'year', { min: new Date(2026, 11, 31) })).toBeNull();
    expect(validatePeriod(a, y, 'year', { min: new Date(2027, 0, 1) })).not.toBeNull();
  });

  it('handles required and invalid values like validateDate, and days with the day rules', () => {
    expect(validatePeriod(a, null, 'month', { required: true })).toEqual({ required: true });
    expect(validatePeriod(a, new Date(NaN), 'month', {})).toEqual({ mtrInvalidDate: { value: new Date(NaN) } });
    expect(validatePeriod(a, nov, 'day', { min: new Date(2026, 10, 15) })).not.toBeNull();
  });
});
