import { NgTemplateOutlet } from '@angular/common';
import { MtrCalendarCell, MtrGridcell } from '../shared/calendar-cell.directive';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  TemplateRef,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { ValidationErrors } from '@angular/forms';
import { MomentraFormControl, provideMomentraControl } from '../../core/forms/momentra-form-control';
import {
  NAVIGATION_KEYS,
  buildDayView,
  clampToRules,
  moveFocus,
  type CalendarCell,
  type CalendarContext,
  type NavigationKey,
} from '../../core/utils/calendar-engine';
import { createDisabledPredicate, type DisabledDates } from '../../core/utils/disabled-dates';
import { validateDate, type DateRules } from '../../core/validators/validation';
import { isRtl, logicalArrowKey } from '../../core/utils/direction';
import { MtrThemeDirective } from '../../theming/theme.directive';
import type { MtrCellContext } from '../calendar/calendar.component';

const CHUNK = 12; // months added per scroll extension
// ponytail: the window only grows (no DOM recycling); add real virtualisation if users scroll past ~100 months.

/**
 * A calendar whose months scroll continuously. The header follows the month in view.
 * Styling: `--mtr-infinite-height` / `--mtr-infinite-width` size the scroll area; all `--mtr-*` tokens apply.
 *
 * @example
 * ```html
 * <mtr-infinite-calendar [(value)]="date" style="--mtr-infinite-height: 360px" />
 * ```
 */
@Component({
  selector: 'mtr-infinite-calendar',
  templateUrl: './infinite-calendar.component.html',
  styleUrl: './infinite-calendar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, MtrCalendarCell, MtrGridcell],
  hostDirectives: [{ directive: MtrThemeDirective, inputs: ['theme'] }],
  providers: [provideMomentraControl(() => InfiniteCalendarComponent)],
  host: { class: 'mtr-infinite-calendar', '[class.mtr-disabled]': 'isDisabled()' },
})
export class InfiniteCalendarComponent<TDate = Date> extends MomentraFormControl<TDate, TDate | null> {
  private readonly injector = inject(Injector);
  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');

  readonly value = model<TDate | null>(null);
  readonly min = input<TDate | null | undefined>(null);
  readonly max = input<TDate | null | undefined>(null);
  protected readonly minMaxCheck = this.warnIfMinAfterMax(this.min, this.max);
  readonly disabledDates = input<DisabledDates<TDate> | null | undefined>(null);
  readonly cellTemplate = input<TemplateRef<MtrCellContext<TDate>> | null | undefined>(null);
  /** Month to show first when nothing is selected. Defaults to today. */
  readonly initialDate = input<TDate | null | undefined>(null);
  /** Shows the column of months next to the calendar (click one to scroll there). */
  readonly monthRail = input(true, { transform: booleanAttribute });
  readonly showToday = input<boolean | null | undefined, unknown>(undefined, {
    transform: (v) => (v == null ? undefined : booleanAttribute(v)),
  });

  readonly dateSelect = output<TDate>();

  private readonly before = signal(CHUNK);
  private readonly after = signal(CHUNK * 2);
  /** The date that owns keyboard focus. Clearing the value leaves it where it is. */
  protected readonly activeDate = linkedSignal<{ value: TDate | null; initial: TDate | null }, TDate>({
    source: () => ({ value: this.value(), initial: this.initialDate() ?? null }),
    computation: ({ value, initial }, previous) =>
      value ??
      (previous && this.adapter.isSameDay(previous.source.initial, initial) ? previous.value : (initial ?? this.adapter.today())),
  });
  /** Index (relative to `origin`) of the month at the top of the scroll area. */
  protected readonly topMonth = signal(0);

  private readonly rules = computed<DateRules<TDate>>(() => ({
    min: this.min(),
    max: this.max(),
    isDisabled: createDisabledPredicate(this.adapter, this.disabledDates()),
  }));
  private readonly focusDate = computed(() => clampToRules(this.adapter, this.activeDate(), this.rules()));
  /**
   * Anchor month of the rendered window; `before`/`after` count months around it. It moves only when
   * the focusable date falls outside the window, so picking a day never shifts the months.
   */
  private readonly origin = linkedSignal<TDate, TDate>({
    source: this.focusDate,
    computation: (date, previous) => {
      if (previous) {
        const index = this.monthsBetween(previous.value, date);
        if (untracked(() => index >= -this.before() && index < this.after())) {
          return previous.value;
        }
      }
      return this.adapter.startOfMonth(date);
    },
  });
  /** The day the user just picked: already in view, unlike a value written from outside. */
  private picked: TDate | null = null;
  private shownOrigin: TDate | null = null;

  private readonly context = computed<CalendarContext<TDate>>(() => ({
    adapter: this.adapter,
    locale: this.effectiveLocale(),
    firstDayOfWeek: this.effectiveLocale().firstDayOfWeek,
    rules: this.rules(),
    selected: this.value(),
    active: this.focusDate(),
  }));

  protected readonly months = computed(() => {
    const ctx = this.context();
    const out = [];
    for (let i = -this.before(); i < this.after(); i++) {
      const vm = buildDayView(ctx, this.adapter.addMonths(this.origin(), i));
      out.push({ index: i, title: vm.title, rows: vm.rows });
    }
    return out;
  });
  protected readonly rail = computed(() => {
    const a = this.adapter;
    const l = this.effectiveLocale();
    const top = this.topMonth();
    return Array.from({ length: 11 }, (_, k) => {
      const index = top - 5 + k;
      const d = a.addMonths(this.origin(), index);
      const newYear = a.getMonth(d) === 0;
      return {
        index,
        label: newYear ? String(a.getYear(d)) : a.format(d, 'MMM', l),
        year: newYear,
        current: index === top,
        aria: a.formatMonthYear(d, l),
      };
    });
  });
  protected readonly weekdays = computed(() => buildDayView(this.context(), this.origin()).weekdays);
  protected readonly headerTitle = computed(() => this.months().find((m) => m.index === this.topMonth())?.title ?? '');
  protected readonly showTodayButton = computed(() => this.showToday() ?? this.settings.config.showTodayButton);
  protected readonly todayDisabled = computed(() => {
    const { min, max, isDisabled } = this.rules();
    const a = this.adapter;
    const t = a.today();
    return (
      this.isDisabled() ||
      !!(min && a.isValid(min) && a.isBefore(t, a.startOfDay(min))) ||
      !!(max && a.isValid(max) && a.isAfter(t, max)) ||
      !!isDisabled?.(t)
    );
  });

  constructor() {
    super();
    // Brings the active month into view at first, when the window moved and for values written from outside.
    effect(() => {
      const origin = this.origin();
      const value = this.value();
      const moved = origin !== this.shownOrigin;
      const written = value !== null && !(this.picked && this.adapter.isSameDay(value, this.picked));
      this.shownOrigin = origin;
      if (moved || written) {
        this.picked = null;
        const index = untracked(() => this.monthsBetween(origin, this.focusDate()));
        afterNextRender(() => this.scrollToMonth(index, false), { injector: this.injector });
      }
    });
  }

  protected override applyExternalValue(value: unknown): void {
    this.value.set(this.adapter.deserialize(value));
  }
  protected override validationDependencies(): unknown {
    return [this.min(), this.max(), this.disabledDates()];
  }
  protected override computeErrors(): ValidationErrors | null {
    return validateDate(this.adapter, this.value(), { ...this.rules(), required: this.required() });
  }
  protected override formatForMessage(value: unknown): string {
    return this.adapter.isValid(value as TDate)
      ? this.adapter.formatDate(value as TDate, this.effectiveLocale())
      : String(value);
  }

  /** Scrolls to the active day and moves keyboard focus to it (used by popups when they open). */
  focusActiveCell(): void {
    this.scrollToMonth(this.monthsBetween(this.origin(), this.focusDate()), false);
    this.focusCell();
  }

  // ------------------------------------------------------------------ interaction

  protected pick(cell: CalendarCell<TDate>): void {
    if (cell.disabled || !this.isInteractive()) {
      return;
    }
    this.select(cell.date);
  }

  protected goToday(): void {
    if (this.todayDisabled() || !this.isInteractive()) {
      return;
    }
    const today = this.adapter.today();
    this.reveal(today);
    this.select(today);
  }

  private select(date: TDate): void {
    this.picked = date;
    this.value.set(date);
    this.notifyChange(date);
    this.markTouched();
    this.dateSelect.emit(date);
  }

  protected onScroll(): void {
    const el = this.scroller().nativeElement;
    let top = this.topMonth();
    for (const s of Array.from(el.querySelectorAll<HTMLElement>('section[data-i]'))) {
      if (s.offsetTop + s.offsetHeight > el.scrollTop + 1) {
        top = Number(s.dataset['i']);
        break;
      }
    }
    this.topMonth.set(top);
    if (el.scrollTop < 120) {
      const fromBottom = el.scrollHeight - el.scrollTop;
      this.before.update((n) => n + CHUNK);
      // Prepending pushes content down; restore the visual position.
      afterNextRender(() => (el.scrollTop = el.scrollHeight - fromBottom), { injector: this.injector });
    } else if (el.scrollHeight - el.scrollTop - el.clientHeight < 120) {
      this.after.update((n) => n + CHUNK);
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (!NAVIGATION_KEYS.has(event.key) || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    event.preventDefault();
    const next = moveFocus(this.adapter, 'day', this.focusDate(), logicalArrowKey(event.key, isRtl(event.target as Element)) as NavigationKey, {
      firstDayOfWeek: this.effectiveLocale().firstDayOfWeek,
      shift: event.shiftKey,
    });
    this.reveal(clampToRules(this.adapter, next, this.rules()));
  }

  protected goToMonth(index: number): void {
    this.before.update((n) => Math.max(n, -index + 1));
    this.after.update((n) => Math.max(n, index + 2));
    afterNextRender(() => this.scrollToMonth(index, true), { injector: this.injector });
  }

  /** Makes `date` the active day: renders its month, scrolls it into view and focuses its cell. */
  private reveal(date: TDate): void {
    const index = this.monthsBetween(this.origin(), date);
    // Grow the window before activating the date, or it would be re-anchored instead.
    this.before.update((n) => Math.max(n, -index + 1));
    this.after.update((n) => Math.max(n, index + 2));
    this.activeDate.set(date);
    afterNextRender(
      () => {
        this.scrollToMonth(index, true);
        this.focusCell();
      },
      { injector: this.injector },
    );
  }

  private focusCell(): void {
    this.scroller().nativeElement.querySelector<HTMLElement>('button.mtr-cell[tabindex="0"]')?.focus({ preventScroll: true });
  }

  private monthsBetween(from: TDate, to: TDate): number {
    const a = this.adapter;
    return (a.getYear(to) - a.getYear(from)) * 12 + a.getMonth(to) - a.getMonth(from);
  }

  /** Scrolls to a month. `smooth` glides there, unless the user asked their system for less motion. */
  private scrollToMonth(index: number, smooth: boolean): void {
    const el = this.scroller().nativeElement;
    const section = el.querySelector<HTMLElement>(`section[data-i="${index}"]`);
    if (section) {
      this.topMonth.set(index);
      if (smooth && typeof el.scrollTo === 'function' && !this.prefersReducedMotion()) {
        el.scrollTo({ top: section.offsetTop, behavior: 'smooth' });
      } else {
        el.scrollTop = section.offsetTop; // also works in jsdom, which has no `scrollTo` on elements
      }
    }
  }

  private prefersReducedMotion(): boolean {
    const view = this.scroller().nativeElement.ownerDocument.defaultView;
    return typeof view?.matchMedia === 'function' && view.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  protected cellContext(cell: CalendarCell<TDate>): MtrCellContext<TDate> {
    return { $implicit: cell, view: 'day' };
  }
}
