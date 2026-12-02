import { makeEnvironmentProviders, type EnvironmentProviders, type Provider, type Type } from '@angular/core';
import type { DateAdapter } from '../adapters/date-adapter';
import type { MomentraLocale, MomentraUiStrings, MomentraValidationMessages } from '../../localization/locale';
import type { DateValueFormat } from '../forms/date-value';
import { MOMENTRA_CONFIG, MOMENTRA_DATE_ADAPTER, MOMENTRA_LOCALES } from '../tokens/tokens';

export type MomentraTheme = 'light' | 'dark' | 'auto';

/** Global defaults. Every option can be overridden per component through its inputs. */
export interface MomentraConfig {
  /** A locale code (`'en-US'`, `'es-ES'`, any `Intl` tag or a code registered via `locales`) or a full locale object. */
  locale: string | MomentraLocale;
  /** Extra locales that may be referenced by code in `locale`. */
  locales: readonly MomentraLocale[];
  /** Overrides the locale's date pattern, e.g. `'yyyy-MM-dd'`. */
  dateFormat?: string;
  /** Overrides the locale's time pattern, e.g. `'HH:mm'`. */
  timeFormat?: string;
  /** Overrides the locale's date-time pattern. */
  dateTimeFormat?: string;
  /** 0 = Sunday … 6 = Saturday. Defaults to the locale's first day of the week. */
  firstDayOfWeek?: number;
  theme: MomentraTheme;
  /** Placeholder used by text inputs that do not set their own. Defaults to the active pattern. */
  placeholder?: string;
  /** Adapter class used for all components. Defaults to the native `Date` adapter. */
  dateAdapter?: Type<DateAdapter<unknown>>;
  /** Show the *Today* button in calendars. */
  showTodayButton: boolean;
  /** Show *Clear* buttons. */
  showClearButton: boolean;
  /** Close popups right after a selection is made (date picker and range picker). */
  closeOnSelect: boolean;
  /**
   * What opens a picker's popup besides its toggle button and `Alt+ArrowDown`: `'toggle'` (nothing
   * else, the default), `'click'` (clicking the text field) or `'focus'` (focusing or clicking it).
   * Popups opened from the field keep focus in it, so typing still works.
   */
  openOn?: MtrPopupOpenOn;
  /**
   * Shows picker popups as a bottom sheet over a backdrop, with larger touch targets: `true`, `false`
   * (default) or `'auto'` (on a coarse pointer with a viewport up to 640px wide, checked when the popup opens).
   */
  touchUi?: MtrTouchUi;
  /** Show previous/next year buttons in the day view header, beside the month arrows. */
  showYearNavigation?: boolean;
  /** Always render 6 weeks in the day view so the popup height never changes. */
  fixedWeeks: boolean;
  /** Overrides validation message templates, on top of those of the active locale. */
  validationMessages?: Partial<MomentraValidationMessages>;
  /**
   * Extra patterns accepted when parsing typed or pasted text, tried after the display format (e.g.
   * `['d MMM yyyy', 'yyyyMMdd']`). ISO input and the {@link dateSeparators} are always accepted.
   */
  parseFormats?: readonly string[];
  /**
   * Characters that typed text may use in place of the display pattern's date separator. Default
   * `'/.-'`, so `28-11-2026` and `28.11.2026` read as `28/11/2026`. Add `','` to accept `28,11,2026`.
   */
  dateSeparators?: string;
  /**
   * Two-digit years (`yy`) below this value fall in the 2000s, the rest in the 1900s. Default `70`:
   * `69` is 2069 and `70` is 1970. Use `100` to put every two-digit year in the 2000s.
   */
  twoDigitYearPivot?: number;
  /**
   * UI strings (labels and validation messages) for languages Momentra does not bundle, or
   * corrections to bundled ones. Keyed by language (`ja`, for every `ja-*` locale) or by full code
   * (`pt-PT`), the full code winning. Partial entries are completed from the bundled pack for that
   * language, else English. Applies to the built-in and `Intl`-derived locales, not to locale objects
   * registered in `locales`.
   *
   * ```ts
   * provideMomentra({ uiStrings: { ja: { labels: JA_LABELS, validationMessages: JA_MESSAGES } } })
   * ```
   */
  uiStrings?: Readonly<Record<string, MomentraUiStrings>>;
  /**
   * Default value format of the date-only controls with Angular Forms: `'date'` (adapter date at
   * local midnight, the default), `'iso'` (`yyyy-MM-dd` string) or `'utc-date'` (`Date` at UTC midnight).
   */
  valueFormat?: DateValueFormat;
}

/** What opens a picker's popup besides its toggle button; see {@link MomentraConfig.openOn}. */
export type MtrPopupOpenOn = 'toggle' | 'focus' | 'click';

/** Touch mode of a picker popup; see {@link MomentraConfig.touchUi}. */
export type MtrTouchUi = boolean | 'auto';

export const DEFAULT_MOMENTRA_CONFIG: Readonly<MomentraConfig> = Object.freeze({
  locale: 'en-US',
  locales: [],
  theme: 'light',
  showTodayButton: true,
  showClearButton: true,
  closeOnSelect: true,
  fixedWeeks: false,
});

/**
 * Configures Momentra. Call once in the application providers:
 *
 * ```ts
 * bootstrapApplication(App, {
 *   providers: [provideMomentra({ locale: 'es-ES', theme: 'auto' })],
 * });
 * ```
 */
export function provideMomentra(config: Partial<MomentraConfig> = {}): EnvironmentProviders {
  const resolved: MomentraConfig = Object.freeze({ ...DEFAULT_MOMENTRA_CONFIG, ...config });
  const providers: Provider[] = [
    { provide: MOMENTRA_CONFIG, useValue: resolved },
    { provide: MOMENTRA_LOCALES, useValue: resolved.locales },
  ];
  if (resolved.dateAdapter) {
    providers.push({ provide: MOMENTRA_DATE_ADAPTER, useClass: resolved.dateAdapter });
  }
  return makeEnvironmentProviders(providers);
}
