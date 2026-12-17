import { Injectable, inject, isDevMode, signal } from '@angular/core';
import type { DateAdapter } from '../adapters/date-adapter';
import { DEFAULT_MOMENTRA_CONFIG, type MomentraConfig, type MomentraTheme } from '../config/momentra-config';
import { MOMENTRA_CONFIG, MOMENTRA_DATE_ADAPTER, MOMENTRA_LOCALES } from '../tokens/tokens';
import { hyphenated, intlLocaleCode } from '../utils/locale-code';
import {
  EN_US_LOCALE,
  ES_ES_LOCALE,
  EN_LABELS,
  EN_VALIDATION_MESSAGES,
  createLocale,
  hasUiStrings,
  localeLanguage,
  type MomentraLocale,
  type MomentraUiStrings,
} from '../../localization/locale';

/** Per-component overrides applied on top of the global configuration. */
export interface LocaleOverrides {
  locale?: string | MomentraLocale | null;
  dateFormat?: string | null;
  timeFormat?: string | null;
  dateTimeFormat?: string | null;
  firstDayOfWeek?: number | null;
}

/**
 * Read-only access to the effective Momentra configuration. Resolves locales (registered,
 * built-in or `Intl`-derived) and applies global and per-component overrides.
 */
@Injectable({ providedIn: 'root' })
export class MomentraSettings {
  readonly config: Readonly<MomentraConfig> = inject(MOMENTRA_CONFIG, { optional: true }) ?? DEFAULT_MOMENTRA_CONFIG;
  /**
   * The global theme, seeded from `config.theme`. Set it to re-theme every component that has no
   * `theme` input of its own, e.g. from an app-level dark mode toggle.
   */
  readonly theme = signal<MomentraTheme>(this.config.theme);

  /**
   * The global locale, seeded from `config.locale`. Set it to switch the language of every component
   * that has no `locale` input of its own, e.g. from an app-level language menu.
   */
  readonly locale = signal<string | MomentraLocale>(this.config.locale);

  /**
   * The global date pattern (e.g. `'yyyy-MM-dd'`), seeded from `config.dateFormat`. Set it to change
   * the format of every component without its own format input; `undefined` uses the locale's pattern.
   */
  readonly dateFormat = signal<string | undefined>(this.config.dateFormat);
  /** The global time pattern (e.g. `'HH:mm'`), like {@link dateFormat}; `undefined` uses the locale's. */
  readonly timeFormat = signal<string | undefined>(this.config.timeFormat);
  /**
   * The global date-time pattern, like {@link dateFormat}. `undefined` combines the date and time
   * patterns in effect.
   */
  readonly dateTimeFormat = signal<string | undefined>(this.config.dateTimeFormat);
  /**
   * The global first day of the week (0 = Sunday … 6 = Saturday), seeded from `config.firstDayOfWeek`.
   * Set it to change every component without its own `firstDayOfWeek` input; `undefined` uses the
   * locale's first day.
   */
  readonly firstDayOfWeek = signal<number | undefined>(this.config.firstDayOfWeek);
  private readonly registered = inject(MOMENTRA_LOCALES);
  private readonly adapterToken = inject(MOMENTRA_DATE_ADAPTER);
  private readonly cache = new Map<string, MomentraLocale>();
  private readonly warnedDays = new Set<number>();

  /** The configured date adapter, typed for the caller's date type. */
  adapter<TDate>(): DateAdapter<TDate> {
    return this.adapterToken as DateAdapter<TDate>;
  }

  /** Resolves a locale spec to a complete locale with global overrides applied. */
  resolveLocale(overrides: LocaleOverrides = {}): MomentraLocale {
    const spec = overrides.locale || this.locale();
    const base = typeof spec === 'string' ? this.byCode(spec) : spec;
    const firstDayOfWeek = this.validDay(overrides.firstDayOfWeek) ?? this.validDay(this.firstDayOfWeek());
    const dateFormat = overrides.dateFormat || this.dateFormat();
    const timeFormat = overrides.timeFormat || this.timeFormat();
    const dateTimeFormat = overrides.dateTimeFormat || this.dateTimeFormat();
    const messages = this.config.validationMessages;
    const derivedDateTime =
      dateTimeFormat ?? (dateFormat || timeFormat ? `${dateFormat ?? base.dateFormat} ${timeFormat ?? base.timeFormat}` : undefined);
    return {
      ...base,
      ...(firstDayOfWeek != null ? { firstDayOfWeek } : {}),
      ...(dateFormat ? { dateFormat } : {}),
      ...(timeFormat ? { timeFormat } : {}),
      ...(derivedDateTime ? { dateTimeFormat: derivedDateTime } : {}),
      ...(messages ? { validationMessages: { ...base.validationMessages, ...messages } } : {}),
    };
  }

  /** A first day of the week, or `undefined` when unset or not an integer from 0 to 6 (the locale's then applies). */
  private validDay(day: number | null | undefined): number | undefined {
    if (day == null) {
      return undefined;
    }
    if (Number.isInteger(day) && day >= 0 && day <= 6) {
      return day;
    }
    if (isDevMode() && !this.warnedDays.has(day)) {
      this.warnedDays.add(day);
      console.warn(`Momentra: firstDayOfWeek must be an integer from 0 (Sunday) to 6 (Saturday); got ${day}. Using the locale's first day.`);
    }
    return undefined;
  }

  private byCode(localeCode: string): MomentraLocale {
    const code = hyphenated(localeCode);
    const registered = this.registered.find((l) => hyphenated(l.code) === code);
    if (registered) {
      return registered;
    }
    let locale = this.cache.get(code);
    if (!locale && intlLocaleCode(code) === null) {
      locale = this.byCode(EN_US_LOCALE.code);
      this.cache.set(code, locale);
      if (isDevMode()) {
        console.warn(`Momentra: "${localeCode}" is not a valid locale code (expected one like "en-US"); using "${locale.code}".`);
      }
    }
    if (!locale) {
      const base =
        code === EN_US_LOCALE.code ? EN_US_LOCALE : code === ES_ES_LOCALE.code ? ES_ES_LOCALE : createLocale(code);
      const supplied = this.suppliedUiStrings(code);
      locale = supplied.length ? withUiStrings(base, supplied) : base;
      this.cache.set(code, locale);
      if (isDevMode()) {
        this.warnAboutEnglishFallback(code, supplied);
      }
    }
    return locale;
  }

  /** The app's `uiStrings` entries for `code`: the language entry first, then the full-code entry. */
  private suppliedUiStrings(code: string): MomentraUiStrings[] {
    const all = this.config.uiStrings;
    if (!all) {
      return [];
    }
    const keys = [localeLanguage(code), code].filter((key, i, list) => list.indexOf(key) === i);
    return keys.flatMap((key) => Object.keys(all).filter((k) => hyphenated(k) === key)).map((key) => all[key]);
  }

  /** Dev-mode hint when a language Momentra does not bundle shows (some) English UI strings. */
  private warnAboutEnglishFallback(code: string, supplied: readonly MomentraUiStrings[]): void {
    if (hasUiStrings(code)) {
      return;
    }
    if (!supplied.length) {
      console.warn(
        `Momentra: no UI strings for locale "${code}"; labels and validation messages fall back to English. ` +
          `Provide them with provideMomentra({ uiStrings: { '${localeLanguage(code)}': { labels, validationMessages } } }).`,
      );
      return;
    }
    const provided = new Set(
      supplied.flatMap((s) => [...Object.keys(s.labels ?? {}), ...Object.keys(s.validationMessages ?? {})]),
    );
    const missing = [...Object.keys(EN_LABELS), ...Object.keys(EN_VALIDATION_MESSAGES)].filter((key) => !provided.has(key));
    if (missing.length) {
      console.warn(`Momentra: UI strings for locale "${code}" are incomplete; these fall back to English: ${missing.join(', ')}.`);
    }
  }
}

/** Layers app-supplied strings (in order) over the locale's own labels and validation messages. */
function withUiStrings(locale: MomentraLocale, supplied: readonly MomentraUiStrings[]): MomentraLocale {
  return {
    ...locale,
    labels: Object.assign({}, locale.labels, ...supplied.map((s) => s.labels ?? {})),
    validationMessages: Object.assign({}, locale.validationMessages, ...supplied.map((s) => s.validationMessages ?? {})),
  };
}
