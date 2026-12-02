import { NativeDateAdapter } from '../adapters/native-date-adapter';
import { EN_US_LOCALE, ES_ES_LOCALE } from '../../localization/locale';
import { canTypeMoreDigits, isoPatternsFor, normalizeSeparators, parseWithFallbacks } from './parse-text';

const adapter = new NativeDateAdapter();
const ymd = (d: Date | null) => (d ? [d.getFullYear(), d.getMonth() + 1, d.getDate()] : null);
const ymdhm = (d: Date | null) => (d ? [...ymd(d)!, d.getHours(), d.getMinutes()] : null);

describe('parseWithFallbacks', () => {
  const parse = (text: string, pattern: string, formats: string[] = []) =>
    parseWithFallbacks(adapter, text, pattern, ES_ES_LOCALE, { formats });

  it('parses the display pattern first, keeping its meaning for ambiguous text', () => {
    expect(ymd(parse('01/02/2026', 'dd/MM/yyyy'))).toEqual([2026, 2, 1]);
  });

  it('tries the extra formats in order', () => {
    expect(ymd(parse('28 nov 2026', 'dd/MM/yyyy', ['d MMM yyyy']))).toEqual([2026, 11, 28]);
    expect(ymd(parse('20261128', 'dd/MM/yyyy', ['d MMM yyyy', 'yyyyMMdd']))).toEqual([2026, 11, 28]);
  });

  it('always accepts ISO dates', () => {
    expect(ymd(parse('2026-11-28', 'dd/MM/yyyy'))).toEqual([2026, 11, 28]);
    expect(ymd(parseWithFallbacks(adapter, ' 2026-11-28 ', 'MM/dd/yyyy', EN_US_LOCALE))).toEqual([2026, 11, 28]);
  });

  it('accepts / - . as interchangeable date separators', () => {
    expect(ymd(parse('28-11-2026', 'dd/MM/yyyy'))).toEqual([2026, 11, 28]);
    expect(ymd(parse('28.11.2026', 'dd/MM/yyyy'))).toEqual([2026, 11, 28]);
    expect(ymd(parseWithFallbacks(adapter, '11.28.2026', 'MM/dd/yyyy', EN_US_LOCALE))).toEqual([2026, 11, 28]);
    expect(ymd(parse('2026/11/28', 'yyyy-MM-dd'))).toEqual([2026, 11, 28]);
  });

  it('accepts ISO date-times in date-time fields, and a bare ISO date at midnight', () => {
    expect(ymdhm(parse('2026-11-28T14:30', 'dd/MM/yyyy HH:mm'))).toEqual([2026, 11, 28, 14, 30]);
    expect(ymdhm(parse('2026-11-28 14:30', 'dd/MM/yyyy HH:mm'))).toEqual([2026, 11, 28, 14, 30]);
    expect(ymdhm(parse('2026-11-28T14:30:15', 'dd/MM/yyyy HH:mm'))).toEqual([2026, 11, 28, 14, 30]);
    expect(ymdhm(parse('2026-11-28', 'dd/MM/yyyy HH:mm'))).toEqual([2026, 11, 28, 0, 0]);
  });

  it('accepts a 24-hour ISO time in 12-hour time fields', () => {
    const base = new Date(2026, 10, 28);
    const t = parseWithFallbacks(adapter, '14:30', 'hh:mm a', EN_US_LOCALE, { base });
    expect(ymdhm(t)).toEqual([2026, 11, 28, 14, 30]);
  });

  it('still rejects impossible, partial and unrelated text', () => {
    expect(parse('2026-02-30', 'dd/MM/yyyy')).toBeNull();
    expect(parse('31/02/2026', 'dd/MM/yyyy')).toBeNull();
    expect(parse('2026-11', 'dd/MM/yyyy')).toBeNull();
    expect(parse('28/11/202', 'dd/MM/yyyy')).toBeNull();
    expect(parse('garbage', 'dd/MM/yyyy')).toBeNull();
    expect(parse('28 11 2026', 'dd/MM/yyyy')).toBeNull();
  });

  it('passes the separators and two-digit-year pivot through', () => {
    expect(parse('28,11,2026', 'dd/MM/yyyy')).toBeNull();
    const opts = { separators: '/.-,', twoDigitYearPivot: 50 };
    expect(ymd(parseWithFallbacks(adapter, '28,11,2026', 'dd/MM/yyyy', ES_ES_LOCALE, opts))).toEqual([2026, 11, 28]);
    expect(ymd(parseWithFallbacks(adapter, '28-11-60', 'dd/MM/yy', ES_ES_LOCALE, opts))).toEqual([1960, 11, 28]);
  });
});

describe('fallback helpers', () => {
  it('derives ISO patterns from the fields of the display pattern', () => {
    expect(isoPatternsFor('dd/MM/yyyy')).toEqual(['yyyy-MM-dd']);
    expect(isoPatternsFor('hh:mm a')).toEqual(['HH:mm:ss', 'HH:mm']);
    expect(isoPatternsFor('MM/dd/yyyy hh:mm a')).toEqual([
      "yyyy-MM-dd'T'HH:mm:ss",
      "yyyy-MM-dd'T'HH:mm",
      'yyyy-MM-dd HH:mm:ss',
      'yyyy-MM-dd HH:mm',
      'yyyy-MM-dd',
    ]);
  });

  it('rewrites separators only when the pattern uses a single one', () => {
    expect(normalizeSeparators('28-11-2026', 'dd/MM/yyyy')).toBe('28/11/2026');
    expect(normalizeSeparators('28.11.2026 10:30', 'dd/MM/yyyy HH:mm')).toBe('28/11/2026 10:30');
    expect(normalizeSeparators('28 Nov 2026', 'dd MMM yyyy')).toBeNull();
    expect(normalizeSeparators('2026-11/28', "yyyy-MM'/'dd")).toBeNull();
  });

  it('uses a custom set of separators', () => {
    expect(normalizeSeparators('28,11,2026', 'dd/MM/yyyy')).toBe('28,11,2026'); // comma is off by default
    expect(normalizeSeparators('28,11,2026', 'dd/MM/yyyy', '/.-,')).toBe('28/11/2026');
    expect(normalizeSeparators('28-11-2026', 'dd/MM/yyyy', '/')).toBe('28-11-2026');
    expect(normalizeSeparators('28]11^2026', 'dd/MM/yyyy', '/]^')).toBe('28/11/2026');
    expect(normalizeSeparators('28-11-2026', 'dd/MM/yyyy', '')).toBeNull();
  });
});

describe('canTypeMoreDigits', () => {
  const parses = (pattern: string) => (text: string) => parseWithFallbacks(adapter, text, pattern, EN_US_LOCALE) !== null;

  it('is true while another digit would still give a date', () => {
    expect(canTypeMoreDigits('2026-11-2', null, parses('MM/dd/yyyy'))).toBe(true);
    expect(canTypeMoreDigits('14:3', null, parses('HH:mm'))).toBe(true);
  });

  it('is false once no digit can follow', () => {
    expect(canTypeMoreDigits('2026-11-28', null, parses('MM/dd/yyyy'))).toBe(false);
    expect(canTypeMoreDigits('2026-02-3', null, parses('MM/dd/yyyy'))).toBe(false); // no 30 or 31 February
    expect(canTypeMoreDigits('14:35', null, parses('HH:mm'))).toBe(false);
  });

  it('tries the digit at the caret', () => {
    expect(canTypeMoreDigits('11/2/2026', 4, parses('MM/dd/yyyy'))).toBe(true); // 11/2|/2026 -> 11/28/2026
    expect(canTypeMoreDigits('11/2/2026', 9, parses('MM/dd/yyyy'))).toBe(false);
  });
});
