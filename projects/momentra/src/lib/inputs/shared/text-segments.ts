import type { DateAdapter } from '../../core/adapters/date-adapter';
import { tokenizePattern } from '../../formatting/format-pattern';
import type { MomentraLocale } from '../../localization/locale';

/** A field of the pattern (year, month, hour, ...) and where it sits in the displayed text. */
export interface TextSegment {
  index: number;
  kind: string;
  start: number;
  end: number;
}

/** The fields of `pattern` with their positions in `text`; null when `text` is not how `value` is displayed. */
export function textSegments<TDate>(
  adapter: DateAdapter<TDate>,
  value: TDate | null,
  pattern: string,
  locale: MomentraLocale,
  text: string,
): TextSegment[] | null {
  if (value == null || !adapter.isValid(value) || adapter.format(value, pattern, locale) !== text) {
    return null;
  }
  const out: TextSegment[] = [];
  let pos = 0;
  tokenizePattern(pattern).forEach((token, index) => {
    const length = token.kind === 'literal' ? token.text.length : adapter.format(value, token.text, locale).length;
    if (token.kind !== 'literal') {
      out.push({ index, kind: token.kind, start: pos, end: pos + length });
    }
    pos += length;
  });
  return out;
}

/** The segment under the caret of `input`, or the nearest one before it; null without focus. */
export function segmentAtCaret(input: HTMLInputElement, segments: TextSegment[] | null): TextSegment | null {
  if (input.ownerDocument.activeElement !== input || !segments?.length) {
    return null;
  }
  const caret = input.selectionStart ?? 0;
  return (
    segments.find((s) => caret >= s.start && caret <= s.end) ??
    [...segments].reverse().find((s) => s.end <= caret) ??
    segments[0]
  );
}

/** Moves `date` by `amount` of a date field; null when `kind` is not one. */
export function stepDateField<TDate>(adapter: DateAdapter<TDate>, date: TDate, kind: string, amount: number): TDate | null {
  switch (kind) {
    case 'year':
      return adapter.addYears(date, amount);
    case 'month':
      return adapter.addMonths(date, amount);
    case 'day':
    case 'weekday':
      return adapter.addDays(date, amount);
    default:
      return null;
  }
}

/** The date field an arrow key steps whatever the caret is on: the day, with `Shift` the month, with `Ctrl` the year. */
export function dateFieldOf(event: KeyboardEvent): 'year' | 'month' | 'day' {
  return event.ctrlKey || event.metaKey ? 'year' : event.shiftKey ? 'month' : 'day';
}
