# Localization

Nothing user-visible is hard-coded in components: month and weekday names, default formats, the first day of the week, the AM/PM labels, every button label and ARIA label, and validation messages all come from a `MomentraLocale`.

## Choosing a locale

```ts
provideMomentra({ locale: 'es-ES' });                 // global
```

```html
<mtr-date-picker locale="de-DE" />                    <!-- per component -->
<mtr-date-picker [locale]="myLocale" />               <!-- or a locale object -->
```

A locale code is resolved in this order: locales registered with `provideMomentra({ locales })` → built-in `en-US` and `es-ES` → derived from `Intl` for any other tag.

### What `Intl`-derived locales provide

`createLocale('de-DE')` builds, from the platform's `Intl` implementation: month names (long/short), weekday names (long/short/narrow), the meridiem labels, the first day of the week, a numeric **date pattern** (`dd.MM.yyyy`) and whether the locale uses a 12- or 24-hour clock (`HH:mm` / `hh:mm a`). UI labels and validation messages are **English** unless you supply translations. Because this relies on the runtime's `Intl`, names can differ slightly between engines; use a fixed locale object where you need exact output (the built-in `en-US` is static for that reason).

## Defining a locale

```ts
import { EN_LABELS, createLocale, provideMomentra } from '@momentra/angular';

export const PORTUGUESE = createLocale('pt-BR', {
  firstDayOfWeek: 0,
  labels: { ...EN_LABELS, today: 'Hoje', clear: 'Limpar', done: 'Concluir' },
});

provideMomentra({ locale: 'pt-BR', locales: [PORTUGUESE] });
```

`createLocale(code, overrides)` returns a complete `MomentraLocale`; you can also write the object by hand. Fields:

| Field | Description |
| --- | --- |
| `code` | BCP-47 tag |
| `monthNames`, `monthNamesShort` | 12 names, January first |
| `weekdayNames`, `weekdayNamesShort`, `weekdayNamesNarrow` | 7 names, **Sunday first** |
| `meridiem` | `{ am, pm }` |
| `firstDayOfWeek` | 0–6 |
| `dateFormat`, `timeFormat`, `dateTimeFormat` | default [patterns](date-adapters.md#format-patterns) |
| `monthYearFormat` | calendar header, default `MMMM yyyy` |
| `longDateFormat` | text announced for each day cell, e.g. `EEEE, MMMM d, yyyy` |
| `labels` | `MomentraLabels`: `today`, `clear`, `done`, `now`, `openCalendar`, `previousMonth`, `hours`, … |
| `validationMessages` | `MomentraValidationMessages` templates |

`ES_ES_LOCALE` (with Spanish labels and messages, Monday-first) is exported as a complete reference. With date-fns, `momentraLocaleFromDateFns(code, dateFnsLocale)` builds names and formats from a date-fns locale.

## Overriding formats and week start

Precedence (highest first): component input (`format`, `dateFormat`, `timeFormat`, `firstDayOfWeek`, `locale`) → global `provideMomentra` option → locale. A global or component `dateFormat` also feeds the date-time pattern (`<dateFormat> <timeFormat>`) unless `dateTimeFormat`/`format` is set explicitly.

```html
<mtr-date-picker format="dd 'de' MMMM 'de' yyyy" locale="es-ES" />
<mtr-datetime-picker dateFormat="yyyy-MM-dd" hourFormat="24" />
```

## Parsing

Parsing is **pattern-based and locale-aware**: month/weekday names are matched case-insensitively in the locale's language, numeric fields are range-checked, and the text must match the whole pattern. Typed or pasted text is tried, in order, against:

1. the display format (`format`, else the locale's pattern), so ambiguous text such as `01/02/2026` always keeps its meaning;
2. the extra `parseFormats` (component input, else the global `provideMomentra({ parseFormats })`), e.g. `['d MMM yyyy', 'yyyyMMdd']`;
3. ISO 8601 shaped like the field: `yyyy-MM-dd` for dates, `HH:mm[:ss]` for times, `yyyy-MM-ddTHH:mm[:ss]` / `yyyy-MM-dd HH:mm[:ss]` / `yyyy-MM-dd` for date-times;
4. the display format with `/`, `-` and `.` treated as the same date separator (`28.11.2026` reads as `28/11/2026`).

Each candidate is parsed strictly (the whole text must match and the date must exist). On blur the text is rewritten in the display format. Free text ("next Friday") is not understood.

## Right-to-left

Components follow the text direction of the page: set `dir="rtl"` on `<html>`, on a container, or on the component itself (the CDK `Dir` directive works too, since it sets the same attribute). Direction is read from the nearest `dir` attribute, falling back to the computed CSS `direction`.

- Layout uses CSS logical properties, so fields, popups, presets and the two-month range popup mirror; the previous/next chevrons flip to point at the start/end edge.
- In calendars and time lists, `←`/`→` follow the visual direction: in RTL, `←` moves to the next day (or the next list) and `→` to the previous one. `↑`/`↓`, `Home`/`End` and `PageUp`/`PageDown` are unchanged.
- Popups are rendered in the overlay container, outside your page's DOM, so each popup copies its field's direction when it opens and is anchored to the field's start edge (its right edge in RTL).
- The direction is read when the popup opens; switching `dir` while a popup is open applies the next time it opens.

## Not covered

Non-Gregorian calendars, and non-Latin numerals in typed input (digits must be ASCII `0–9`; patterns derived from `Intl` use `latn` numerals).
