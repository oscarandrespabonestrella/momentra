import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkConnectedOverlay } from '@angular/cdk/overlay';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  TemplateRef,
  afterNextRender,
  afterRenderEffect,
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
  viewChildren,
} from '@angular/core';
import {
  ControlContainer,
  NgControl,
  type AbstractControl,
  type ValidationErrors,
} from '@angular/forms';
import type { Subscription } from 'rxjs';
import { CalendarComponent, type MtrCellContext } from '../../calendar/calendar/calendar.component';
import { MomentraFormControl, provideMomentraControl } from '../../core/forms/momentra-form-control';
import type { LocaleOverrides } from '../../core/services/momentra-settings';
import { emptyRange, type DateRange, type DateRangePreset } from '../../core/models/date-range';
import { createDisabledPredicate, type DisabledDates } from '../../core/utils/disabled-dates';
import { isSameRange, pickRangeDate, resolvePreset } from '../../core/utils/range-utils';
import { readDateValue, writeDateValue, type DateValueFormat } from '../../core/forms/date-value';
import { firstDisabledAfter, validateDate, validateRange } from '../../core/validators/validation';
import { MtrFieldShell } from '../../inputs/shared/field-shell.component';
import { dateFieldOf, segmentAtCaret, stepDateField, textSegments } from '../../inputs/shared/text-segments';
import { canTypeMoreDigits, parseWithFallbacks } from '../../core/utils/parse-text';
import { PopupController, type MtrPopupOpenOn, type MtrTouchUi } from '../../inputs/shared/popup-controller';
import { MtrThemeDirective } from '../../theming/theme.directive';

type Edge = 'start' | 'end';

/**
 * Selects a start and an end date. Click (or press Enter on) a first day, then a second day; the
 * days in between are highlighted, previewing the range while the pointer or keyboard focus moves.
 *
 * The value is a {@link DateRange}. It can be **incomplete** (only `start`) while the user is still
 * choosing; an incomplete range is reported as a `mtrRangeIncomplete` validation error. Both ends are
 * local start-of-day dates.
 *
 * Bind it to one control holding the range (`formControl`, `formControlName`, `ngModel`), or to a
 * `FormGroup` with `start` and `end` controls (`[formGroup]` / `formGroupName` on the element), so
 * each end has its own control, value and validators. The picker's own errors (`mtrRangeOrder`, …)
 * are then set on the group.
 *
 * @example
 * ```html
 * <mtr-date-range-picker formControlName="stay" [minRangeLength]="2" [maxRangeLength]="14" [presets]="presets" />
 * <mtr-date-range-picker [formGroup]="stay" />  <!-- stay = new FormGroup({ start, end }) -->
 * ```
 */
@Component({
  selector: 'mtr-date-range-picker',
  templateUrl: './date-range-picker.component.html',
  styleUrl: './date-range-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MtrFieldShell, CalendarComponent, CdkConnectedOverlay, CdkTrapFocus],
  hostDirectives: [{ directive: MtrThemeDirective, inputs: ['theme'] }],
  providers: [provideMomentraControl(() => DateRangePickerComponent)],
  host: { class: 'mtr-date-range-picker', '[class.mtr-invalid]': 'invalid()', '[class.mtr-open]': 'open()' },
})
export class DateRangePickerComponent<TDate = Date> extends MomentraFormControl<TDate, DateRange<TDate> | null> {
  private readonly injector = inject(Injector);

  /** The range (two-way bindable: `[(value)]`). Either end may be `null`. */
  readonly value = model<DateRange<TDate>>(emptyRange());
  /**
   * Whether the popup is open (two-way bindable: `[(open)]`). Writing it goes through the same
   * checks as the toggle button: it will not open a disabled or read-only field (the binding is set
   * back to `false`), and `opened` / `closed` are emitted.
   */
  readonly open = model(false);

  readonly min = input<TDate | null | undefined>(null);
  readonly max = input<TDate | null | undefined>(null);
  protected readonly minMaxCheck = this.warnIfMinAfterMax(this.min, this.max);
  /** Minimum number of days a range must span (inclusive: one day counts as 1). */
  /**
   * How the value is exchanged with Angular Forms: `'date'` (default: an adapter date at local
   * midnight), `'iso'` (a `yyyy-MM-dd` string) or `'utc-date'` (a `Date` at UTC midnight of the
   * day, for back ends that store dates that way). Defaults to the global `valueFormat`.
   * Applies to both ends; `[(value)]` always holds adapter dates.
   */
  readonly valueFormat = input<DateValueFormat | null | undefined>(undefined);
  readonly minRangeLength = input<number | null | undefined>(null);
  /** Maximum number of days a range may span (inclusive). */
  readonly maxRangeLength = input<number | null | undefined>(null);
  /**
   * Whether disabled days may lie inside the range (default `true`: only the start and end must be
   * available). With `false` the range cannot cross a disabled day, e.g. an already booked night:
   * the calendar stops at the next disabled day after the start, and typed ranges that cross one
   * report `mtrRangeIncludesDisabled`.
   */
  readonly allowDisabledInRange = input(true, { transform: booleanAttribute });
  /** Dates that cannot be part of a range: a predicate or a list of days. */
  readonly disabledDates = input<DisabledDates<TDate> | null | undefined>(null);
  /** Shortcut ranges shown next to the calendar. */
  readonly presets = input<readonly DateRangePreset<TDate>[] | null | undefined>(null);
  /** Date pattern for both inputs. Defaults to the locale's date format. */
  readonly format = input<string | null | undefined>(undefined);
  /** Placeholder for both inputs. Defaults to the pattern. */
  readonly placeholder = input<string | null | undefined>(undefined);
  /**
   * Extra patterns accepted when parsing typed or pasted text in both inputs, tried after `format`.
   * Defaults to the global `parseFormats`. ISO input and the global `dateSeparators` are always accepted.
   */
  readonly parseFormats = input<readonly string[] | null | undefined>(undefined);
  /** Custom content for day cells. */
  readonly cellTemplate = input<TemplateRef<MtrCellContext<TDate>> | null | undefined>(null);
  readonly showToday = input<boolean | null | undefined, unknown>(undefined, {
    transform: (v) => (v == null ? undefined : booleanAttribute(v)),
  });
  /** Shows previous/next year buttons in the calendar header. Defaults to the global setting. */
  readonly showYearNavigation = input<boolean | null | undefined, unknown>(undefined, {
    transform: (v) => (v == null ? undefined : booleanAttribute(v)),
  });
  readonly showClear = input<boolean | null | undefined, unknown>(undefined, {
    transform: (v) => (v == null ? undefined : booleanAttribute(v)),
  });
  /** Closes the popup once a complete range was picked. Defaults to the global setting. */
  readonly closeOnSelect = input<boolean | null | undefined, unknown>(undefined, {
    transform: (v) => (v == null ? undefined : booleanAttribute(v)),
  });
  /**
   * What opens the popup besides the toggle button and `Alt+ArrowDown`: `'toggle'` (nothing else),
   * `'click'` (clicking either input) or `'focus'` (focusing or clicking one). A popup opened from an
   * input keeps focus in it. Defaults to the global `openOn`, else `'toggle'`.
   */
  readonly openOn = input<MtrPopupOpenOn | null | undefined>(undefined);
  /**
   * Shows the popup as a bottom sheet over a backdrop, with larger touch targets: `true`, `false` or
   * `'auto'` (small touch screens, checked when the popup opens). Defaults to the global `touchUi`, else `false`.
   */
  readonly touchUi = input<MtrTouchUi | null | undefined, unknown>(undefined, {
    transform: (v) => (v == null ? undefined : v === 'auto' ? 'auto' : booleanAttribute(v)),
  });
  private readonly effectiveTouchUi = computed<MtrTouchUi>(() => this.touchUi() ?? this.settings.config.touchUi ?? false);
  private readonly effectiveOpenOn = computed<MtrPopupOpenOn>(() => this.openOn() ?? this.settings.config.openOn ?? 'toggle');
  /** Month to show when the popup opens with no value. Defaults to today. */
  readonly initialDate = input<TDate | null | undefined>(null);

  /** Emits when the popup opens. */
  readonly opened = output<void>();
  /** Emits when the popup closes. */
  readonly closed = output<void>();

  protected readonly shell = viewChild.required(MtrFieldShell);
  private readonly overlay = viewChild(CdkConnectedOverlay);
  private readonly calendar = viewChild(CalendarComponent);
  private readonly calendars = viewChildren(CalendarComponent);
  private readonly calendarElements = viewChildren(CalendarComponent, { read: ElementRef });

  protected readonly popupId = `${this.uid}-popup`;

  protected readonly popup = new PopupController({
    open: this.open,
    opened: this.opened,
    closed: this.closed,
    interactive: this.isInteractive,
    openOn: this.effectiveOpenOn,
    touchUi: this.effectiveTouchUi,
    popupId: this.popupId,
    anchor: () => this.shell().element,
    beforeOpen: () => {
      this.commitText();
      const { start, end } = this.value();
      this.popupAnchor.set(start ?? end ?? this.initialDate() ?? null);
      this.rightAnchor.set(null);
    },
    afterClose: () => {
      this.hoverDate.set(null);
      this.commitText();
      this.markTouched();
    },
    restoreFocus: () => (this.activeEdge === 'end' ? this.focusEnd() : this.focusStart()),
    focusPopup: () => this.calendar()?.focusActiveCell(),
    reposition: () => this.overlay()?.overlayRef?.updatePosition(),
  });
  /** The popup's actual state. */
  protected readonly isOpen = this.popup.isOpen;
  /** A range is chosen in the open popup: its errors (an incomplete range above all) wait until it closes. */
  protected override readonly errorsOnHold = this.popup.isOpen;
  protected readonly popupDir = this.popup.dir;
  protected readonly positions = this.popup.positions;
  /** Whether the open popup is a bottom sheet. */
  protected readonly popupTouch = this.popup.touch;
  protected readonly startId = computed(() => this.inputId() ?? `${this.uid}-start`);
  protected readonly endId = `${this.uid}-end`;
  protected readonly startLabelId = `${this.uid}-start-label`;
  protected readonly endLabelId = `${this.uid}-end-label`;

  private readonly startInput = viewChild<ElementRef<HTMLInputElement>>('startField');
  /** Ids of the `<label for>` elements that point at the start input (read from the DOM after render). */
  private readonly forLabelIds = signal<readonly string[]>([]);

  /**
   * The author's label: `ariaLabelledby`, else any `<label for="inputId">`. It is prefixed to each
   * input's own edge name ("Start date" / "End date") so a visible label is never overridden.
   */
  private readonly authorLabelIds = computed(() => {
    const ids = this.ariaLabelledby()?.split(/\s+/).filter(Boolean);
    return ids?.length ? ids : this.forLabelIds();
  });
  protected readonly startLabelledby = computed(() => [...this.authorLabelIds(), this.startLabelId].join(' '));
  protected readonly endLabelledby = computed(() => [...this.authorLabelIds(), this.endLabelId].join(' '));
  protected readonly errorsId = `${this.uid}-errors`;

  protected override readonly localeOverrides = computed<LocaleOverrides>(() => ({ dateFormat: this.format() }));
  protected readonly pattern = computed(() => this.effectiveLocale().dateFormat);
  protected readonly placeholderText = computed(
    () => this.placeholder() ?? this.settings.config.placeholder ?? this.pattern().toLowerCase(),
  );

  protected readonly startText = signal('');
  protected readonly endText = signal('');
  protected readonly startFailed = signal(false);
  protected readonly endFailed = signal(false);
  private typingEdge: Edge | null = null;
  /** The edge whose text is being typed and not yet committed (also sets {@link editing}). */
  private get typing(): Edge | null {
    return this.typingEdge;
  }
  private set typing(edge: Edge | null) {
    this.typingEdge = edge;
    this.editing.set(edge !== null);
  }
  /** Typed text that parses but could still change with another digit; committed by {@link commitText}. */
  private pending: { edge: Edge; text: string } | null = null;
  /** The input the user was last in; focus returns to it when the popup closes. */
  private activeEdge: Edge = 'start';

  /** The day under the pointer / focus while the end of the range is being chosen. */
  protected readonly hoverDate = signal<TDate | null>(null);

  protected readonly selectingEnd = computed(() => {
    const { start, end } = this.value();
    return start !== null && end === null;
  });

  protected readonly clearVisible = computed(
    () =>
      (this.showClear() ?? this.settings.config.showClearButton) &&
      this.isInteractive() &&
      (this.startText() !== '' || this.endText() !== ''),
  );

  /** The range the calendar highlights: the value, or a live preview while choosing the end. */
  protected readonly highlight = computed<DateRange<TDate>>(() => {
    const { start, end } = this.value();
    const hover = this.hoverDate();
    if (start && !end && hover && this.adapter.compare(this.adapter.startOfDay(hover), this.adapter.startOfDay(start)) >= 0) {
      return { start, end: hover };
    }
    return { start, end };
  });

  /** Disabled dates, plus — while choosing the end — days that would break the length limits. */
  protected readonly calendarDisabled = computed<((date: TDate) => boolean) | null>(() => {
    const base = createDisabledPredicate(this.adapter, this.disabledDates());
    const { start, end } = this.value();
    const minLen = this.minRangeLength();
    const maxLen = this.maxRangeLength();
    const a = this.adapter;
    // With allowDisabledInRange = false, the range cannot reach past the next disabled day after the start.
    const max = this.max();
    const blocked =
      start && !end && base && !this.allowDisabledInRange()
        ? firstDisabledAfter(a, start, base, { until: max && a.isValid(max) ? a.addDays(max, 1) : null })
        : null;
    if (!start || end || (minLen == null && maxLen == null && !blocked)) {
      return base;
    }
    return (date: TDate) => {
      if (base?.(date)) {
        return true;
      }
      const offset = a.differenceInDays(date, start);
      if (offset < 0) {
        return false; // an earlier day restarts the range
      }
      if (blocked && a.compare(a.startOfDay(date), blocked) > 0) {
        return true;
      }
      const length = offset + 1;
      return (minLen != null && length < minLen) || (maxLen != null && length > maxLen);
    };
  });

  /** The month the left calendar shows; set when the popup opens, so picking an end date never jumps the view. */
  protected readonly popupAnchor = signal<TDate | null>(null);
  /** The date the right calendar shows, when it was moved on its own; otherwise the month after the left one. */
  private readonly rightAnchor = signal<TDate | null>(null);
  protected readonly leftMonth = computed(() => this.popupAnchor() ?? this.adapter.today());
  protected readonly rightMonth = computed(
    () => this.rightAnchor() ?? this.adapter.addMonths(this.adapter.startOfMonth(this.leftMonth()), 1),
  );

  /** "Nov 18 – Dec 3, 2026 · 16 days" once both ends are picked. */
  protected readonly summary = computed(() => {
    const { start, end } = this.value();
    if (!start || !end) {
      return '';
    }
    const a = this.adapter;
    const l = this.effectiveLocale();
    const days = a.differenceInDays(end, start) + 1;
    return `${a.formatDate(start, l)} – ${a.formatDate(end, l)} · ${this.labels().rangeDays.replace('{n}', String(days))}`;
  });

  protected readonly presetList = computed(() =>
    (this.presets() ?? []).map((preset) => {
      const range = resolvePreset(preset);
      return {
        preset,
        label: preset.label,
        active: isSameRange(this.adapter, range, this.value()),
        disabled: validateRange(this.adapter, range, this.rangeRules()) !== null,
      };
    }),
  );

  protected readonly effectiveValueFormat = computed<DateValueFormat>(
    () => this.valueFormat() ?? this.settings.config.valueFormat ?? 'date',
  );

  protected readonly hint = computed(() => (this.selectingEnd() ? this.labels().selectingEnd : ''));

  private readonly rangeRules = computed(() => ({
    min: this.min(),
    max: this.max(),
    isDisabled: createDisabledPredicate(this.adapter, this.disabledDates()),
    minLength: this.minRangeLength(),
    maxLength: this.maxRangeLength(),
    allowDisabledInRange: this.allowDisabledInRange(),
  }));

  /** Which ends are `aria-invalid`: the wrong one, or both when the error is about the range. Frozen while typing, like the errors. */
  protected readonly invalidEdges = linkedSignal<{ edges: Record<Edge, boolean>; editing: boolean }, Record<Edge, boolean>>({
    source: () => ({ edges: this.invalid() ? this.findInvalidEdges() : { start: false, end: false }, editing: this.editing() }),
    computation: ({ edges, editing }, previous) => (editing && previous ? previous.value : edges),
  });

  private findInvalidEdges(): Record<Edge, boolean> {
    const edges = { start: false, end: false };
    const mark = (start: boolean, end: boolean) => {
      const both = !start && !end;
      edges.start ||= start || both;
      edges.end ||= end || both;
    };
    const own = this.currentErrors();
    const { start, end } = this.value();
    if (this.startFailed() || this.endFailed()) {
      mark(this.startFailed(), this.endFailed());
    } else if (own && 'mtrRangeIncomplete' in own) {
      mark(start === null, end === null);
    } else if (own) {
      const rules = this.rangeRules();
      mark(validateDate(this.adapter, start, rules) !== null, validateDate(this.adapter, end, rules) !== null);
    }
    // Errors of other validators: on the end's own control (`[formGroup]`), else on the whole range.
    for (const key of Object.keys(this.displayErrors() ?? {})) {
      if (!own || !(key in own)) {
        mark(!!this.group?.get('start')?.hasError(key), !!this.group?.get('end')?.hasError(key));
      }
    }
    return edges;
  }

  constructor() {
    super();
    inject(DestroyRef).onDestroy(() => this.unbindGroup());
    effect(() => {
      const { start, end } = this.value();
      this.pattern();
      this.effectiveLocale();
      untracked(() => {
        this.dropFailedText('start', start);
        this.dropFailedText('end', end);
        this.syncText();
      });
    });
    // Find `<label for>` elements of the start input; give them ids so `aria-labelledby` can reference them.
    afterRenderEffect(() => {
      this.startId();
      const labels = this.startInput()?.nativeElement.labels;
      const ids = Array.from(labels ?? [], (label, i) => {
        label.id ||= `${this.uid}-label-${i}`;
        return label.id;
      });
      const current = untracked(this.forLabelIds);
      if (ids.length !== current.length || ids.some((id, i) => id !== current[i])) {
        this.forLabelIds.set(ids);
      }
    });
  }

  // ----------------------------------------------------------------- forms plumbing

  /** The `{ start, end }` group bound with `[formGroup]` / `formGroupName`, when there is no single control. */
  private group: AbstractControl | null = null;
  private groupEvents: Subscription | null = null;
  /** The `start` / `end` values last read from or written to the group. */
  private groupValues: readonly [unknown, unknown] | null = null;

  /**
   * `[formGroup]` / `formGroupName` register this picker as a validator of the group. It runs before
   * the group's `valueChanges`, so a value set on `start` / `end` from outside is read first;
   * otherwise the errors would describe the previous range.
   */
  override validate(control?: AbstractControl): ValidationErrors | null {
    if (control && control === untracked(() => this.findGroup())) {
      this.readGroup(control);
    }
    return super.validate(control);
  }

  /** Takes the group's `{ start, end }` as the value when either control's value changed. */
  private readGroup(group: AbstractControl): void {
    const values = [group.get('start')?.value, group.get('end')?.value] as const;
    if (this.groupValues && values[0] === this.groupValues[0] && values[1] === this.groupValues[1]) {
      return;
    }
    this.groupValues = values;
    this.writeValue({ start: values[0], end: values[1] });
  }

  protected override findBoundControl(): AbstractControl | null {
    return super.findBoundControl() ?? this.findGroup();
  }

  private findGroup(): AbstractControl | null {
    if (this.injector.get(NgControl, null, { self: true, optional: true })) {
      return null;
    }
    const group = this.injector.get(ControlContainer, null, { self: true, optional: true })?.control ?? null;
    return group?.get('start') && group.get('end') ? group : null;
  }

  override ngDoCheck(): void {
    super.ngDoCheck();
    const group = this.findGroup();
    if (group !== this.group) {
      this.unbindGroup();
      if (group) {
        this.bindGroup(group);
      }
    }
  }

  /** Acts as the group's value accessor: each end is read from and written to its own control. */
  private bindGroup(group: AbstractControl): void {
    this.group = group;
    this.groupValues = null;
    const start = group.get('start')!;
    const end = group.get('end')!;
    this.readGroup(group);
    this.setDisabledState(group.disabled);
    this.registerOnChange((value) => {
      const next = value as { start: unknown; end: unknown };
      this.groupValues = [next.start, next.end];
      const format = this.effectiveValueFormat();
      const day = (v: unknown) => readDateValue(this.adapter, v, format);
      for (const [control, v] of [[start, next.start], [end, next.end]] as const) {
        // Only the end that changed is written (and becomes dirty); the other keeps its own value.
        if (!this.adapter.isSameDay(day(control.value), day(v))) {
          control.setValue(v);
          control.markAsDirty();
        }
      }
    });
    this.registerOnTouched(() => group.markAllAsTouched());
    const values = group.valueChanges.subscribe(() => this.readGroup(group));
    values.add(group.statusChanges.subscribe(() => this.setDisabledState(group.disabled)));
    this.groupEvents = values;
  }

  private unbindGroup(): void {
    this.groupEvents?.unsubscribe();
    this.groupEvents = null;
    this.group = null;
  }

  protected override applyExternalValue(value: unknown): void {
    const raw = (value ?? {}) as { start?: unknown; end?: unknown };
    this.typing = null;
    this.pending = null;
    this.startFailed.set(false);
    this.endFailed.set(false);
    const format = this.effectiveValueFormat();
    this.value.set({ start: readDateValue(this.adapter, raw.start, format), end: readDateValue(this.adapter, raw.end, format) });
    this.syncText();
  }

  protected override validationDependencies(): unknown {
    return [
      this.min(),
      this.max(),
      this.minRangeLength(),
      this.maxRangeLength(),
      this.allowDisabledInRange(),
      this.disabledDates(),
      this.startFailed(),
      this.endFailed(),
    ];
  }

  protected override computeErrors(): ValidationErrors | null {
    if (this.startFailed() || this.endFailed()) {
      return { mtrInvalidDate: { value: this.startFailed() ? this.startText() : this.endText() } };
    }
    return validateRange(this.adapter, this.value(), { ...this.rangeRules(), required: this.required() });
  }

  protected override formatForMessage(value: unknown): string {
    return this.adapter.isValid(value as TDate) ? this.adapter.formatDate(value as TDate, this.effectiveLocale()) : String(value);
  }

  // ----------------------------------------------------------------- text <-> value

  private formatDay(date: TDate | null): string {
    return date !== null && this.adapter.isValid(date) ? this.adapter.format(date, this.pattern(), this.effectiveLocale()) : '';
  }

  /**
   * Unparsable text always leaves its end empty, so a date there was written from outside
   * (`[(value)]`): it replaces the text and its error, like a value written by the form.
   */
  private dropFailedText(edge: Edge, date: TDate | null): void {
    const failed = edge === 'start' ? this.startFailed : this.endFailed;
    if (date === null || !failed()) {
      return;
    }
    failed.set(false);
    if (this.typing === edge) {
      this.typing = null;
      this.pending = null;
    }
  }

  private syncText(): void {
    const { start, end } = this.value();
    // Unparsable text is the user's work in progress: keep it so they can correct it.
    if (this.typing !== 'start' && !this.startFailed()) {
      this.startText.set(this.formatDay(start));
    }
    if (this.typing !== 'end' && !this.endFailed()) {
      this.endText.set(this.formatDay(end));
    }
  }

  private commit(next: DateRange<TDate>): void {
    const current = this.value();
    if (!isSameRange(this.adapter, current, next)) {
      this.value.set(next);
      const format = this.effectiveValueFormat();
      this.notifyChange({
        start: writeDateValue(this.adapter, next.start, format),
        end: writeDateValue(this.adapter, next.end, format),
      });
    }
  }

  private parseText(text: string): TDate | null {
    return parseWithFallbacks(this.adapter, text, this.pattern(), this.effectiveLocale(), {
      formats: this.parseFormats() ?? this.settings.config.parseFormats,
      separators: this.settings.config.dateSeparators,
      twoDigitYearPivot: this.settings.config.twoDigitYearPivot,
    });
  }

  private commitEdge(edge: Edge, date: TDate | null): void {
    const current = this.value();
    this.commit(edge === 'start' ? { start: date, end: current.end } : { start: current.start, end: date });
  }

  /**
   * Handles text typed into one edge. `caret` is the caret position after the edit (default: the
   * end); a date that another digit there could still change is held back until {@link commitText}.
   */
  protected onTextInput(edge: Edge, text: string, caret?: number | null): void {
    this.typing = edge;
    this.pending = null;
    (edge === 'start' ? this.startText : this.endText).set(text);
    const failed = edge === 'start' ? this.startFailed : this.endFailed;
    if (text.trim() === '') {
      failed.set(false);
      this.commitEdge(edge, null);
      return;
    }
    const parsed = this.parseText(text);
    failed.set(parsed === null);
    if (parsed !== null && canTypeMoreDigits(text, caret, (candidate) => this.parseText(candidate) !== null)) {
      this.pending = { edge, text };
      return;
    }
    this.commitEdge(edge, parsed);
  }

  /** Commits a held-back edge and reformats the text. */
  protected commitText(): void {
    if (this.pending) {
      const { edge, text } = this.pending;
      this.pending = null;
      this.commitEdge(edge, this.parseText(text));
    }
    this.typing = null;
    this.syncText();
  }

  protected onInputBlur(): void {
    this.commitText();
    if (!this.isOpen()) {
      this.markTouched();
    }
  }

  protected onInputKeydown(event: KeyboardEvent, edge: Edge): void {
    if (this.popup.handleFieldKeydown(event)) {
      return;
    }
    if (event.key === 'Enter') {
      this.commitText();
    } else if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && !event.altKey && this.isInteractive()) {
      event.preventDefault();
      this.stepEdge(edge, event.key === 'ArrowUp' ? 1 : -1, event);
    }
  }

  /**
   * `ArrowUp` / `ArrowDown` in one input: steps the part of its date under the caret and keeps it selected,
   * as in `mtr-date-input` (`Shift`: month, `Ctrl`: year). An empty end starts from the other one.
   */
  private stepEdge(edge: Edge, direction: 1 | -1, event: KeyboardEvent): void {
    this.commitText(); // step from the date the user typed, not the previous value
    const a = this.adapter;
    const input = event.target as HTMLInputElement;
    const segments = () =>
      textSegments(a, this.value()[edge], this.pattern(), this.effectiveLocale(), (edge === 'start' ? this.startText : this.endText)());
    const segment = event.shiftKey || event.ctrlKey || event.metaKey ? null : segmentAtCaret(input, segments());
    const { start, end } = this.value();
    const base = (edge === 'start' ? (start ?? end) : (end ?? start)) ?? a.today();
    const stepped = stepDateField(a, base, segment?.kind ?? dateFieldOf(event), direction) ?? base;
    const [min, max] = [this.min(), this.max()];
    const date = a.startOfDay(a.clamp(stepped, min && a.isValid(min) ? min : null, max && a.isValid(max) ? max : null));
    (edge === 'start' ? this.startFailed : this.endFailed).set(false);
    this.commitEdge(edge, date);
    this.syncText();
    if (segment) {
      afterNextRender(
        () => {
          const next = segments()?.find((s) => s.index === segment.index);
          if (next) {
            input.setSelectionRange(next.start, next.end);
          }
        },
        { injector: this.injector },
      );
    }
  }

  protected clear(): void {
    if (!this.isInteractive()) {
      return;
    }
    this.typing = null;
    this.pending = null;
    this.startFailed.set(false);
    this.endFailed.set(false);
    this.commit(emptyRange());
    this.startText.set('');
    this.endText.set('');
    this.hoverDate.set(null);
    this.markTouched();
    this.closePopup();
    this.activeEdge = 'start'; // an empty range starts over from the start input
    this.popup.focusFieldQuietly();
  }

  // ----------------------------------------------------------------- popup

  protected onEdgeFocus(edge: Edge): void {
    this.activeEdge = edge;
    this.popup.onFieldFocus();
  }

  protected get shouldCloseOnSelect(): boolean {
    return this.closeOnSelect() ?? this.settings.config.closeOnSelect;
  }

  openPopup(): void {
    this.popup.open();
  }

  closePopup(restoreFocus = false): void {
    this.popup.close(restoreFocus);
  }

  /** Moves focus to the start input. */
  focusStart(options?: FocusOptions): void {
    this.inputs()[0]?.focus(options);
  }

  /** Moves focus to the start input (same as {@link focusStart}). */
  focus(options?: FocusOptions): void {
    this.focusStart(options);
  }

  /** Moves focus to the end input. */
  focusEnd(options?: FocusOptions): void {
    this.inputs()[1]?.focus(options);
  }

  /** Removes focus from whichever input has it. */
  blur(): void {
    const active = this.shell().element.ownerDocument.activeElement;
    this.inputs().find((input) => input === active)?.blur();
  }

  private inputs(): HTMLInputElement[] {
    return Array.from(this.shell().element.querySelectorAll<HTMLInputElement>('input.mtr-input'));
  }

  protected togglePopup(): void {
    this.popup.toggle();
  }

  protected onAttach(): void {
    if (!this.popup.focusOnAttach) {
      return; // opened from an input (`openOn`): focus stays there
    }
    afterNextRender(() => this.calendar()?.focusActiveCell(), { injector: this.injector });
  }

  protected onDetach(): void {
    this.popup.onDetach();
  }

  protected onOutsideClick(event: MouseEvent): void {
    this.popup.onOutsideClick(event);
  }

  protected onOverlayKeydown(event: KeyboardEvent): void {
    this.popup.onOverlayKeydown(event);
  }


  // ----------------------------------------------------------------- calendar

  protected onCalendarSelect(date: TDate): void {
    this.typing = null;
    this.pending = null;
    this.startFailed.set(false);
    this.endFailed.set(false);
    const next = pickRangeDate(this.adapter, this.value(), date);
    this.commit(next);
    this.syncText();
    if (next.end !== null) {
      this.hoverDate.set(null);
      this.markTouched();
      if (this.shouldCloseOnSelect) {
        this.closePopup(true);
      }
    }
  }

  /**
   * Keeps the two calendars consecutive: when either one pages, or keyboard focus leaves both visible months,
   * the other follows.
   */
  protected onMonthChange(date: TDate, panel: 0 | 1): void {
    // The calendar that moved keeps its exact date; the other one moves to the adjacent month only
    // when that month changes (month arithmetic on the date itself would clamp 31 Dec to 30 Dec).
    const a = this.adapter;
    if (panel === 0) {
      this.popupAnchor.set(date);
      const next = a.addMonths(a.startOfMonth(date), 1);
      if (!a.isSameMonth(next, this.rightMonth())) {
        this.rightAnchor.set(next);
      }
    } else {
      this.rightAnchor.set(date);
      const previous = a.addMonths(a.startOfMonth(date), -1);
      if (!a.isSameMonth(previous, this.leftMonth())) {
        this.popupAnchor.set(previous);
      }
    }
  }

  /** Keyboard focus leaving the left month for the right one (and back) moves to the other calendar. */
  protected readonly focusIntoRight = (date: TDate): boolean => this.handFocusTo(1, date);
  protected readonly focusIntoLeft = (date: TDate): boolean => this.handFocusTo(0, date);

  private handFocusTo(panel: 0 | 1, date: TDate): boolean {
    const month = panel === 1 ? this.rightMonth() : this.leftMonth();
    const calendar = this.calendars()[panel];
    const element = this.calendarElements()[panel]?.nativeElement as HTMLElement | undefined;
    // On narrow screens the second month is hidden; then the visible calendar pages as usual.
    const visible = !!element && element.ownerDocument.defaultView?.getComputedStyle(element).display !== 'none';
    if (!calendar || !visible || !this.adapter.isSameMonth(date, month)) {
      return false;
    }
    calendar.moveFocusTo(date);
    return true;
  }

  protected onHover(date: TDate | null): void {
    this.hoverDate.set(this.selectingEnd() ? date : null);
  }

  protected applyPreset(preset: DateRangePreset<TDate>): void {
    if (!this.isInteractive()) {
      return;
    }
    const range = resolvePreset(preset);
    this.typing = null;
    this.pending = null;
    this.startFailed.set(false);
    this.endFailed.set(false);
    this.commit({ start: this.adapter.startOfDay(range.start), end: this.adapter.startOfDay(range.end) });
    this.syncText();
    this.markTouched();
    if (this.shouldCloseOnSelect) {
      this.closePopup(true);
    }
  }
}
