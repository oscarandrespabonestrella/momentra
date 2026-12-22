import { intlLocaleCode } from '../core/utils/locale-code';

/**
 * User-facing strings used by Momentra components. Every string rendered or announced by a
 * component comes from here, so a locale fully controls the UI language.
 */
export interface MomentraLabels {
  readonly today: string;
  readonly clear: string;
  readonly done: string;
  readonly now: string;
  readonly openCalendar: string;
  readonly closeCalendar: string;
  readonly openTimePicker: string;
  readonly previousMonth: string;
  readonly nextMonth: string;
  readonly previousYear: string;
  readonly nextYear: string;
  readonly previousDecade: string;
  readonly nextDecade: string;
  readonly previousCentury: string;
  readonly nextCentury: string;
  readonly chooseView: string;
  readonly hours: string;
  readonly minutes: string;
  readonly seconds: string;
  readonly meridiem: string;
  readonly calendar: string;
  readonly months: string;
  readonly timeSelector: string;
  readonly presets: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly dateRange: string;
  readonly rangeSeparator: string;
  readonly selectedRange: string;
  readonly selectingEnd: string;
  /** Length of a picked range in the range popup footer; `{n}` is the day count. */
  readonly rangeDays: string;
  readonly cancel: string;
  readonly set: string;
  readonly date: string;
  readonly time: string;
  readonly dateAndTime: string;
  readonly increase: string;
  readonly decrease: string;
}

/**
 * Validation message templates keyed by Momentra error key. `{min}`, `{max}`, `{value}` style
 * placeholders are replaced with the formatted error payload.
 */
export interface MomentraValidationMessages {
  readonly required: string;
  readonly mtrInvalidDate: string;
  readonly mtrMinDate: string;
  readonly mtrMaxDate: string;
  readonly mtrDisabledDate: string;
  readonly mtrInvalidTime: string;
  readonly mtrMinTime: string;
  readonly mtrMaxTime: string;
  readonly mtrRangeIncomplete: string;
  readonly mtrRangeOrder: string;
  readonly mtrMinRangeLength: string;
  readonly mtrMaxRangeLength: string;
  /** The range contains a disabled day (`allowDisabledInRange: false`); `{date}` is the first one. */
  readonly mtrRangeIncludesDisabled: string;
}

/** A complete locale definition: names, default formats, week configuration and UI strings. */
export interface MomentraLocale {
  /** BCP-47 language tag, e.g. `en-US`. */
  readonly code: string;
  /** Full month names, January first. */
  readonly monthNames: readonly string[];
  /** Abbreviated month names, January first. */
  readonly monthNamesShort: readonly string[];
  /** Full weekday names, Sunday first. */
  readonly weekdayNames: readonly string[];
  /** Abbreviated weekday names, Sunday first. */
  readonly weekdayNamesShort: readonly string[];
  /** Narrow (1–2 letters) weekday names, Sunday first. */
  readonly weekdayNamesNarrow: readonly string[];
  readonly meridiem: { readonly am: string; readonly pm: string };
  /** 0 = Sunday … 6 = Saturday. */
  readonly firstDayOfWeek: number;
  readonly dateFormat: string;
  readonly timeFormat: string;
  readonly dateTimeFormat: string;
  readonly monthYearFormat: string;
  /** Long, human-readable date announced by screen readers, e.g. `EEEE, MMMM d, yyyy`. */
  readonly longDateFormat: string;
  readonly labels: MomentraLabels;
  readonly validationMessages: MomentraValidationMessages;
}

export const EN_LABELS: MomentraLabels = {
  today: 'Today',
  clear: 'Clear',
  done: 'Done',
  now: 'Now',
  openCalendar: 'Open calendar',
  closeCalendar: 'Close calendar',
  openTimePicker: 'Open time picker',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  previousYear: 'Previous year',
  nextYear: 'Next year',
  previousDecade: 'Previous decade',
  nextDecade: 'Next decade',
  previousCentury: 'Previous century',
  nextCentury: 'Next century',
  chooseView: 'Change calendar view',
  hours: 'Hours',
  minutes: 'Minutes',
  seconds: 'Seconds',
  meridiem: 'AM/PM',
  calendar: 'Calendar',
  months: 'Months',
  timeSelector: 'Time selector',
  presets: 'Presets',
  startDate: 'Start date',
  endDate: 'End date',
  dateRange: 'Date range',
  rangeSeparator: 'to',
  selectedRange: 'Selected range',
  selectingEnd: 'Select the end date',
  rangeDays: '{n} days',
  cancel: 'Cancel',
  set: 'Set',
  date: 'Date',
  time: 'Time',
  dateAndTime: 'Date and time',
  increase: 'Increase',
  decrease: 'Decrease',
};

export const EN_VALIDATION_MESSAGES: MomentraValidationMessages = {
  required: 'This field is required.',
  mtrInvalidDate: 'Enter a valid date.',
  mtrMinDate: 'The date must be on or after {min}.',
  mtrMaxDate: 'The date must be on or before {max}.',
  mtrDisabledDate: 'This date is not available.',
  mtrInvalidTime: 'Enter a valid time.',
  mtrMinTime: 'The time must be {min} or later.',
  mtrMaxTime: 'The time must be {max} or earlier.',
  mtrRangeIncomplete: 'Select both a start and an end date.',
  mtrRangeOrder: 'The end date must not be before the start date.',
  mtrMinRangeLength: 'The range must span at least {min} days.',
  mtrMaxRangeLength: 'The range must span at most {max} days.',
  mtrRangeIncludesDisabled: 'The range includes an unavailable date: {date}.',
};

/** Spanish UI strings, provided as a reference for writing your own locale. */
export const ES_LABELS: MomentraLabels = {
  today: 'Hoy',
  clear: 'Borrar',
  done: 'Aceptar',
  now: 'Ahora',
  openCalendar: 'Abrir calendario',
  closeCalendar: 'Cerrar calendario',
  openTimePicker: 'Abrir selector de hora',
  previousMonth: 'Mes anterior',
  nextMonth: 'Mes siguiente',
  previousYear: 'Año anterior',
  nextYear: 'Año siguiente',
  previousDecade: 'Década anterior',
  nextDecade: 'Década siguiente',
  previousCentury: 'Siglo anterior',
  nextCentury: 'Siglo siguiente',
  chooseView: 'Cambiar vista del calendario',
  hours: 'Horas',
  minutes: 'Minutos',
  seconds: 'Segundos',
  meridiem: 'AM/PM',
  calendar: 'Calendario',
  months: 'Meses',
  timeSelector: 'Selector de hora',
  presets: 'Atajos',
  startDate: 'Fecha de inicio',
  endDate: 'Fecha de fin',
  dateRange: 'Rango de fechas',
  rangeSeparator: 'a',
  selectedRange: 'Rango seleccionado',
  selectingEnd: 'Selecciona la fecha de fin',
  rangeDays: '{n} días',
  cancel: 'Cancelar',
  set: 'Aplicar',
  date: 'Fecha',
  time: 'Hora',
  dateAndTime: 'Fecha y hora',
  increase: 'Aumentar',
  decrease: 'Disminuir',
};

export const ES_VALIDATION_MESSAGES: MomentraValidationMessages = {
  required: 'Este campo es obligatorio.',
  mtrInvalidDate: 'Introduce una fecha válida.',
  mtrMinDate: 'La fecha debe ser igual o posterior a {min}.',
  mtrMaxDate: 'La fecha debe ser igual o anterior a {max}.',
  mtrDisabledDate: 'Esta fecha no está disponible.',
  mtrInvalidTime: 'Introduce una hora válida.',
  mtrMinTime: 'La hora debe ser {min} o posterior.',
  mtrMaxTime: 'La hora debe ser {max} o anterior.',
  mtrRangeIncomplete: 'Selecciona una fecha de inicio y una de fin.',
  mtrRangeOrder: 'La fecha de fin no puede ser anterior a la de inicio.',
  mtrMinRangeLength: 'El rango debe abarcar al menos {min} días.',
  mtrMaxRangeLength: 'El rango debe abarcar como máximo {max} días.',
  mtrRangeIncludesDisabled: 'El rango incluye una fecha no disponible: {date}.',
};

// The French, German, Italian and Portuguese strings below are first drafts that have not been
// reviewed by native speakers yet. Corrections are welcome; until then, an app can override any
// string with `provideMomentra({ uiStrings: { fr: { labels: { today: '…' } } } })`.

/** French UI strings (used for every `fr-*` locale). Pending native-speaker review. */
export const FR_LABELS: MomentraLabels = {
  today: 'Aujourd’hui',
  clear: 'Effacer',
  done: 'Terminé',
  now: 'Maintenant',
  openCalendar: 'Ouvrir le calendrier',
  closeCalendar: 'Fermer le calendrier',
  openTimePicker: 'Ouvrir le sélecteur d’heure',
  previousMonth: 'Mois précédent',
  nextMonth: 'Mois suivant',
  previousYear: 'Année précédente',
  nextYear: 'Année suivante',
  previousDecade: 'Décennie précédente',
  nextDecade: 'Décennie suivante',
  previousCentury: 'Siècle précédent',
  nextCentury: 'Siècle suivant',
  chooseView: 'Changer la vue du calendrier',
  hours: 'Heures',
  minutes: 'Minutes',
  seconds: 'Secondes',
  meridiem: 'AM/PM',
  calendar: 'Calendrier',
  months: 'Mois',
  timeSelector: 'Sélecteur d’heure',
  presets: 'Raccourcis',
  startDate: 'Date de début',
  endDate: 'Date de fin',
  dateRange: 'Plage de dates',
  rangeSeparator: 'au',
  selectedRange: 'Plage sélectionnée',
  selectingEnd: 'Sélectionnez la date de fin',
  rangeDays: '{n} jours',
  cancel: 'Annuler',
  set: 'Valider',
  date: 'Date',
  time: 'Heure',
  dateAndTime: 'Date et heure',
  increase: 'Augmenter',
  decrease: 'Diminuer',
};

export const FR_VALIDATION_MESSAGES: MomentraValidationMessages = {
  required: 'Ce champ est obligatoire.',
  mtrInvalidDate: 'Saisissez une date valide.',
  mtrMinDate: 'La date doit être le {min} ou après.',
  mtrMaxDate: 'La date doit être le {max} ou avant.',
  mtrDisabledDate: 'Cette date n’est pas disponible.',
  mtrInvalidTime: 'Saisissez une heure valide.',
  mtrMinTime: 'L’heure doit être {min} ou plus tard.',
  mtrMaxTime: 'L’heure doit être {max} ou plus tôt.',
  mtrRangeIncomplete: 'Sélectionnez une date de début et une date de fin.',
  mtrRangeOrder: 'La date de fin ne peut pas précéder la date de début.',
  mtrMinRangeLength: 'La plage doit couvrir au moins {min} jours.',
  mtrMaxRangeLength: 'La plage doit couvrir au plus {max} jours.',
  mtrRangeIncludesDisabled: 'La plage comprend une date indisponible : {date}.',
};

/** German UI strings (used for every `de-*` locale). Pending native-speaker review. */
export const DE_LABELS: MomentraLabels = {
  today: 'Heute',
  clear: 'Löschen',
  done: 'Fertig',
  now: 'Jetzt',
  openCalendar: 'Kalender öffnen',
  closeCalendar: 'Kalender schließen',
  openTimePicker: 'Zeitauswahl öffnen',
  previousMonth: 'Vorheriger Monat',
  nextMonth: 'Nächster Monat',
  previousYear: 'Vorheriges Jahr',
  nextYear: 'Nächstes Jahr',
  previousDecade: 'Vorheriges Jahrzehnt',
  nextDecade: 'Nächstes Jahrzehnt',
  previousCentury: 'Vorheriges Jahrhundert',
  nextCentury: 'Nächstes Jahrhundert',
  chooseView: 'Kalenderansicht wechseln',
  hours: 'Stunden',
  minutes: 'Minuten',
  seconds: 'Sekunden',
  meridiem: 'AM/PM',
  calendar: 'Kalender',
  months: 'Monate',
  timeSelector: 'Zeitauswahl',
  presets: 'Schnellauswahl',
  startDate: 'Startdatum',
  endDate: 'Enddatum',
  dateRange: 'Zeitraum',
  rangeSeparator: 'bis',
  selectedRange: 'Ausgewählter Zeitraum',
  selectingEnd: 'Enddatum auswählen',
  rangeDays: '{n} Tage',
  cancel: 'Abbrechen',
  set: 'Übernehmen',
  date: 'Datum',
  time: 'Uhrzeit',
  dateAndTime: 'Datum und Uhrzeit',
  increase: 'Erhöhen',
  decrease: 'Verringern',
};

export const DE_VALIDATION_MESSAGES: MomentraValidationMessages = {
  required: 'Dieses Feld ist erforderlich.',
  mtrInvalidDate: 'Geben Sie ein gültiges Datum ein.',
  mtrMinDate: 'Das Datum muss am oder nach dem {min} liegen.',
  mtrMaxDate: 'Das Datum muss am oder vor dem {max} liegen.',
  mtrDisabledDate: 'Dieses Datum ist nicht verfügbar.',
  mtrInvalidTime: 'Geben Sie eine gültige Uhrzeit ein.',
  mtrMinTime: 'Die Uhrzeit muss {min} oder später sein.',
  mtrMaxTime: 'Die Uhrzeit muss {max} oder früher sein.',
  mtrRangeIncomplete: 'Wählen Sie ein Start- und ein Enddatum.',
  mtrRangeOrder: 'Das Enddatum darf nicht vor dem Startdatum liegen.',
  mtrMinRangeLength: 'Der Zeitraum muss mindestens {min} Tage umfassen.',
  mtrMaxRangeLength: 'Der Zeitraum darf höchstens {max} Tage umfassen.',
  mtrRangeIncludesDisabled: 'Der Zeitraum enthält ein nicht verfügbares Datum: {date}.',
};

/** Italian UI strings (used for every `it-*` locale). Pending native-speaker review. */
export const IT_LABELS: MomentraLabels = {
  today: 'Oggi',
  clear: 'Cancella',
  done: 'Fatto',
  now: 'Adesso',
  openCalendar: 'Apri calendario',
  closeCalendar: 'Chiudi calendario',
  openTimePicker: 'Apri selettore orario',
  previousMonth: 'Mese precedente',
  nextMonth: 'Mese successivo',
  previousYear: 'Anno precedente',
  nextYear: 'Anno successivo',
  previousDecade: 'Decennio precedente',
  nextDecade: 'Decennio successivo',
  previousCentury: 'Secolo precedente',
  nextCentury: 'Secolo successivo',
  chooseView: 'Cambia vista del calendario',
  hours: 'Ore',
  minutes: 'Minuti',
  seconds: 'Secondi',
  meridiem: 'AM/PM',
  calendar: 'Calendario',
  months: 'Mesi',
  timeSelector: 'Selettore orario',
  presets: 'Scorciatoie',
  startDate: 'Data di inizio',
  endDate: 'Data di fine',
  dateRange: 'Intervallo di date',
  rangeSeparator: 'al',
  selectedRange: 'Intervallo selezionato',
  selectingEnd: 'Seleziona la data di fine',
  rangeDays: '{n} giorni',
  cancel: 'Annulla',
  set: 'Applica',
  date: 'Data',
  time: 'Ora',
  dateAndTime: 'Data e ora',
  increase: 'Aumenta',
  decrease: 'Diminuisci',
};

export const IT_VALIDATION_MESSAGES: MomentraValidationMessages = {
  required: 'Questo campo è obbligatorio.',
  mtrInvalidDate: 'Inserisci una data valida.',
  mtrMinDate: 'La data deve essere uguale o successiva al {min}.',
  mtrMaxDate: 'La data deve essere uguale o precedente al {max}.',
  mtrDisabledDate: 'Questa data non è disponibile.',
  mtrInvalidTime: 'Inserisci un orario valido.',
  mtrMinTime: 'L’orario deve essere {min} o successivo.',
  mtrMaxTime: 'L’orario deve essere {max} o precedente.',
  mtrRangeIncomplete: 'Seleziona una data di inizio e una di fine.',
  mtrRangeOrder: 'La data di fine non può precedere la data di inizio.',
  mtrMinRangeLength: 'L’intervallo deve coprire almeno {min} giorni.',
  mtrMaxRangeLength: 'L’intervallo deve coprire al massimo {max} giorni.',
  mtrRangeIncludesDisabled: 'L’intervallo include una data non disponibile: {date}.',
};

/**
 * Portuguese UI strings (used for every `pt-*` locale; wording chosen to read naturally in both
 * pt-BR and pt-PT). Pending native-speaker review.
 */
export const PT_LABELS: MomentraLabels = {
  today: 'Hoje',
  clear: 'Limpar',
  done: 'Concluído',
  now: 'Agora',
  openCalendar: 'Abrir calendário',
  closeCalendar: 'Fechar calendário',
  openTimePicker: 'Abrir seletor de horas',
  previousMonth: 'Mês anterior',
  nextMonth: 'Mês seguinte',
  previousYear: 'Ano anterior',
  nextYear: 'Ano seguinte',
  previousDecade: 'Década anterior',
  nextDecade: 'Década seguinte',
  previousCentury: 'Século anterior',
  nextCentury: 'Século seguinte',
  chooseView: 'Mudar a visualização do calendário',
  hours: 'Horas',
  minutes: 'Minutos',
  seconds: 'Segundos',
  meridiem: 'AM/PM',
  calendar: 'Calendário',
  months: 'Meses',
  timeSelector: 'Seletor de horas',
  presets: 'Atalhos',
  startDate: 'Data de início',
  endDate: 'Data de fim',
  dateRange: 'Intervalo de datas',
  rangeSeparator: 'a',
  selectedRange: 'Intervalo selecionado',
  selectingEnd: 'Selecione a data de fim',
  rangeDays: '{n} dias',
  cancel: 'Cancelar',
  set: 'Aplicar',
  date: 'Data',
  time: 'Hora',
  dateAndTime: 'Data e hora',
  increase: 'Aumentar',
  decrease: 'Diminuir',
};

export const PT_VALIDATION_MESSAGES: MomentraValidationMessages = {
  required: 'Este campo é obrigatório.',
  mtrInvalidDate: 'Insira uma data válida.',
  mtrMinDate: 'A data deve ser igual ou posterior a {min}.',
  mtrMaxDate: 'A data deve ser igual ou anterior a {max}.',
  mtrDisabledDate: 'Esta data não está disponível.',
  mtrInvalidTime: 'Insira uma hora válida.',
  mtrMinTime: 'A hora deve ser {min} ou posterior.',
  mtrMaxTime: 'A hora deve ser {max} ou anterior.',
  mtrRangeIncomplete: 'Selecione uma data de início e uma de fim.',
  mtrRangeOrder: 'A data de fim não pode ser anterior à data de início.',
  mtrMinRangeLength: 'O intervalo deve abranger pelo menos {min} dias.',
  mtrMaxRangeLength: 'O intervalo deve abranger no máximo {max} dias.',
  mtrRangeIncludesDisabled: 'O intervalo inclui uma data indisponível: {date}.',
};

interface UiStrings {
  readonly labels: MomentraLabels;
  readonly validationMessages: MomentraValidationMessages;
}

/**
 * UI strings supplied by the app for one language or locale (see `provideMomentra({ uiStrings })`).
 * Either part may be partial: missing strings come from the bundled pack for that language, else English.
 */
export interface MomentraUiStrings {
  readonly labels?: Partial<MomentraLabels>;
  readonly validationMessages?: Partial<MomentraValidationMessages>;
}

/**
 * What {@link createLocale} lets you change. `labels` and `validationMessages` may be partial: the
 * strings you leave out stay as bundled for the language, else English.
 */
export interface MomentraLocaleOverrides
  extends Partial<Omit<MomentraLocale, 'labels' | 'validationMessages'>>,
    MomentraUiStrings {}

/** Bundled UI strings by language subtag; `createLocale` picks them for any region of that language. */
const UI_STRINGS: Readonly<Record<string, UiStrings>> = {
  en: { labels: EN_LABELS, validationMessages: EN_VALIDATION_MESSAGES },
  es: { labels: ES_LABELS, validationMessages: ES_VALIDATION_MESSAGES },
  fr: { labels: FR_LABELS, validationMessages: FR_VALIDATION_MESSAGES },
  de: { labels: DE_LABELS, validationMessages: DE_VALIDATION_MESSAGES },
  it: { labels: IT_LABELS, validationMessages: IT_VALIDATION_MESSAGES },
  pt: { labels: PT_LABELS, validationMessages: PT_VALIDATION_MESSAGES },
};

/** The language subtag of a locale code, lower-cased: `'pt'` for `'pt-BR'`. */
export const localeLanguage = (code: string): string => code.split(/[-_]/)[0].toLowerCase();

/**
 * Whether Momentra ships UI strings for the language of `code` (`en`, `es`, `fr`, `de`, `it`, `pt`).
 * Other languages fall back to English unless you supply `labels` and `validationMessages`.
 */
export function hasUiStrings(code: string): boolean {
  return Object.hasOwn(UI_STRINGS, localeLanguage(code));
}

/** Quotes literal text for a Momentra pattern when it contains pattern letters or quotes. */
const quoteLiteral = (text: string): string => (/[A-Za-z']/.test(text) ? `'${text.replace(/'/g, "''")}'` : text);

/**
 * Derives a Momentra pattern with the locale's own word order and punctuation from
 * `Intl.DateTimeFormat#formatToParts`, e.g. `EEEE d MMMM yyyy` (en-GB), `EEEE, d. MMMM yyyy` (de),
 * `yyyy年MMMMd日EEEE` (zh). Returns `null` when a part has no Momentra token.
 */
function derivePattern(code: string, options: Intl.DateTimeFormatOptions): string | null {
  try {
    const parts = new Intl.DateTimeFormat(`${code}-u-ca-gregory-nu-latn`, { ...options, timeZone: 'UTC' }).formatToParts(
      new Date(Date.UTC(2033, 10, 22)),
    );
    let pattern = '';
    for (const part of parts) {
      switch (part.type) {
        case 'weekday':
          pattern += 'EEEE';
          break;
        case 'day':
          pattern += 'd';
          break;
        case 'month':
          // CJK locales write the month as a number followed by a literal (`11月`), not as a name.
          pattern += /^\d+$/.test(part.value) ? 'M' : 'MMMM';
          break;
        case 'year':
          pattern += 'yyyy';
          break;
        case 'literal':
          pattern += quoteLiteral(part.value);
          break;
        default:
          return null;
      }
    }
    return pattern;
  } catch {
    return null;
  }
}

/** Reference date used to derive localized names: Sunday 2 Jan 2033 … built per index. */
function intlNames(
  code: string,
  options: Intl.DateTimeFormatOptions,
  count: number,
  dateFor: (index: number) => Date,
): string[] {
  const formatter = new Intl.DateTimeFormat(code, { ...options, timeZone: 'UTC' });
  return Array.from({ length: count }, (_, i) => formatter.format(dateFor(i)));
}

/** Derives a Momentra date pattern (`yyyy`, `MM`, `dd`) from the locale's numeric short date. */
function deriveDatePattern(code: string): string | null {
  try {
    const text = new Intl.DateTimeFormat(`${code}-u-nu-latn`, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(2033, 10, 22)));
    if (!text.includes('2033') || !text.includes('11') || !text.includes('22')) {
      return null;
    }
    // Strip bidirectional marks some engines insert around parts.
    return text
      .replace(/[‎‏]/g, '')
      .replace('2033', 'yyyy')
      .replace('11', 'MM')
      .replace('22', 'dd');
  } catch {
    return null;
  }
}

function uses12HourClock(code: string): boolean {
  try {
    const cycle = new Intl.DateTimeFormat(code, { hour: 'numeric' }).resolvedOptions().hourCycle;
    return cycle === 'h12' || cycle === 'h11';
  } catch {
    return false;
  }
}

function deriveMeridiem(code: string): { am: string; pm: string } {
  try {
    const formatter = new Intl.DateTimeFormat(code, {
      hour: 'numeric',
      hour12: true,
      timeZone: 'UTC',
    });
    const part = (hour: number) =>
      formatter
        .formatToParts(new Date(Date.UTC(2033, 0, 1, hour)))
        .find((p) => p.type === 'dayPeriod')?.value;
    return { am: part(3) ?? 'AM', pm: part(15) ?? 'PM' };
  } catch {
    return { am: 'AM', pm: 'PM' };
  }
}

function deriveFirstDayOfWeek(code: string): number {
  try {
    const info = (
      new Intl.Locale(code) as Intl.Locale & {
        getWeekInfo?: () => { firstDay: number };
        weekInfo?: { firstDay: number };
      }
    );
    const firstDay = info.getWeekInfo?.().firstDay ?? info.weekInfo?.firstDay;
    if (firstDay !== undefined) {
      return firstDay % 7; // Intl uses 1 = Monday … 7 = Sunday
    }
  } catch {
    // fall through to default
  }
  return 0;
}

/**
 * Builds a locale from `Intl`: month/weekday names, default formats, the word order of long dates
 * and calendar titles, meridiem and first day of week are derived from the platform. UI strings
 * come from the bundled pack for the language (`en`, `es`, `fr`, `de`, `it`, `pt`; see
 * {@link hasUiStrings}), else English; `overrides` wins over both, string by string. Month names are those of the Gregorian
 * calendar, the only one Momentra shows. `en_US` is read as `en-US`; an empty or malformed code gives `en-US`.
 */
export function createLocale(localeCode: string, overrides: MomentraLocaleOverrides = {}): MomentraLocale {
  const code = intlLocaleCode(localeCode) ?? 'en-US';
  const monthDate = (i: number) => new Date(Date.UTC(2033, i, 15));
  // 2033-01-02 is a Sunday.
  const weekdayDate = (i: number) => new Date(Date.UTC(2033, 0, 2 + i));
  const datePattern = deriveDatePattern(code) ?? 'yyyy-MM-dd';
  const timePattern = uses12HourClock(code) ? 'hh:mm a' : 'HH:mm';
  const strings = hasUiStrings(code) ? UI_STRINGS[localeLanguage(code)] : UI_STRINGS['en'];
  const base: MomentraLocale = {
    code,
    monthNames: intlNames(code, { month: 'long', calendar: 'gregory' }, 12, monthDate),
    monthNamesShort: intlNames(code, { month: 'short', calendar: 'gregory' }, 12, monthDate),
    weekdayNames: intlNames(code, { weekday: 'long' }, 7, weekdayDate),
    weekdayNamesShort: intlNames(code, { weekday: 'short' }, 7, weekdayDate),
    weekdayNamesNarrow: intlNames(code, { weekday: 'narrow' }, 7, weekdayDate),
    meridiem: deriveMeridiem(code),
    firstDayOfWeek: deriveFirstDayOfWeek(code),
    dateFormat: datePattern,
    timeFormat: timePattern,
    dateTimeFormat: `${datePattern} ${timePattern}`,
    monthYearFormat: derivePattern(code, { year: 'numeric', month: 'long' }) ?? 'MMMM yyyy',
    longDateFormat:
      derivePattern(code, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) ?? 'EEEE, d MMMM yyyy',
    labels: strings.labels,
    validationMessages: strings.validationMessages,
  };
  return {
    ...base,
    ...overrides,
    labels: overrides.labels ? { ...base.labels, ...overrides.labels } : base.labels,
    validationMessages: overrides.validationMessages
      ? { ...base.validationMessages, ...overrides.validationMessages }
      : base.validationMessages,
  };
}

/** Built-in default locale. Static (not Intl-derived) so output is identical on every platform. */
export const EN_US_LOCALE: MomentraLocale = {
  code: 'en-US',
  monthNames: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ],
  monthNamesShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  weekdayNames: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  weekdayNamesShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  weekdayNamesNarrow: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
  meridiem: { am: 'AM', pm: 'PM' },
  firstDayOfWeek: 0,
  dateFormat: 'MM/dd/yyyy',
  timeFormat: 'hh:mm a',
  dateTimeFormat: 'MM/dd/yyyy hh:mm a',
  monthYearFormat: 'MMMM yyyy',
  longDateFormat: 'EEEE, MMMM d, yyyy',
  labels: EN_LABELS,
  validationMessages: EN_VALIDATION_MESSAGES,
};

/** Spanish (Spain) locale with Monday as the first day of the week. */
export const ES_ES_LOCALE: MomentraLocale = createLocale('es-ES', {
  firstDayOfWeek: 1,
  dateFormat: 'dd/MM/yyyy',
  timeFormat: 'HH:mm',
  dateTimeFormat: 'dd/MM/yyyy HH:mm',
});
