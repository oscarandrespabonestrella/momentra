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
  inject,
  input,
  linkedSignal,
  model,
  numberAttribute,
  output,
  signal,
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
import { firstDisabledAfter, validateDate, type DateRules } from '../../core/validators/validation';
import { isRtl, logicalArrowKey } from '../../core/utils/direction';
import { MtrThemeDirective } from '../../theming/theme.directive';
import type { MtrCellContext } from '../calendar/calendar.component';

export type MtrMultiviewMode = 'single' | 'multiple' | 'range';

/**
 * Several consecutive months side by side under one header.
 *
 * The value is always an array: `[date]` in `single` mode, any number of dates in `multiple` mode and
 * `[start, end]` (end optional while picking) in `range` mode.
 * Styling: `--mtr-multiview-gap` is the space between months; all `--mtr-*` tokens apply.
 *
 * @example
 * ```html
 * <mtr-multiview-calendar [views]="2" mode="range" [(value)]="range" />
 * ```
 */
@Component({
  selector: 'mtr-multiview-calendar',
  templateUrl: './multiview-calendar.component.html',
  styleUrl: './multiview-calendar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, MtrCalendarCell, MtrGridcell],
  hostDirectives: [{ directive: MtrThemeDirective, inputs: ['theme'] }],
  providers: [provideMomentraControl(() => MultiviewCalendarComponent)],
  host: { class: 'mtr-multiview-calendar', '[class.mtr-disabled]': 'isDisabled()' },
})
export class MultiviewCalendarComponent<TDate = Date> extends MomentraFormControl<TDate, TDate[]> {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  readonly value = model<TDate[]>([]);
  /** Number of months shown. */
  readonly views = input(2, { transform: (v: unknown) => Math.max(1, numberAttribute(v, 2)) });
  readonly mode = input<MtrMultiviewMode>('single');
  readonly min = input<TDate | null | undefined>(null);
  readonly max = input<TDate | null | undefined>(null);
  protected readonly minMaxCheck = this.warnIfMinAfterMax(this.min, this.max);
  readonly disabledDates = input<DisabledDates<TDate> | null | undefined>(null);
  /**
   * In `range` mode: whether disabled days may lie inside the range (default `true`). With `false`, after a
   * start is picked the days past the next disabled one are disabled, and a written range that crosses
   * one reports `mtrRangeIncludesDisabled`.
   */
  readonly allowDisabledInRange = input(true, { transform: booleanAttribute });
  readonly cellTemplate = input<TemplateRef<MtrCellContext<TDate>> | null | undefined>(null);
  /** First month shown when nothing is selected. Defaults to today. */
  readonly initialDate = input<TDate | null | undefined>(null);

  /** Emits the date that was just clicked. */
  readonly dateSelect = output<TDate>();

  /**
   * The day that owns keyboard focus; always in a visible month. A value written from outside moves it
   * to its first date, unless it is already on one of them.
   */
  protected readonly activeDate = linkedSignal<{ value: readonly TDate[]; initial: TDate | null }, TDate>({
    source: () => ({ value: this.value(), initial: this.initialDate() ?? null }),
    computation: ({ value, initial }, previous) => {
      const a = this.adapter;
      if (value.length) {
        return previous && value.some((d) => a.isSameDay(d, previous.value)) ? previous.value : value[0];
      }
      return previous && a.isSameDay(previous.source.initial, initial) ? previous.value : (initial ?? a.today());
    },
  });
  /** The first month shown. It moves only when the active day would not be visible. */
  private readonly first = linkedSignal<TDate, TDate>({
    source: this.activeDate,
    computation: (date, previous) => {
      const views = this.views(); // read first: fewer months may hide the active day
      const panel = previous ? this.panelOf(date, previous.value) : -1;
      return previous && panel >= 0 && panel < views ? previous.value : this.adapter.startOfMonth(date);
    },
  });
  private readonly hovered = signal<TDate | null>(null);

  private readonly rules = computed<DateRules<TDate>>(() => ({
    min: this.min(),
    max: this.max(),
    isDisabled: createDisabledPredicate(this.adapter, this.disabledDates()),
  }));
  /** The active day kept within `min`/`max`, unless the months shown lie entirely outside them. */
  private readonly focusDate = computed(() => {
    const clamped = clampToRules(this.adapter, this.activeDate(), this.rules());
    return this.isVisible(clamped, this.first()) ? clamped : this.activeDate();
  });

  /**
   * While the end of a range is being picked with `allowDisabledInRange = false`: the first disabled
   * day after the start. Days after it cannot end the range.
   */
  private readonly endBlockedAfter = computed<TDate | null>(() => {
    const isDisabled = this.rules().isDisabled;
    const [start, end] = this.value();
    if (this.mode() !== 'range' || this.allowDisabledInRange() || !isDisabled || !start || end) {
      return null;
    }
    const a = this.adapter;
    const max = this.max();
    return firstDisabledAfter(a, start, isDisabled, { until: max && a.isValid(max) ? a.addDays(max, 1) : null });
  });

  /** The rules the grid shows: the regular ones, plus the end-of-range block while picking. */
  private readonly pickingRules = computed<DateRules<TDate>>(() => {
    const rules = this.rules();
    const blocked = this.endBlockedAfter();
    if (!blocked) {
      return rules;
    }
    const a = this.adapter;
    return {
      ...rules,
      isDisabled: (date: TDate) => !!rules.isDisabled?.(date) || a.compare(a.startOfDay(date), blocked) > 0,
    };
  });

  protected readonly panels = computed(() => {
    const a = this.adapter;
    const mode = this.mode();
    const value = this.value();
    const [start, end] = value;
    const ctx: CalendarContext<TDate> = {
      adapter: a,
      locale: this.effectiveLocale(),
      firstDayOfWeek: this.effectiveLocale().firstDayOfWeek,
      rules: this.pickingRules(),
      selected: null,
      active: this.focusDate(),
      range: mode === 'range' && start ? { start, end: end ?? this.hovered() } : null,
    };
    const committed = mode === 'range' ? this.committedRange() : null;
    const labels = this.labels();
    return Array.from({ length: this.views() }, (_, i) => {
      const vm = buildDayView(ctx, a.addMonths(this.first(), i));
      const rows = vm.rows.map((row) =>
        row.map((cell) => {
          const picked = value.some((d) => a.isSameDay(d, cell.date));
          if (!committed) {
            // `selected` drives the solid selection style; `announced` is what assistive technology hears.
            return { ...cell, selected: picked, announced: picked };
          }
          const isStart = a.isSameDay(cell.date, committed.start);
          const isEnd = !!committed.end && a.isSameDay(cell.date, committed.end);
          const announced = committed.end ? a.isBetween(cell.date, committed.start, committed.end) : isStart;
          const names = [cell.ariaLabel, ...(isStart ? [labels.startDate] : []), ...(isEnd ? [labels.endDate] : [])];
          return { ...cell, selected: false, announced, ariaLabel: names.join(', ') };
        }),
      );
      return { title: vm.title, weekdays: vm.weekdays, rows, key: i };
    });
  });

  /**
   * The range the user has actually picked (start-of-day, ordered), ignoring the hover preview, so
   * only committed days are reported as selected. `end` is `null` while the end is being chosen.
   */
  private readonly committedRange = computed<{ start: TDate; end: TDate | null } | null>(() => {
    const a = this.adapter;
    const [first, second] = this.value();
    if (!first || !a.isValid(first)) {
      return null;
    }
    const start = a.startOfDay(first);
    const end = second && a.isValid(second) ? a.startOfDay(second) : null;
    return end && a.compare(end, start) < 0 ? { start: end, end: start } : { start, end };
  });

  protected readonly headerTitle = computed(() => {
    const a = this.adapter;
    const l = this.effectiveLocale();
    const from = a.formatMonthYear(this.first(), l);
    return this.views() === 1 ? from : `${from} – ${a.formatMonthYear(a.addMonths(this.first(), this.views() - 1), l)}`;
  });

  protected override applyExternalValue(value: unknown): void {
    const list = Array.isArray(value) ? value : value == null ? [] : [value];
    this.value.set(list.map((v) => this.adapter.deserialize(v)).filter((d): d is TDate => d != null));
  }
  protected override validationDependencies(): unknown {
    return [this.min(), this.max(), this.disabledDates(), this.mode(), this.allowDisabledInRange()];
  }
  protected override computeErrors(): ValidationErrors | null {
    const value = this.value();
    if (value.length === 0) {
      return validateDate(this.adapter, null, { ...this.rules(), required: this.required() });
    }
    for (const d of value) {
      const errors = validateDate(this.adapter, d, this.rules());
      if (errors) {
        return errors;
      }
    }
    const isDisabled = this.rules().isDisabled;
    const [start, end] = value;
    if (this.mode() === 'range' && !this.allowDisabledInRange() && isDisabled && start && end) {
      const date = firstDisabledAfter(this.adapter, start, isDisabled, { until: end, maxDays: Infinity });
      if (date) {
        return { mtrRangeIncludesDisabled: { start, end, date } };
      }
    }
    return null;
  }
  protected override formatForMessage(value: unknown): string {
    return String(value);
  }

  // ------------------------------------------------------------------ interaction

  /** Offset of the month of `date` from the first month shown. */
  private panelOf(date: TDate, first: TDate): number {
    const a = this.adapter;
    return (a.getYear(date) - a.getYear(first)) * 12 + a.getMonth(date) - a.getMonth(first);
  }

  private isVisible(date: TDate, first: TDate): boolean {
    const panel = this.panelOf(date, first);
    return panel >= 0 && panel < this.views();
  }

  /** Shows `first` as the first month, with `active` (which must be in view) as the focusable day. */
  private show(first: TDate, active: TDate): void {
    this.activeDate.set(active);
    this.first.set(first); // after `activeDate`, which would otherwise re-anchor it
  }

  protected shift(direction: 1 | -1): void {
    const a = this.adapter;
    const first = a.addMonths(this.first(), direction);
    const active = this.focusDate();
    this.show(first, this.isVisible(active, first) ? active : a.addMonths(active, direction));
  }

  protected goToday(): void {
    const today = this.adapter.today();
    this.show(this.adapter.startOfMonth(today), today);
  }

  protected pick(cell: CalendarCell<TDate>): void {
    if (cell.disabled || !this.isInteractive()) {
      return;
    }
    const a = this.adapter;
    const date = cell.date;
    const current = this.value();
    let next: TDate[];
    switch (this.mode()) {
      case 'single':
        next = [date];
        break;
      case 'multiple':
        next = current.some((d) => a.isSameDay(d, date)) ? current.filter((d) => !a.isSameDay(d, date)) : [...current, date];
        break;
      case 'range':
        next =
          current.length === 1
            ? a.isBefore(date, current[0])
              ? [date, current[0]]
              : [current[0], date]
            : [date];
        break;
    }
    this.value.set(next);
    this.activeDate.set(date); // after `value`, which would otherwise move it to the first date
    this.notifyChange(next);
    this.markTouched();
    this.dateSelect.emit(date);
  }

  protected onHover(cell: CalendarCell<TDate> | null): void {
    this.hovered.set(cell && !cell.disabled ? cell.date : null);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (!NAVIGATION_KEYS.has(event.key) || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    event.preventDefault();
    const a = this.adapter;
    const next = clampToRules(
      a,
      moveFocus(a, 'day', this.focusDate(), logicalArrowKey(event.key, isRtl(event.target as Element)) as NavigationKey, {
        firstDayOfWeek: this.effectiveLocale().firstDayOfWeek,
        shift: event.shiftKey,
      }),
      this.rules(),
    );
    // Arrow keys cross from one grid into the next; page the months when focus leaves the shown ones.
    const first = this.first();
    const panel = this.panelOf(next, first);
    const month = a.startOfMonth(next);
    this.show(panel < 0 ? month : panel >= this.views() ? a.addMonths(month, 1 - this.views()) : first, next);
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLElement>('button.mtr-cell[tabindex="0"]')?.focus(),
      { injector: this.injector },
    );
  }

  protected cellContext(cell: CalendarCell<TDate>): MtrCellContext<TDate> {
    return { $implicit: cell, view: 'day' };
  }
}
