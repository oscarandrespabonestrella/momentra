import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkConnectedOverlay } from '@angular/cdk/overlay';
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  booleanAttribute,
  computed,
  input,
  signal,
  viewChild,
} from '@angular/core';
import type { ValidationErrors } from '@angular/forms';
import { CalendarComponent, type MtrCellContext } from '../../calendar/calendar/calendar.component';
import { provideMomentraControl } from '../../core/forms/momentra-form-control';
import type { LocaleOverrides } from '../../core/services/momentra-settings';
import { createDisabledPredicate, type DisabledDates } from '../../core/utils/disabled-dates';
import { readDateValue, writeDateValue, type DateValueFormat } from '../../core/forms/date-value';
import { validatePeriod } from '../../core/validators/validation';
import { representativeDate, type CalendarView } from '../../core/utils/calendar-engine';
import { periodPattern, type PeriodView } from '../../core/utils/period-pattern';
import { MtrThemeDirective } from '../../theming/theme.directive';
import { MtrFieldShell } from '../shared/field-shell.component';
import { MomentraPopupControl } from '../shared/popup-control';

/** What a date picker selects: a day (default), a month (its first day) or a year (1 January). */
export type MtrSelectionView = PeriodView;

const VIEW_ORDER: readonly CalendarView[] = ['day', 'month', 'year', 'decade'];

/**
 * A date input with a calendar popup.
 *
 * The value is the **local start of the selected day** (`Date` at 00:00 in the local zone), so the
 * calendar day never shifts with the time zone. Works with `formControl`, `formControlName` and
 * `ngModel`; it also accepts ISO `yyyy-MM-dd` strings written by the forms API.
 *
 * With `selectionView="month"` or `"year"` it is a month or year picker: the text shows the locale's
 * pattern without the day (`MM/yyyy`, `yyyy`), the calendar opens on months or years, and the value is
 * the first day of the period.
 *
 * @example
 * ```html
 * <mtr-date-picker [(ngModel)]="date" [min]="today" placeholder="Choose a date" />
 * ```
 */
@Component({
  selector: 'mtr-date-picker',
  templateUrl: './date-picker.component.html',
  styleUrl: './date-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MtrFieldShell, CalendarComponent, CdkConnectedOverlay, CdkTrapFocus],
  hostDirectives: [{ directive: MtrThemeDirective, inputs: ['theme'] }],
  providers: [provideMomentraControl(() => DatePickerComponent)],
  host: { class: 'mtr-date-picker', '[class.mtr-invalid]': 'invalid()', '[class.mtr-open]': 'open()' },
})
export class DatePickerComponent<TDate = Date> extends MomentraPopupControl<TDate> {

  /** Date pattern, e.g. `'dd/MM/yyyy'`. Defaults to the locale's date format. */
  readonly format = input<string | null | undefined>(undefined);
  /**
   * How the value is exchanged with Angular Forms: `'date'` (default: an adapter date at local
   * midnight), `'iso'` (a `yyyy-MM-dd` string) or `'utc-date'` (a `Date` at UTC midnight of the
   * day, for back ends that store dates that way). Defaults to the global `valueFormat`.
   * `[(value)]` always holds an adapter date.
   */
  readonly valueFormat = input<DateValueFormat | null | undefined>(undefined);
  /** Dates that cannot be selected: a predicate or a list of days. */
  readonly disabledDates = input<DisabledDates<TDate> | null | undefined>(null);
  /** Custom content for day cells in the calendar. */
  readonly cellTemplate = input<TemplateRef<MtrCellContext<TDate>> | null | undefined>(null);
  /** Shows the *Today* button in the popup. Defaults to the global setting. */
  readonly showToday = input<boolean | null | undefined, unknown>(undefined, {
    transform: (v) => (v == null ? undefined : booleanAttribute(v)),
  });
  /** Shows previous/next year buttons in the calendar header. Defaults to the global setting. */
  readonly showYearNavigation = input<boolean | null | undefined, unknown>(undefined, {
    transform: (v) => (v == null ? undefined : booleanAttribute(v)),
  });
  /** Month to show when the popup opens with no value. Defaults to today. */
  readonly initialDate = input<TDate | null | undefined>(null);
  /**
   * What the picker selects: `'day'` (default), `'month'` or `'year'`. With a month or year, the value
   * is the first day of the period, the text pattern drops the day (and month) from the locale's date
   * pattern unless `format` is set, and `min`/`max` are checked per period (the month that contains
   * `min` is allowed). `disabledDates` only applies to days.
   */
  readonly selectionView = input<MtrSelectionView>('day');
  /**
   * The calendar view the popup opens in: `'day'`, `'month'`, `'year'` or `'decade'`. Coarser views
   * drill down to the selection view. Defaults to the selection view; a finer view than the selection
   * view is ignored.
   */
  readonly startView = input<CalendarView | null | undefined>(undefined);
  /**
   * Shows *Cancel* and *Set* buttons in the popup. A pick (or *Today*) is then only pending: the value
   * changes when *Set* is pressed, and *Cancel*, `Escape` or an outside click discard it.
   * `closeOnSelect` does not apply.
   */
  readonly showActions = input(false, { transform: booleanAttribute });

  /** The pick waiting for *Set* (`undefined`: nothing pending). */
  private readonly pending = signal<TDate | null | undefined>(undefined);
  /** What the calendar shows as selected: the pending pick, else the value. */
  protected readonly shownValue = computed(() => {
    const pending = this.pending();
    return pending === undefined ? this.value() : pending;
  });

  private readonly calendar = viewChild(CalendarComponent);

  protected override readonly localeOverrides = computed<LocaleOverrides>(() => ({ dateFormat: this.format() }));
  protected readonly pattern = computed(() => {
    const pattern = this.effectiveLocale().dateFormat;
    return this.format() ? pattern : periodPattern(pattern, this.selectionView());
  });
  /** The view the calendar opens in: `startView`, never finer than the selection view. */
  protected readonly openingView = computed<CalendarView>(() => {
    const selection = this.selectionView();
    const start = this.startView() ?? selection;
    return VIEW_ORDER.indexOf(start) < VIEW_ORDER.indexOf(selection) ? selection : start;
  });
  protected readonly calendarStart = computed(() => this.value() ?? this.initialDate() ?? null);

  protected readonly effectiveValueFormat = computed<DateValueFormat>(
    () => this.valueFormat() ?? this.settings.config.valueFormat ?? 'date',
  );

  protected override readExternalValue(value: unknown): TDate | null {
    return this.toPeriod(readDateValue(this.adapter, value, this.effectiveValueFormat()));
  }

  /** Typed months and years take their missing fields from 1 January, so `02/2026` parses on the 30th. */
  protected override parseBase(): TDate | null {
    return this.selectionView() === 'day' ? null : this.adapter.create(this.adapter.getYear(this.adapter.today()), 0, 1);
  }

  protected override stepValue(direction: 1 | -1, event: KeyboardEvent): TDate {
    const view = this.selectionView();
    if (view === 'day') {
      return super.stepValue(direction, event);
    }
    const base = this.value() ?? this.adapter.today();
    const coarse = event.shiftKey || event.ctrlKey || event.metaKey;
    const stepped =
      view === 'month' && !coarse ? this.adapter.addMonths(base, direction) : this.adapter.addYears(base, view === 'year' && coarse ? 10 * direction : direction);
    return this.toPeriod(stepped) ?? stepped;
  }

  protected override clampToBounds(date: TDate): TDate {
    return this.toPeriod(super.clampToBounds(date)) ?? date;
  }

  /** The first day of the selected period (the date itself when selecting days). */
  private toPeriod(date: TDate | null): TDate | null {
    const view = this.selectionView();
    return date && view !== 'day' && this.adapter.isValid(date) ? representativeDate(this.adapter, view, date) : date;
  }

  protected override toFormValue(value: TDate | null): unknown {
    return writeDateValue(this.adapter, value, this.effectiveValueFormat());
  }

  protected override validateValue(value: TDate | null): ValidationErrors | null {
    return validatePeriod(this.adapter, value, this.selectionView(), {
      min: this.min(),
      max: this.max(),
      isDisabled: createDisabledPredicate(this.adapter, this.disabledDates()),
      required: this.required(),
    });
  }

  protected override extraValidationDependencies(): unknown {
    return [this.disabledDates(), this.selectionView()];
  }

  protected override focusPopup(): void {
    this.calendar()?.focusActiveCell();
  }

  protected override onAttach(): void {
    this.pending.set(undefined);
    super.onAttach();
  }

  /** *Set*: commits the pending pick and closes. */
  protected applyPending(): void {
    const pending = this.pending();
    this.pending.set(undefined);
    if (pending !== undefined) {
      this.setFromUi(pending);
    }
    this.markTouched();
    this.closePopup(true);
  }

  /** *Cancel*: discards the pending pick and closes. */
  protected cancelPending(): void {
    this.pending.set(undefined);
    this.closePopup(true);
  }

  protected onCalendarSelect(date: TDate): void {
    if (this.showActions()) {
      this.pending.set(date);
      return;
    }
    this.setFromUi(date);
    this.markTouched();
    if (this.shouldCloseOnSelect) {
      this.closePopup(true);
    }
  }
}
