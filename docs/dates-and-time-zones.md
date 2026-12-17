# Dates and time zones

A JavaScript `Date` is an **absolute instant** (milliseconds since the UTC epoch). It has no "date only" type, and its default serialization (`toISOString()`) converts to UTC. That is how a birthday of 15 March silently becomes 14 March for users west of Greenwich. Momentra makes the distinction explicit.

## Four kinds of value

| Kind | Example | Meaning | Momentra representation |
| --- | --- | --- | --- |
| `calendar-date` | birthday, due date | a day on the calendar, no time, no zone | `CalendarDate` (`{ year, month, day }`) or ISO `yyyy-MM-dd` |
| `local-datetime` | "appointment at 09:30" | wall-clock fields, interpreted in the viewer's/adapter's zone | `Date`/`DateTime` created from local fields |
| `instant` | "event happened at …" | a point in time | `Date.getTime()`, ISO string with offset |
| `zoned-datetime` | "09:30 in Madrid" | instant + IANA zone | Luxon `DateTime` via `LuxonDateAdapter({ zone })` |

The type `MomentraValueKind` and the functions in `core/models/calendar-date.ts` document and support this.

## How the components behave

- **Date-only controls** (`mtr-date-input`, `mtr-date-picker`, `mtr-calendar`, `mtr-month/year/decade-picker`, the range picker) emit the **local start of the selected day** — a `Date` at 00:00:00.000 in the local zone — and read only the local calendar fields (`getFullYear()`, `getMonth()`, `getDate()`). They never convert through UTC, so the selected day cannot shift because of a time-zone offset, in any zone (the test suite runs in eight zones, including +14:00 and −11:00).
- **Date-time controls** (`mtr-datetime-picker`, `mtr-time-picker`) emit **local date-time** values: the wall-clock fields you see are the fields of the value. `mtr-time-picker` keeps the date of the previous value (or `baseDate`, default today) and changes only the time of day.
- **Writing values in.** Controls accept adapter dates, epoch milliseconds and ISO strings. A **bare `yyyy-MM-dd` string is read as that calendar day** (local midnight), not as UTC midnight — `new Date('2026-03-15')` would be UTC midnight and would show 14 March in the Americas; Momentra does not do that. Partial dates are local too: `'2026-03'` is 1 March and `'2026'` is 1 January. Impossible dates (`'2026-02-30'`) and text that is not ISO 8601 (`'May 5, 2026'`) become `null`. Strings with a time and offset (`2026-03-15T10:00:00Z`) are instants and are converted to the local zone.
- **Comparisons.** `min`/`max` on date-only controls compare **whole days** (a `min` of 10 Nov 15:00 still allows any time on 10 Nov). `mtr-datetime-picker` compares exact date-times. `mtr-time-picker` compares time of day only.
- **Daylight saving time.** `addDays` keeps the wall-clock time (`Date#setDate`), and day differences are computed from calendar fields, so a "day" is always one calendar day even when it is 23 or 25 hours long. A wall-clock time that does not exist (the hour skipped at the start of DST) is shifted by the platform, as `Date` always does. Arrow-key steps go over it in both directions: an hour back from 03:00 is 01:00 when 02:00 is missing.

## Value formats for Angular Forms

Date-only controls (`mtr-date-input`, `mtr-date-picker`, `mtr-calendar`, `mtr-date-range-picker`) choose how their value reaches the form with `valueFormat` (per control, or globally with `provideMomentra({ valueFormat })`):

| `valueFormat` | Form value | Use it when |
| --- | --- | --- |
| `'date'` (default) | adapter date at **local midnight** | you work with `Date`/`DateTime` objects in the app |
| `'iso'` | `'2026-11-28'` | you send calendar dates to an API or store them as `date` columns. Nothing can shift the day. |
| `'utc-date'` | `Date` at **UTC midnight** of the day | your back end stores calendar dates as UTC-midnight instants (`2026-11-28T00:00:00Z`). Incoming instants (`Date`, epoch milliseconds or an ISO string with an offset) are read by their **UTC** calendar day, so they no longer show the previous day west of Greenwich. |

```html
<mtr-date-picker formControlName="birthday" valueFormat="iso" />
```

- Values written by the form are always normalized to the start of their day, so a `Date` with a time selects (and matches) that calendar day.
- `[(value)]` always holds adapter dates; `valueFormat` only changes what the form receives. The range picker applies it to both ends: `{ start: '2026-11-28', end: '2026-11-30' }`.
- `MomentraValidators` accept ISO strings, so `minDate`, `dateRange` and the rest work with `'iso'` values. With `'utc-date'`, prefer the components' own `min`/`max`/`disabledDates`, which validate the calendar day; a validator that reads the UTC-midnight `Date` in local time can be a day off west of Greenwich.

## Persisting calendar dates

Do **not** serialize a date-only `Date` with `toISOString()` or `JSON.stringify`, which convert to UTC:

```ts
import { formatIsoDate, parseIsoDate, type CalendarDate } from '@momentra/angular';

// out: Date (local midnight) → 'yyyy-MM-dd'
const day: CalendarDate = { year: d.getFullYear(), month: d.getMonth(), day: d.getDate() };
const text = formatIsoDate(day); // '2026-03-15'

// in: 'yyyy-MM-dd' → a control (or adapter.deserialize(text))
control.setValue(text as never); // controls accept ISO date strings
const parsed = parseIsoDate(text); // CalendarDate | null
```

(`CalendarDate.month` is zero-based, like `Date`.)

## Zone-aware workflows

Use `LuxonDateAdapter({ zone })` (see [Date adapters](date-adapters.md)). Calendar fields are then the fields in that zone regardless of the user's system zone, and `DateTime` values keep their zone. The native adapter always works in the system zone; Momentra does not emulate other zones on top of `Date`.

## Testing across zones

```bash
npm run test:tz                         # eight zones
npm run test:tz -- UTC Asia/Tokyo       # chosen zones
```

`core/adapters/timezone.spec.ts` sweeps two years of days for DST-safe stepping, every month's calendar weeks, and ISO round-trips; the adapter contract suite runs for Luxon in UTC and `Pacific/Auckland`.
