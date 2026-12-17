import {
  Directive,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
  type Signal,
} from '@angular/core';
import type { ValidationErrors } from '@angular/forms';
import { MomentraFormControl } from '../../core/forms/momentra-form-control';
import { canTypeMoreDigits, parseWithFallbacks } from '../../core/utils/parse-text';
import { shiftTime } from '../../core/utils/shift-time';
import { tokenizePattern } from '../../formatting/format-pattern';

/** A field of the pattern (year, month, hour, ...) and where it sits in the displayed text. */
interface TextSegment {
  index: number;
  kind: string;
  start: number;
  end: number;
}

/**
 * Shared behaviour of the text-based controls (date input, date/time/time pickers): the text the
 * user types is parsed against a pattern, and the parsed date is the control's value.
 *
 * - While typing, a parsed value is emitted once it is complete: when no digit typed at the caret
 *   could still turn it into another date (`2026-11-2` waits, `2026-11-28` is emitted). An
 *   incomplete value is emitted on blur, `Enter` or when the popup opens. Unparsable text emits
 *   `null` at once and the control reports a `mtrInvalidDate` (or `mtrInvalidTime`) error.
 * - On blur / `Enter` the text is reformatted to the canonical pattern.
 * - `ArrowUp`/`ArrowDown` step the segment under the caret (day, month, year, hour, minute...).
 */
@Directive()
export abstract class MomentraTextControl<TDate> extends MomentraFormControl<TDate, TDate | null> {
  /** The value (two-way bindable: `[(value)]`). */
  readonly value = model<TDate | null>(null);
  readonly min = input<TDate | null | undefined>(null);
  readonly max = input<TDate | null | undefined>(null);
  protected readonly minMaxCheck = this.warnIfMinAfterMax(this.min, this.max);
  /** Placeholder text. Defaults to the global placeholder, then to the active pattern. */
  readonly placeholder = input<string | null | undefined>(undefined);
  /**
   * Extra patterns accepted when parsing typed or pasted text, tried after the display format.
   * Defaults to the global `parseFormats`. ISO input and the global `dateSeparators` are always accepted.
   */
  readonly parseFormats = input<readonly string[] | null | undefined>(undefined);
  /** Shows the clear button. Defaults to the global setting. */
  readonly showClear = input<boolean | null | undefined, unknown>(undefined, {
    transform: (v) => (v == null ? undefined : booleanAttribute(v)),
  });

  /** Shows increment / decrement buttons (the same step as `ArrowUp` / `ArrowDown`). */
  readonly spinners = input(false, { transform: booleanAttribute });

  /** The text shown in the input. */
  readonly text = signal('');
  protected readonly parseFailed = signal(false);
  protected readonly fieldId = computed(() => this.inputId() ?? `${this.uid}-input`);
  protected readonly errorsId = `${this.uid}-errors`;

  /** The pattern used to format and parse the text. */
  protected abstract readonly pattern: Signal<string>;

  /** Used to fill date fields the pattern does not contain (time pickers). */
  protected parseBase(): TDate | null {
    return null;
  }

  /** Validates a parsed value against min/max and other rules. */
  protected abstract validateValue(value: TDate | null): ValidationErrors | null;

  /** Signals that influence {@link validateValue}, in addition to value/min/max. */
  protected extraValidationDependencies(): unknown {
    return null;
  }

  /** Name of the error reported when the text cannot be parsed. */
  protected readonly parseErrorKey: 'mtrInvalidDate' | 'mtrInvalidTime' = 'mtrInvalidDate';

  /** Text is being typed and not yet committed (mirrored in {@link editing}). */
  private get typing(): boolean {
    return untracked(this.editing);
  }
  private set typing(value: boolean) {
    this.editing.set(value);
  }
  /** Text that parses but could still change with another digit; committed by {@link commitText}. */
  private pendingText: string | null = null;
  private readonly textInjector = inject(Injector);
  private readonly fieldEl = viewChild<ElementRef<HTMLInputElement>>('field');

  protected readonly placeholderText = computed(
    () => this.placeholder() ?? this.settings.config.placeholder ?? this.pattern().toLowerCase(),
  );
  protected readonly clearVisible = computed(
    () => (this.showClear() ?? this.settings.config.showClearButton) && this.isInteractive() && this.text() !== '',
  );

  constructor() {
    super();
    // Keep the text in sync when the value, pattern or locale change from outside the input.
    effect(() => {
      const value = this.value();
      this.pattern();
      this.effectiveLocale();
      untracked(() => {
        if (value != null && this.parseFailed()) {
          // Unparsable text always leaves the value empty, so this one was written from outside
          // (`[(value)]`): it replaces the text and its error, like a value written by the form.
          this.typing = false;
          this.pendingText = null;
          this.parseFailed.set(false);
        }
        if (!this.typing) {
          this.syncText();
        }
      });
    });
  }

  /** Moves focus to the text field. */
  focus(options?: FocusOptions): void {
    this.fieldEl()?.nativeElement.focus(options);
  }

  /** Removes focus from the text field. */
  blur(): void {
    this.fieldEl()?.nativeElement.blur();
  }

  // ----------------------------------------------------------------- forms plumbing

  protected override applyExternalValue(value: unknown): void {
    this.typing = false;
    this.pendingText = null;
    this.parseFailed.set(false);
    this.value.set(this.readExternalValue(value));
    this.syncText();
  }

  /** Converts a value written by the forms API into the control's value. */
  protected readExternalValue(value: unknown): TDate | null {
    return this.adapter.deserialize(value);
  }

  /** Converts the control's value into the value handed to the forms API. */
  protected toFormValue(value: TDate | null): unknown {
    return value;
  }

  protected override validationDependencies(): unknown {
    return [this.min(), this.max(), this.parseFailed(), this.extraValidationDependencies()];
  }

  protected override computeErrors(): ValidationErrors | null {
    if (this.parseFailed()) {
      return { [this.parseErrorKey]: { value: this.text() } };
    }
    return this.validateValue(this.value());
  }

  protected override formatForMessage(value: unknown): string {
    return this.adapter.isValid(value as TDate) ? this.formatDate(value as TDate) : String(value);
  }

  // ----------------------------------------------------------------- text <-> value

  protected formatDate(date: TDate): string {
    return this.adapter.format(date, this.pattern(), this.effectiveLocale());
  }

  protected syncText(): void {
    const value = this.value();
    this.text.set(value != null && this.adapter.isValid(value) ? this.formatDate(value) : '');
  }

  protected commit(date: TDate | null): void {
    if (!this.adapter.isEqual(this.value(), date)) {
      this.value.set(date);
      this.notifyChange(this.toFormValue(date));
    }
  }

  private parseText(text: string): TDate | null {
    return parseWithFallbacks(this.adapter, text, this.pattern(), this.effectiveLocale(), {
      formats: this.parseFormats() ?? this.settings.config.parseFormats,
      separators: this.settings.config.dateSeparators,
      twoDigitYearPivot: this.settings.config.twoDigitYearPivot,
      base: this.parseBase(),
    });
  }

  /**
   * Handles raw text typed by the user. `caret` is the caret position after the edit (default: the
   * end); a value that another digit there could still change is held back until {@link commitText}.
   */
  protected onInput(text: string, caret?: number | null): void {
    this.typing = true;
    this.pendingText = null;
    this.text.set(text);
    if (text.trim() === '') {
      this.parseFailed.set(false);
      this.commit(null);
      return;
    }
    const parsed = this.parseText(text);
    this.parseFailed.set(parsed === null);
    if (parsed !== null && canTypeMoreDigits(text, caret, (candidate) => this.parseText(candidate) !== null)) {
      this.pendingText = text;
      return;
    }
    this.commit(parsed);
  }

  /**
   * Commits a held-back value and reformats valid text to the canonical pattern; leaves unparsable
   * text for the user to fix.
   */
  protected commitText(): void {
    if (this.pendingText !== null) {
      const parsed = this.parseText(this.pendingText);
      this.pendingText = null;
      this.commit(parsed);
    }
    this.typing = false;
    if (!this.parseFailed()) {
      this.syncText();
    }
  }

  protected onBlur(): void {
    this.commitText();
    this.markTouched();
  }

  protected clear(): void {
    if (!this.isInteractive()) {
      return;
    }
    this.typing = false;
    this.pendingText = null;
    this.parseFailed.set(false);
    this.commit(null);
    this.text.set('');
    this.markTouched();
    this.afterClear();
  }

  /** Hook: runs after the value was cleared. */
  protected afterClear(): void {
    // no-op by default
  }

  /** Sets the value from a non-text source (popup selection, stepping). */
  protected setFromUi(date: TDate | null): void {
    this.typing = false;
    this.pendingText = null;
    this.parseFailed.set(false);
    this.commit(date);
    this.syncText();
  }

  // ----------------------------------------------------------------- keyboard

  /** Computes the value after `ArrowUp`/`ArrowDown`. Date inputs step by day (Shift: month, Ctrl: year). */
  protected stepValue(direction: 1 | -1, event: KeyboardEvent): TDate {
    const base = this.value() ?? this.adapter.today();
    if (event.ctrlKey || event.metaKey) {
      return this.adapter.addYears(base, direction);
    }
    return event.shiftKey ? this.adapter.addMonths(base, direction) : this.adapter.addDays(base, direction);
  }

  /** Increment for one step of a segment (`hour`, `minute`, `second`...). Time controls override it. */
  protected unitStep(_kind: string): number {
    return 1;
  }

  /** The pattern's fields with their positions in the current text; null while the text is not canonical. */
  private segments(): TextSegment[] | null {
    const value = this.value();
    if (value == null || !this.adapter.isValid(value) || this.formatDate(value) !== this.text()) {
      return null;
    }
    const out: TextSegment[] = [];
    let pos = 0;
    tokenizePattern(this.pattern()).forEach((token, index) => {
      const length =
        token.kind === 'literal' ? token.text.length : this.adapter.format(value, token.text, this.effectiveLocale()).length;
      if (token.kind !== 'literal') {
        out.push({ index, kind: token.kind, start: pos, end: pos + length });
      }
      pos += length;
    });
    return out;
  }

  /** The segment under the caret, only while the input has focus. */
  private activeSegment(): TextSegment | null {
    const el = this.fieldEl()?.nativeElement;
    if (!el || el.ownerDocument.activeElement !== el) {
      return null;
    }
    const segments = this.segments();
    if (!segments?.length) {
      return null;
    }
    const caret = el.selectionStart ?? 0;
    return (
      segments.find((s) => caret >= s.start && caret <= s.end) ??
      [...segments].reverse().find((s) => s.end <= caret) ??
      segments[0]
    );
  }

  /** Moves the value by `seconds`, carrying into the day only when the pattern shows a date. */
  private shiftSeconds(base: TDate, seconds: number): TDate {
    const hasDate = tokenizePattern(this.pattern()).some((t) => t.kind === 'year' || t.kind === 'month' || t.kind === 'day');
    return shiftTime(this.adapter, base, seconds, hasDate ? 'carry' : 'wrap');
  }

  private stepSegment(kind: string, direction: 1 | -1): TDate {
    const a = this.adapter;
    const base = this.value() ?? a.now();
    const n = direction * this.unitStep(kind);
    switch (kind) {
      case 'year':
        return a.addYears(base, n);
      case 'month':
        return a.addMonths(base, n);
      case 'day':
      case 'weekday':
        return a.addDays(base, n);
      case 'hour24':
      case 'hour12':
        return this.shiftSeconds(base, n * 3600);
      case 'minute':
        return this.shiftSeconds(base, n * 60);
      case 'second':
        return this.shiftSeconds(base, n);
      case 'meridiem':
        return this.shiftSeconds(base, direction * 43200);
      default:
        return base;
    }
  }

  /** Steps the segment under the caret (and keeps it selected). Returns false when there is none. */
  private stepActiveSegment(direction: 1 | -1): boolean {
    const segment = this.activeSegment();
    const el = this.fieldEl()?.nativeElement;
    if (!segment || !el) {
      return false;
    }
    this.setFromUi(this.clampToBounds(this.stepSegment(segment.kind, direction)));
    afterNextRender(
      () => {
        const next = this.segments()?.find((s) => s.index === segment.index);
        if (next) {
          el.setSelectionRange(next.start, next.end);
        }
      },
      { injector: this.textInjector },
    );
    return true;
  }

  /**
   * Spinner button handler. Steps the segment under the caret (day, month, year, hour, minute...);
   * with no caret in the input it steps like a plain `ArrowUp` / `ArrowDown`.
   */
  protected spin(direction: 1 | -1): void {
    if (this.isInteractive() && !this.stepActiveSegment(direction)) {
      this.setFromUi(this.clampToBounds(this.stepValue(direction, new KeyboardEvent('keydown'))));
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (!this.isInteractive()) {
      return;
    }
    if (event.key === 'Enter') {
      this.commitText();
      return;
    }
    if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && !event.altKey) {
      event.preventDefault();
      if (this.pendingText !== null) {
        this.commitText(); // step from the date the user typed, not the previous value
      }
      if (!event.shiftKey && !event.ctrlKey && !event.metaKey && this.stepActiveSegment(event.key === 'ArrowUp' ? 1 : -1)) {
        return;
      }
      const stepped = this.stepValue(event.key === 'ArrowUp' ? 1 : -1, event);
      this.setFromUi(this.clampToBounds(stepped));
    }
  }

  /** Keeps stepped values inside min/max. */
  protected clampToBounds(date: TDate): TDate {
    const min = this.min();
    const max = this.max();
    return this.adapter.clamp(
      date,
      min && this.adapter.isValid(min) ? min : null,
      max && this.adapter.isValid(max) ? max : null,
    );
  }
}
