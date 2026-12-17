import type { DateAdapter } from '../adapters/date-adapter';

const DAY_SECONDS = 86400;

/**
 * Moves the wall-clock time of `date` by `seconds` (an arrow-key step). `overflow` says what happens at
 * midnight: `carry` goes on to the next or previous day, `wrap` continues at the other end of the same
 * day and `clamp` stops there.
 *
 * When the clocks go forward some times do not exist, and adapters read them as the time after the gap:
 * an hour back from 03:00 would be 03:00 again. Such a step continues to the other side of the gap (01:00).
 */
export function shiftTime<TDate>(
  adapter: DateAdapter<TDate>,
  date: TDate,
  seconds: number,
  overflow: 'carry' | 'wrap' | 'clamp',
): TDate {
  const start = adapter.secondsOfDay(date);
  /** The date `offset` seconds away, and how far (in seconds) the adapter moved it out of a gap. */
  const at = (offset: number): { result: TDate; moved: number } => {
    const total = overflow === 'clamp' ? Math.max(0, Math.min(DAY_SECONDS - 1, start + offset)) : start + offset;
    const days = Math.floor(total / DAY_SECONDS);
    const time = total - days * DAY_SECONDS;
    const day = overflow === 'carry' ? adapter.addDays(date, days) : date;
    const result = adapter.withTime(day, Math.floor(time / 3600), Math.floor((time % 3600) / 60), time % 60);
    return { result, moved: adapter.differenceInDays(result, day) * DAY_SECONDS + adapter.secondsOfDay(result) - time };
  };
  const { result, moved } = at(seconds);
  const direction = Math.sign(seconds);
  const pushedBack = Math.sign(moved) === -direction && Math.sign(adapter.compare(result, date)) !== direction;
  return pushedBack ? at(seconds - moved).result : result;
}
