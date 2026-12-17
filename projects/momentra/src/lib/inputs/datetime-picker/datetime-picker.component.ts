import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkConnectedOverlay } from '@angular/cdk/overlay';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  TemplateRef,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import type { ValidationErrors } from '@angular/forms';
import { InfiniteCalendarComponent } from '../../calendar/infinite-calendar/infinite-calendar.component';
import { CalendarComponent, type MtrCellContext } from '../../calendar/calendar/calendar.component';
import { provideMomentraControl } from '../../core/forms/momentra-form-control';
import type { LocaleOverrides } from '../../core/services/momentra-settings';
import { createDisabledPredicate, type DisabledDates } from '../../core/utils/disabled-dates';
import { globalDateTimePattern, normalizeStep, resolveTimePattern, snapToSteps } from '../../core/utils/time-engine';
import { validateDate } from '../../core/validators/validation';
import { patternHasSeconds, patternUses12Hours } from '../../formatting/format-pattern';
import { MtrThemeDirective } from '../../theming/theme.directive';
import { MtrFieldShell } from '../shared/field-shell.component';
import { MomentraPopupControl } from '../shared/popup-control';
import { MtrTimeSelector } from '../shared/time-selector.component';

/**
 * A combined date and time input. The popup shows a calendar next to hour/minute lists.
 *
 * The value is a **local date-time** (wall-clock fields in the local zone, no conversion to UTC).
 * `min`/`max` are compared as exact date-times; the time lists only restrict the time of day on
 * the boundary days.
 *
 * @example
 * ```html
 * <mtr-datetime-picker [(ngModel)]="appointment" dateFormat="yyyy-MM-dd" hourFormat="24" [minuteStep]="15" />
 * ```
 */
@Component({
  selector: 'mtr-datetime-picker',
  templateUrl: './datetime-picker.component.html',
  styleUrl: './datetime-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MtrFieldShell, CalendarComponent, InfiniteCalendarComponent, MtrTimeSelector, CdkConnectedOverlay, CdkTrapFocus],
  hostDirectives: [{ directive: MtrThemeDirective, inputs: ['theme'] }],
  providers: [provideMomentraControl(() => DateTimePickerComponent)],
  host: { class: 'mtr-datetime-picker', '[class.mtr-invalid]': 'invalid()', '[class.mtr-open]': 'open()' },
})
export class DateTimePickerComponent<TDate = Date> extends MomentraPopupControl<TDate> {

  /** Full date-time pattern. Overrides `dateFormat`, `timeFormat`, `hourFormat` and `showSeconds`. */
  readonly format = input<string | null | undefined>(undefined);
  /** Date part of the pattern, e.g. `'yyyy-MM-dd'`. Defaults to the locale's date format. */
  readonly dateFormat = input<string | null | undefined>(undefined);
  /** Time part of the pattern, e.g. `'HH:mm'`. Defaults to the locale's time format. */
  readonly timeFormat = input<string | null | undefined>(undefined);
  /** `12` or `24`. Defaults to the time pattern's clock. */
  readonly hourFormat = input<12 | 24 | null | undefined>(undefined);
  /** Shows seconds. Defaults to whatever the time pattern shows. */
  readonly showSeconds = input<boolean | null | undefined>(undefined);
  readonly hourStep = input(1);
  readonly minuteStep = input(1);
  readonly secondStep = input(1);
  /** Dates that cannot be selected: a predicate or a list of days. */
  readonly disabledDates = input<DisabledDates<TDate> | null | undefined>(null);
  /** Custom content for day cells in the calendar. */
  readonly cellTemplate = input<TemplateRef<MtrCellContext<TDate>> | null | undefined>(null);
  /** Shows the *Today* button in the calendar. Defaults to the global setting. */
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
   * `'split'`: calendar and time lists side by side. `'tabs'`: a Date tab and a Time tab with Cancel / Set
   * buttons (narrow popup; picking a date switches to the Time tab). Closing the popup any other way
   * than with Set (Escape, a click outside) discards what was picked in it, like Cancel.
   */
  readonly layout = input<'split' | 'tabs'>('split');

  protected readonly tab = signal<'date' | 'time'>('date');
  /** Tabs layout: the value to restore unless *Set* is pressed. */
  private previous: TDate | null = null;
  /** Tabs layout: the value the popup set last, waiting for *Set* (`null`: nothing to discard). */
  private unconfirmed: TDate | null = null;
  /** Tabs layout: whether a time was chosen since opening. */
  protected readonly timeChosen = signal(false);
  protected readonly canSet = computed(() => this.value() != null && this.timeChosen());

  private readonly calendar = viewChild(CalendarComponent);
  private readonly infiniteCalendar = viewChild(InfiniteCalendarComponent);
  private readonly timeSelector = viewChild(MtrTimeSelector);
  private readonly tabElements = viewChildren<ElementRef<HTMLElement>>('tabButton');
  private readonly injector = inject(Injector);

  protected override readonly localeOverrides = computed<LocaleOverrides>(() => ({
    dateFormat: this.dateFormat(),
    timeFormat: this.timeFormat(),
  }));

  private readonly timePattern = computed(() =>
    resolveTimePattern({
      format: this.timeFormat(),
      hourFormat: this.hourFormat(),
      showSeconds: this.showSeconds(),
      localePattern: this.effectiveLocale().timeFormat,
    }),
  );
  protected readonly pattern = computed(
    () =>
      this.format() ??
      globalDateTimePattern(this.settings.dateTimeFormat(), [this.dateFormat(), this.timeFormat(), this.hourFormat(), this.showSeconds()]) ??
      `${this.effectiveLocale().dateFormat} ${this.timePattern()}`,
  );
  protected readonly use12Hours = computed(() => patternUses12Hours(this.pattern()));
  protected readonly secondsVisible = computed(() => patternHasSeconds(this.pattern()));
  protected readonly calendarStart = computed(() => this.value() ?? this.initialDate() ?? null);

  private readonly steps = computed(() => ({
    hour: normalizeStep(this.hourStep(), this.use12Hours() ? 12 : 24),
    minute: normalizeStep(this.minuteStep(), 60),
    second: normalizeStep(this.secondStep(), 60),
  }));

  /** The time-of-day limits that apply on the currently selected day (only the boundary days are limited). */
  protected readonly timeMin = computed(() => this.boundaryFor(this.min()));
  protected readonly timeMax = computed(() => this.boundaryFor(this.max()));

  private boundaryFor(bound: TDate | null | undefined): TDate | null {
    const value = this.value();
    return bound && value && this.adapter.isValid(bound) && this.adapter.isSameDay(bound, value) ? bound : null;
  }

  protected override validateValue(value: TDate | null): ValidationErrors | null {
    return validateDate(this.adapter, value, {
      min: this.min(),
      max: this.max(),
      isDisabled: createDisabledPredicate(this.adapter, this.disabledDates()),
      granularity: 'instant',
      required: this.required(),
    });
  }

  protected override extraValidationDependencies(): unknown {
    return this.disabledDates();
  }

  protected override clampToBounds(date: TDate): TDate {
    const min = this.min();
    const max = this.max();
    return this.adapter.clamp(
      date,
      min && this.adapter.isValid(min) ? min : null,
      max && this.adapter.isValid(max) ? max : null,
    );
  }

  protected override unitStep(kind: string): number {
    const steps = this.steps();
    return kind === 'hour24' || kind === 'hour12' ? steps.hour : kind === 'minute' ? steps.minute : kind === 'second' ? steps.second : 1;
  }

  /** `ArrowUp`/`ArrowDown` step minutes; `Shift` steps days, `Ctrl` steps hours. */
  protected override stepValue(direction: 1 | -1, event: KeyboardEvent): TDate {
    const base = this.value() ?? this.adapter.now();
    const steps = this.steps();
    if (event.shiftKey) {
      return this.adapter.addDays(base, direction);
    }
    const minutes = event.ctrlKey || event.metaKey ? steps.hour * 60 : steps.minute;
    const date = this.adapter.withTime(
      base,
      this.adapter.getHours(base),
      this.adapter.getMinutes(base),
      this.adapter.getSeconds(base),
    );
    const total = this.adapter.secondsOfDay(date) + direction * minutes * 60;
    const dayShift = Math.floor(total / 86400);
    const inDay = total - dayShift * 86400;
    return this.adapter.withTime(
      this.adapter.addDays(date, dayShift),
      Math.floor(inDay / 3600),
      Math.floor((inDay % 3600) / 60),
      inDay % 60,
    );
  }

  protected override onAttach(): void {
    this.unconfirmed = null;
    this.timeChosen.set(this.value() != null);
    this.tab.set('date');
    super.onAttach();
  }

  protected override focusPopup(): void {
    if (this.layout() === 'split') {
      this.calendar()?.focusActiveCell();
    } else if (this.tab() === 'date') {
      this.infiniteCalendar()?.focusActiveCell();
    } else {
      this.timeSelector()?.focusFirst();
    }
  }

  /** Arrow keys, `Home` and `End` select a tab and move focus to it. With two tabs, both arrows switch. */
  protected onTabKeydown(event: KeyboardEvent): void {
    const other = this.tab() === 'date' ? 'time' : 'date';
    const next = { ArrowLeft: other, ArrowRight: other, Home: 'date', End: 'time' }[event.key] as 'date' | 'time' | undefined;
    if (next && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      this.tab.set(next);
      this.tabElements()[next === 'date' ? 0 : 1]?.nativeElement.focus();
    }
  }

  /** Sets a value picked in the popup. In the tabs layout it stays discardable until *Set*. */
  private setFromPopup(date: TDate): void {
    if (this.layout() === 'tabs') {
      if (this.unconfirmed === null || !this.adapter.isEqual(this.value(), this.unconfirmed)) {
        this.previous = this.value(); // the last value that did not come from the popup
      }
      this.unconfirmed = date;
    }
    this.setFromUi(date);
  }

  protected override afterPopupClose(): void {
    // A value typed or written since the last pick is not the popup's to discard.
    if (this.unconfirmed !== null && this.adapter.isEqual(this.value(), this.unconfirmed)) {
      this.setFromUi(this.previous);
    }
    this.unconfirmed = null;
    super.afterPopupClose();
  }

  protected onCalendarSelect(day: TDate): void {
    const current = this.value();
    const next = current && this.adapter.isValid(current) ? this.adapter.combine(day, current) : day;
    this.setFromPopup(this.clampToBounds(next));
    this.markTouched();
    if (this.layout() === 'tabs') {
      this.tab.set('time');
      // The picked cell is gone with its tab: continue in the time lists.
      afterNextRender(() => this.focusPopup(), { injector: this.injector });
    }
  }

  protected cancel(): void {
    this.closePopup(true);
  }

  protected onTimeChange(date: TDate): void {
    this.timeChosen.set(true);
    this.setFromPopup(this.clampToBounds(date));
  }

  /** Sets the current date and time, snapped to the configured steps and limits. */
  protected selectNow(): void {
    const now = this.adapter.now();
    const snapped = snapToSteps(
      { hours: this.adapter.getHours(now), minutes: this.adapter.getMinutes(now), seconds: this.adapter.getSeconds(now) },
      this.steps(),
      this.secondsVisible(),
    );
    this.setFromUi(
      this.clampToBounds(this.adapter.withTime(this.adapter.startOfDay(now), snapped.hours, snapped.minutes, snapped.seconds)),
    );
    this.markTouched();
  }

  protected done(): void {
    this.unconfirmed = null;
    this.closePopup(true);
  }
}
