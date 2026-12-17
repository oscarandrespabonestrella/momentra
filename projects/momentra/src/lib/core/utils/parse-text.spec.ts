import { NativeDateAdapter } from '../adapters/native-date-adapter';
import { EN_US_LOCALE, ES_ES_LOCALE, createLocale } from '../../localization/locale';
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

describe('dates typed without the locale’s spaces and suffix', () => {
  // cs `dd. MM. yyyy`, hr `dd. MM. yyyy.`, sr `dd.MM.yyyy.`, bg `dd.MM.yyyy г.`
  it.each(['cs-CZ', 'sk-SK', 'sl-SI', 'hr-HR', 'bs-BA', 'sr-RS', 'bg-BG', 'mk-MK'])('%s accepts 28.11.2026', (code) => {
    const locale = createLocale(code);
    const parse = (text: string, pattern = locale.dateFormat) => parseWithFallbacks(adapter, text, pattern, locale);
    const shown = adapter.format(new Date(2026, 10, 28), locale.dateFormat, locale);
    for (const text of [shown, '28.11.2026', '28. 11. 2026', '28-11-2026', '28/11/2026']) {
      expect(ymd(parse(text)), text).toEqual([2026, 11, 28]);
    }
    expect(ymd(parse('8.1.2026'))).toEqual([2026, 1, 8]);
    for (const text of ['28.11.2026 10:30', '28. 11. 2026 10:30']) {
      expect(ymdhm(parse(text, locale.dateTimeFormat)), text).toEqual([2026, 11, 28, 10, 30]);
    }
    expect(parse('28.11.202')).toBeNull();
    expect(parse('31.02.2026')).toBeNull();
    expect(parse('28112026')).toBeNull();
  });

  it('accepts the Korean and Hungarian order without spaces or the last dot', () => {
    const ko = createLocale('ko-KR');
    for (const text of ['2026.11.28', '2026. 11. 28', '2026.11.28.']) {
      expect(ymd(parseWithFallbacks(adapter, text, ko.dateFormat, ko)), text).toEqual([2026, 11, 28]);
    }
  });

  it('accepts a month or year field without the last dot', () => {
    const ko = createLocale('ko-KR');
    const base = new Date(2026, 0, 1);
    expect(ymd(parseWithFallbacks(adapter, '2026.11', 'yyyy. MM.', ko, { base }))).toEqual([2026, 11, 1]);
    expect(ymd(parseWithFallbacks(adapter, '2026', 'yyyy.', ko, { base }))).toEqual([2026, 1, 1]);
  });

  it('needs no interchangeable separators for the pattern’s own one', () => {
    const cs = createLocale('cs-CZ');
    expect(ymd(parseWithFallbacks(adapter, '28.11.2026', cs.dateFormat, cs, { separators: '' }))).toEqual([2026, 11, 28]);
    expect(parseWithFallbacks(adapter, '28-11-2026', cs.dateFormat, cs, { separators: '' })).toBeNull();
  });

  it('keeps the space that separates the fields of other patterns', () => {
    expect(parseWithFallbacks(adapter, '28nov2026', 'd MMM yyyy', ES_ES_LOCALE)).toBeNull();
    expect(parseWithFallbacks(adapter, '28/11/202610:30', 'dd/MM/yyyy HH:mm', ES_ES_LOCALE)).toBeNull();
  });
});

describe('AM/PM typed the way keyboards allow', () => {
  const base = new Date(2026, 10, 28);

  it.each(['es-CO', 'es-AR', 'es-PE', 'es-VE', 'es-MX'])('%s', (code) => {
    const locale = createLocale(code);
    const parse = (text: string) => ymdhm(parseWithFallbacks(adapter, text, 'hh:mm a', locale, { base }));
    for (const marker of ['p. m.', 'p.\u00a0m.', 'p.\u202fm.', 'p.m.', 'p.m', 'p m', 'pm', 'PM', 'P. M.']) {
      expect(parse(`03:05 ${marker}`), marker).toEqual([2026, 11, 28, 15, 5]);
    }
    expect(parse('03:05 a. m.')).toEqual([2026, 11, 28, 3, 5]);
    expect(parse('03:05 am')).toEqual([2026, 11, 28, 3, 5]);
    expect(parse('03:05 p')).toBeNull();
    expect(parse('03:05 x. m.')).toBeNull();
    expect(parse('03:05')).toEqual([2026, 11, 28, 3, 5]); // ISO time
  });

  it('works after a date, also with another separator', () => {
    const co = createLocale('es-CO');
    for (const text of ['28/11/2026 03:05 p. m.', '28-11-2026 03:05 p. m.', '28.11.2026 3:05 pm']) {
      expect(ymdhm(parseWithFallbacks(adapter, text, co.dateTimeFormat, co)), text).toEqual([2026, 11, 28, 15, 5]);
    }
  });

  it('works in English too', () => {
    for (const text of ['3:05 pm', '3:05 p.m.', '3:05 PM']) {
      expect(ymdhm(parseWithFallbacks(adapter, text, 'hh:mm a', EN_US_LOCALE, { base })), text).toEqual([2026, 11, 28, 15, 5]);
    }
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
