import { tokenizePattern, type PatternLocale } from '../../formatting/format-pattern';
import type { DateAdapter } from '../adapters/date-adapter';
import { patternOf } from './period-pattern';

/**
 * Lenient-but-safe parsing of typed or pasted text. The display pattern stays authoritative (it is
 * tried first, so ambiguous text such as `01/02/2026` keeps its meaning), then, in order:
 *
 * 1. the extra `formats` (component `parseFormats` or the global setting);
 * 2. ISO 8601 shaped like the field (`yyyy-MM-dd`, `HH:mm[:ss]`, `yyyy-MM-ddTHH:mm[:ss]`), which is
 *    unambiguous because ISO starts with a four-digit year or is a 24-hour time;
 * 3. the display pattern again with every character of `separators` (default `/.-`) treated as the
 *    same date separator;
 * 4. the same without the spaces around date separators and without the text that ends the date, so
 *    `28.11.2026` reads as the Czech `28. 11. 2026`, the Serbian `28.11.2026.` and the Bulgarian `28.11.2026 г.`.
 *
 * Every candidate is still parsed strictly: the whole text must match and the date must exist.
 */
export function parseWithFallbacks<TDate>(
  adapter: DateAdapter<TDate>,
  text: string,
  pattern: string,
  locale: PatternLocale,
  options: {
    formats?: readonly string[] | null;
    base?: TDate | null;
    separators?: string;
    twoDigitYearPivot?: number;
  } = {},
): TDate | null {
  const { base = null, twoDigitYearPivot } = options;
  const parse = (input: string, candidate: string) => adapter.parse(input, candidate, locale, base, twoDigitYearPivot);
  for (const candidate of [pattern, ...(options.formats ?? []), ...isoPatternsFor(pattern)]) {
    const parsed = parse(text, candidate);
    if (parsed !== null) {
      return parsed;
    }
  }
  const normalized = normalizeSeparators(text, pattern, options.separators);
  const parsed = normalized !== null && normalized !== text ? parse(normalized, pattern) : null;
  if (parsed !== null) {
    return parsed;
  }
  const squeezed = squeezeSeparators(text, options.separators);
  for (const candidate of relaxedPatterns(pattern, options.separators)) {
    const relaxed = parse(normalizeSeparators(squeezed, candidate, options.separators) ?? squeezed, candidate);
    if (relaxed !== null) {
      return relaxed;
    }
  }
  return null;
}

/** A regex character class matching any of `separators`. */
const separatorClass = (separators: string) => `[${separators.replace(/[\\\]^-]/g, '\\$&')}]`;

/** Removes the spaces around date separators: `28. 11. 2026` → `28.11.2026`. */
function squeezeSeparators(text: string, extra = ''): string {
  return text.replace(new RegExp(`\\s*(${separatorClass(DEFAULT_DATE_SEPARATORS + extra)})\\s*`, 'g'), '$1');
}

/**
 * `pattern` without the spaces around its date separators, with and without the text that ends the date
 * (the last dot of `dd. MM. yyyy.`, the `г.` of `dd.MM.yyyy г.`); a space before the time is kept.
 */
function relaxedPatterns(pattern: string, separators?: string): string[] {
  const tokens = tokenizePattern(pattern);
  const end = tokens.reduce((after, t, i) => (DATE_KINDS.has(t.kind) ? i + 1 : after), 0);
  if (end === 0) {
    return [];
  }
  const relax = (dropEnding: boolean) =>
    patternOf(
      tokens.map((t, i) => {
        if (t.kind !== 'literal') {
          return t;
        }
        const ending = dropEnding && i === end && (i === tokens.length - 1 || /\s$/.test(t.text));
        return { ...t, text: ending ? (i === tokens.length - 1 ? '' : ' ') : squeezeSeparators(t.text, separators) };
      }),
    );
  return [...new Set([relax(false), relax(true)])];
}

/**
 * Whether text that already parses may still be on its way to a different date: some digit typed at
 * `caret` (default: the end) would also parse. `2026-11-2` can become `2026-11-28`, so it is
 * incomplete; `2026-11-28` and `2026-02-3` (there is no 30 February) are complete. Used to hold
 * back the intermediate dates a user passes through while typing.
 */
export function canTypeMoreDigits(text: string, caret: number | null | undefined, parses: (text: string) => boolean): boolean {
  const at = caret == null ? text.length : Math.max(0, Math.min(caret, text.length));
  for (let digit = 0; digit <= 9; digit++) {
    if (parses(text.slice(0, at) + digit + text.slice(at))) {
      return true;
    }
  }
  return false;
}

const DATE_KINDS = new Set(['year', 'month', 'day']);
const TIME_KINDS = new Set(['hour24', 'hour12', 'minute', 'second']);

/** The ISO 8601 patterns that make sense for a field showing `pattern` (date, time or both). */
export function isoPatternsFor(pattern: string): string[] {
  const kinds = tokenizePattern(pattern).map((t) => t.kind);
  const hasDate = kinds.some((k) => DATE_KINDS.has(k));
  const hasTime = kinds.some((k) => TIME_KINDS.has(k));
  if (hasDate && hasTime) {
    // A bare ISO date is accepted too, at midnight.
    return ["yyyy-MM-dd'T'HH:mm:ss", "yyyy-MM-dd'T'HH:mm", 'yyyy-MM-dd HH:mm:ss', 'yyyy-MM-dd HH:mm', 'yyyy-MM-dd'];
  }
  if (hasDate) {
    // Month fields (no day) also take `yyyy-MM`; a full ISO date is read as its month or year.
    return kinds.includes('month') && !kinds.includes('day') ? ['yyyy-MM', 'yyyy-MM-dd'] : ['yyyy-MM-dd'];
  }
  return hasTime ? ['HH:mm:ss', 'HH:mm'] : [];
}

export const DEFAULT_DATE_SEPARATORS = '/.-';

/**
 * Rewrites the date separators of `text` (any character of `separators`, default `/.-`) to the one
 * `pattern` uses, so `28-11-2026` and `28.11.2026` read as `28/11/2026`. Returns `null` when the
 * pattern does not use exactly one such separator (e.g. `dd MMM yyyy`, or mixed separators).
 */
export function normalizeSeparators(text: string, pattern: string, separators = DEFAULT_DATE_SEPARATORS): string | null {
  if (separators === '') {
    return null;
  }
  const SEPARATORS = new RegExp(separatorClass(separators), 'g');
  const literals = tokenizePattern(pattern)
    .filter((t) => t.kind === 'literal')
    .map((t) => t.text)
    .join('');
  const used = new Set(literals.match(SEPARATORS) ?? []);
  if (used.size !== 1) {
    return null;
  }
  const [separator] = used;
  // A separator touches a number on at least one side; the dots of `p. m.` do not.
  const isDigit = (char: string | undefined) => char !== undefined && /\d/.test(char);
  return text.replace(SEPARATORS, (char, at: number) => (isDigit(text[at - 1]) || isDigit(text[at + 1]) ? separator : char));
}
