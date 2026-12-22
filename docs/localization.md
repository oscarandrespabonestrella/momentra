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

### Switching the language at runtime

`MomentraSettings.locale` is a writable signal, seeded from `provideMomentra({ locale })`. Setting it switches every component that has no `locale` input of its own: labels, names, formats and placeholders update, and typed dates are reformatted.

```ts
const settings = inject(MomentraSettings);
settings.locale.set('fr-FR'); // e.g. from a language menu
```

Formats and the first day of the week can be switched the same way (see [Overriding formats and week start](#overriding-formats-and-week-start)). Per-component inputs still win.

A locale code is resolved in this order: locales registered with `provideMomentra({ locales })` → built-in `en-US` and `es-ES` → derived from `Intl` for any other tag. An underscore is read as a hyphen (`en_US` is `en-US`). An empty code counts as not set, and a code that is not a valid tag falls back to English with a warning in dev mode.

### What `Intl`-derived locales provide

`createLocale('de-DE')` builds, from the platform's `Intl` implementation: month names (long/short), weekday names (long/short/narrow), the meridiem labels, the first day of the week, a numeric **date pattern** (`dd.MM.yyyy`), whether the locale uses a 12- or 24-hour clock (`HH:mm` / `hh:mm a`), and the **word order of long dates and calendar titles** (`longDateFormat` / `monthYearFormat`, e.g. `EEEE, d. MMMM yyyy` in German, `yyyy年M月` in Japanese), so screen-reader day labels and headings read naturally.

Month names are always those of the Gregorian calendar, which is the one the components show, also in languages whose region uses another calendar (Persian, Pashto, Central Kurdish).

Weekday column headers are the first two letters of the short names. Where those are not seven different texts, the first three letters are used (Portuguese: `seg`, `ter`, `qua`), then the narrow names (Arabic, Hebrew, Vietnamese), then the full short names.

### Bundled UI strings

Labels ("Today", "Previous month", …) and validation messages ship for **English, Spanish, French, German, Italian and Portuguese** (`EN_*`, `ES_*`, `FR_*`, `DE_*`, `IT_*`, `PT_*` `_LABELS` / `_VALIDATION_MESSAGES`). They are picked by language, so `fr-CA` gets French and `pt-BR` and `pt-PT` share one Portuguese pack. `hasUiStrings(code)` tells you whether a code is covered. The French, German, Italian and Portuguese strings are first drafts pending native-speaker review; corrections are welcome.

Other languages fall back to English, and in dev mode a one-time console warning names the locale.

### Adding or correcting languages

Supply UI strings with `provideMomentra({ uiStrings })`, keyed by **language** (applies to every region: `ja` covers `ja-JP`, `ja`, …) or by **full code** (one region only):

```ts
import { type MomentraLabels, type MomentraValidationMessages } from '@momentra/angular';

const JA_LABELS: MomentraLabels = { today: '今日', previousMonth: '前の月', /* … every label */ };
const JA_MESSAGES: MomentraValidationMessages = { required: '必須項目です。', /* … every message */ };

provideMomentra({
  uiStrings: {
    ja: { labels: JA_LABELS, validationMessages: JA_MESSAGES }, // add a language
    fr: { labels: { today: 'Auj.' } },                           // correct one bundled string
    'pt-PT': { labels: { nextMonth: 'Mês seguinte' } },          // one region only
  },
});
```

- Entries are layered: the bundled pack for the language (or English), then the language entry, then the full-code entry, so partial entries are fine.
- They apply to `Intl`-derived locales and to the built-in `en-US` and `es-ES`. Locale objects you register in `locales` are used as they are.
- Type the full sets as `MomentraLabels` / `MomentraValidationMessages` so the compiler tells you when a string is missing, also after an update that adds one. For a type that accepts partial sets, use `MomentraUiStrings`. In dev mode, a language you supply only partly gets a one-time warning listing the strings still shown in English.
- Message templates keep the `{min}`, `{max}` and `{n}` placeholders of the English strings.

You can still register a complete locale object for one code (`provideMomentra({ locales: [createLocale('ja-JP', { labels, validationMessages })] })`) when you also need custom formats or names.

Limitation: languages that inflect the month name inside a date (Russian, Polish, Czech, Catalan, Greek…) get the standalone month name in long dates, e.g. Russian `28 ноябрь 2026` instead of `28 ноября 2026`. Override `longDateFormat`/`monthNames` with a custom locale where that matters.

Because derived locales rely on the runtime's `Intl`, names and word order can differ slightly between engines; use a fixed locale object where you need exact output (the built-in `en-US` is static for that reason).

## Defining a locale

```ts
import { createLocale, provideMomentra } from '@momentra/angular';

export const PORTUGUESE = createLocale('pt-BR', {
  firstDayOfWeek: 0,
  labels: { done: 'OK' }, // the other labels stay as bundled for Portuguese
});

provideMomentra({ locale: 'pt-BR', locales: [PORTUGUESE] });
```

`createLocale(code, overrides)` returns a complete `MomentraLocale`. `labels` and `validationMessages` may be partial: what you leave out stays as bundled for the language, else English. You can also write the whole object by hand, but then a new Momentra version that adds a string no longer compiles until you add it too. Fields:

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

### Changing formats and week start at runtime

`MomentraSettings` has a writable signal for each global option: `dateFormat`, `timeFormat`, `dateTimeFormat` and `firstDayOfWeek`. Each one starts with the value passed to `provideMomentra()`, or `undefined` if none was passed. Setting a signal updates every component that has no input of its own for that option: text is reformatted, placeholders change and calendars move their first column. Setting a signal back to `undefined` returns to the locale's own value.

```ts
const settings = inject(MomentraSettings);
settings.dateFormat.set('yyyy-MM-dd');   // e.g. from a user preference
settings.firstDayOfWeek.set(1);          // Monday
settings.dateFormat.set(undefined);      // back to the locale's pattern
```

`firstDayOfWeek` takes an integer from 0 (Sunday) to 6 (Saturday). Any other value is ignored, the locale's first day applies, and dev mode logs a warning.

The date-time input and picker use the global `dateTimeFormat` only when they set none of `format`, `dateFormat`, `timeFormat`, `hourFormat` or `showSeconds`. Otherwise their pattern is built from the date and time parts.

## Parsing

Parsing is **pattern-based and locale-aware**: month/weekday names are matched case-insensitively in the locale's language, numeric fields are range-checked, and the text must match the whole pattern. Typed or pasted text is tried, in order, against:

1. the display format (`format`, else the locale's pattern), so ambiguous text such as `01/02/2026` always keeps its meaning;
2. the extra `parseFormats` (component input, else the global `provideMomentra({ parseFormats })`), e.g. `['d MMM yyyy', 'yyyyMMdd']`;
3. ISO 8601 shaped like the field: `yyyy-MM-dd` for dates (and `yyyy-MM` for month fields), `HH:mm[:ss]` for times, `yyyy-MM-ddTHH:mm[:ss]` / `yyyy-MM-dd HH:mm[:ss]` / `yyyy-MM-dd` for date-times;
4. the display format with every character of `dateSeparators` treated as the same date separator. The default is `/.-`, so `28.11.2026` reads as `28/11/2026`; `provideMomentra({ dateSeparators: '/.-,' })` also accepts `28,11,2026`;
5. the same, with the spaces around the separators and any text after the date left out. The Czech pattern `dd. MM. yyyy` also reads `28.11.2026`, and the Bulgarian `dd.MM.yyyy г.` reads it without the `г.`.

AM and PM may be typed without the spaces and dots of the locale's label: where it is `p. m.`, `pm` and `p.m.` work too.

A two-digit year (`yy`) below `twoDigitYearPivot` (default `70`) falls in the 2000s, the rest in the 1900s: `69` is 2069, `70` is 1970.

Each candidate is parsed strictly (the whole text must match and the date must exist). On blur the text is rewritten in the display format. Free text ("next Friday") is not understood.

## Right-to-left

Components follow the text direction of the page: set `dir="rtl"` on `<html>`, on a container, or on the component itself (the CDK `Dir` directive works too, since it sets the same attribute). Direction is read from the nearest `dir` attribute, falling back to the computed CSS `direction`.

- Layout uses CSS logical properties, so fields, popups, presets and the two-month range popup mirror; the previous/next chevrons flip to point at the start/end edge.
- In calendars and time lists, `←`/`→` follow the visual direction: in RTL, `←` moves to the next day (or the next list) and `→` to the previous one. `↑`/`↓`, `Home`/`End` and `PageUp`/`PageDown` are unchanged.
- Popups are rendered in the overlay container, outside your page's DOM, so each popup copies its field's direction when it opens and is anchored to the field's start edge (its right edge in RTL).
- The direction is read when the popup opens; switching `dir` while a popup is open applies the next time it opens.

## Not covered

Non-Gregorian calendars, and non-Latin numerals in typed input (digits must be ASCII `0–9`; patterns derived from `Intl` use `latn` numerals).
