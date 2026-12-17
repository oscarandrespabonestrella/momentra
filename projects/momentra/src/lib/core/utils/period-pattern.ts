import { tokenizePattern } from '../../formatting/format-pattern';

/** What a date field selects: a day, a month (its first day) or a year (1 January). */
export type PeriodView = 'day' | 'month' | 'year';

type Token = ReturnType<typeof tokenizePattern>[number];

/** Field kinds removed from a pattern for each period. */
const DROPPED: Record<PeriodView, ReadonlySet<string>> = {
  day: new Set(),
  month: new Set(['day', 'weekday']),
  year: new Set(['day', 'weekday', 'month']),
};

/**
 * The date `pattern` reduced to the fields of a month or a year, keeping the locale's order and
 * separators: `dd/MM/yyyy` → `MM/yyyy` / `yyyy`, `yyyy-MM-dd` → `yyyy-MM`, `yyyy年M月d日` → `yyyy年M月`.
 *
 * Each dropped field takes the literal that follows it (`dd/`, `d日`), or the one before it when it
 * ends the pattern (`-dd`). A space left at either end is dropped too (`yyyy. MM. dd.` → `yyyy. MM.`).
 */
export function periodPattern(pattern: string, view: PeriodView): string {
  const dropped = DROPPED[view];
  const tokens: Token[] = [...tokenizePattern(pattern)];
  for (let i = 0; i < tokens.length; ) {
    if (tokens[i].kind === 'literal' || !dropped.has(tokens[i].kind)) {
      i++;
      continue;
    }
    if (tokens[i + 1]?.kind === 'literal') {
      tokens.splice(i, 2);
    } else if (i > 0 && tokens[i - 1].kind === 'literal') {
      tokens.splice(i - 1, 2);
      i--;
    } else {
      tokens.splice(i, 1);
    }
  }
  const reduced = patternOf(tokens);
  return view === 'day' ? reduced : reduced.trim();
}

/** Writes tokens back as a pattern. */
export function patternOf(tokens: readonly Token[]): string {
  return tokens.map((t) => (t.kind === 'literal' ? quoteLiteral(t.text) : t.text)).join('');
}

/** Writes literal text back into pattern syntax: runs of letters go in single quotes, a quote is doubled. */
function quoteLiteral(text: string): string {
  return text.replace(/[A-Za-z]+|'/g, (m) => (m === "'" ? "''" : `'${m}'`));
}
