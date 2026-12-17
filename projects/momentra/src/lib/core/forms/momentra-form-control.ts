import {
  DestroyRef,
  Directive,
  Injector,
  booleanAttribute,
  computed,
  effect,
  forwardRef,
  inject,
  input,
  isDevMode,
  linkedSignal,
  signal,
  untracked,
  type DoCheck,
  type EffectRef,
  type Signal,
  type Provider,
  type Type,
} from '@angular/core';
import {
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  NgControl,
  type AbstractControl,
  type ControlValueAccessor,
  type ValidationErrors,
  type Validator,
} from '@angular/forms';
import type { DateAdapter } from '../adapters/date-adapter';
import { MomentraSettings, type LocaleOverrides } from '../services/momentra-settings';
import { MtrThemeDirective } from '../../theming/theme.directive';
import type { MomentraLocale, MomentraValidationMessages } from '../../localization/locale';
import { getErrorMessages } from '../validators/validation';
import type { Subscription } from 'rxjs';

/**
 * Registers a component as both `ControlValueAccessor` and `Validator`, so it works with
 * `formControl`, `formControlName` and `ngModel`, and contributes its own validation errors.
 */
export function provideMomentraControl(component: () => Type<unknown>): Provider[] {
  return [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(component), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(component), multi: true },
  ];
}

/** Whether the control was provided by Signal Forms: it has no `events` stream, its getters read signals. */
function isSignalControl(control: AbstractControl): boolean {
  return (control as Partial<AbstractControl>).events === undefined;
}

let nextId = 0;

/**
 * Shared forms integration for every Momentra input-like component. It owns:
 *
 * - `ControlValueAccessor` plumbing (value propagation, touched, disabled)
 * - `Validator` plumbing (validation re-runs when rule inputs change)
 * - common inputs: `disabled`, `readonly`, `required`, `locale`, `firstDayOfWeek`, `errorMessages`
 * - resolved locale/labels and visible validation messages
 *
 * Subclasses supply the value type, how an external value is read, and the validation rules.
 */
@Directive()
export abstract class MomentraFormControl<TDate, TValue> implements ControlValueAccessor, Validator, DoCheck {
  protected readonly settings = inject(MomentraSettings);
  private readonly hostInjector = inject(Injector);
  protected readonly adapter: DateAdapter<TDate> = this.settings.adapter<TDate>();
  protected readonly themeDirective = inject(MtrThemeDirective, { self: true });

  /** Disables the component. Also controlled by the forms API (`control.disable()`). */
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Makes the value visible but not editable. */
  readonly readonly = input(false, { transform: booleanAttribute });
  /** Marks an empty value as invalid. Also set by the Angular `required` attribute/validator. */
  readonly required = input(false, { transform: booleanAttribute });
  /** Locale code (`'es-ES'`) or a full {@link MomentraLocale}. Defaults to the global locale. */
  readonly locale = input<string | MomentraLocale | null | undefined>(undefined);
  /** 0 = Sunday … 6 = Saturday. Defaults to the locale's first day of the week. */
  readonly firstDayOfWeek = input<number | null | undefined>(undefined);
  /** Overrides validation message templates, e.g. `{ mtrMinDate: 'Too early' }`. */
  readonly errorMessages = input<Partial<MomentraValidationMessages> | null | undefined>(undefined);
  /** Shows validation messages below the component once it was touched. */
  readonly showErrors = input(true, { transform: booleanAttribute });
  /** Accessible name when there is no visible `<label>`. */
  readonly ariaLabel = input<string | null | undefined>(undefined);
  /** Id(s) of the element(s) that label the control, as an alternative to {@link ariaLabel}. */
  readonly ariaLabelledby = input<string | null | undefined>(undefined);
  /** Id for the inner text input, so an external `<label for="…">` can point at it. */
  readonly inputId = input<string | null | undefined>(undefined);

  /** Unique id prefix for ARIA relationships. */
  protected readonly uid = `mtr-${nextId++}`;

  protected readonly formDisabled = signal(false);
  /** Touched state: mirrors the bound form control when there is one, otherwise set on blur / popup close. */
  protected readonly touched = signal(false);
  /** Errors of the bound form control that come from validators other than the component's own rules. */
  private readonly externalErrors = signal<ValidationErrors | null>(null);
  private boundControl: AbstractControl | null = null;
  /** The bound control when it comes from Signal Forms (`[formField]`): its state is read from signals. */
  private readonly signalControl = signal<AbstractControl | null>(null);
  private controlEvents: Subscription | null = null;
  protected readonly isDisabled = computed(() => this.disabled() || this.formDisabled());
  protected readonly isInteractive = computed(() => !this.isDisabled() && !this.readonly());

  /** Extra locale overrides contributed by the subclass (formats). */
  protected readonly localeOverrides = computed<LocaleOverrides>(() => ({}));

  /** The locale in effect. */
  readonly effectiveLocale = computed(() =>
    this.settings.resolveLocale({
      ...this.localeOverrides(),
      locale: this.locale(),
      firstDayOfWeek: this.firstDayOfWeek(),
    }),
  );
  protected readonly labels = computed(() => this.effectiveLocale().labels);
  protected readonly effectiveTheme = this.themeDirective.resolved;

  private onChange: (value: unknown) => void = () => undefined;
  private onTouched: () => void = () => undefined;
  private onValidatorChange: () => void = () => undefined;

  /** The rules the form last validated with, to re-validate only when they really changed. */
  private validatedRules: readonly unknown[] | null = null;

  constructor() {
    // Re-run validation when a rule input changes. The form already validates every value change itself;
    // doing it again here would emit its `valueChanges` a second time.
    effect(() => {
      const rules = this.currentRules();
      const last = this.validatedRules;
      if (!last || last.length !== rules.length || rules.some((rule, i) => !Object.is(rule, last[i]))) {
        untracked(() => this.onValidatorChange());
      }
    });
    effect(() => {
      const control = this.signalControl();
      if (control) {
        this.syncFromControl(control);
      }
    });
    inject(DestroyRef).onDestroy(() => this.controlEvents?.unsubscribe());
  }

  // ----------------------------------------------------------------- form-control state

  /**
   * Binds to the `NgControl` on the host (`formControl`, `formControlName`, `ngModel`) so the visible
   * error state follows the form: `markAllAsTouched()`, `reset()` and validators attached to the
   * control. The control is looked up lazily because it is created after this component and can be
   * swapped (`[formControl]="other"`).
   */
  ngDoCheck(): void {
    const control = this.findBoundControl();
    if (control === this.boundControl) {
      return;
    }
    this.controlEvents?.unsubscribe();
    this.controlEvents = null;
    this.boundControl = control;
    const signalBased = control !== null && isSignalControl(control);
    this.signalControl.set(signalBased ? control : null);
    if (control && !signalBased) {
      this.syncFromControl(control);
      this.controlEvents = control.events.subscribe(() => this.syncFromControl(control));
    }
  }

  private currentRules(): readonly unknown[] {
    return [this.required(), this.validationDependencies()].flat(Infinity);
  }

  /** The form control bound on the host, if any. */
  protected findBoundControl(): AbstractControl | null {
    return this.hostInjector.get(NgControl, null, { self: true, optional: true })?.control ?? null;
  }

  private syncFromControl(control: AbstractControl): void {
    this.touched.set(control.touched);
    // A bound group (the range picker's `{ start, end }`) also shows its children's errors.
    const children = 'controls' in control ? Object.values(control.controls as Record<string, AbstractControl>) : [];
    const errors = [...children, control].reduce<ValidationErrors | null>(
      (all, c) => (c.errors ? { ...all, ...c.errors } : all),
      null,
    );
    // Drop only what the component reports itself right now; `MomentraValidators` on the control
    // use the same `mtr*` keys and must still show.
    const own = untracked(() => this.computeErrors()) ?? {};
    const external = errors ? Object.fromEntries(Object.entries(errors).filter(([key]) => !(key in own))) : null;
    this.externalErrors.set(external && Object.keys(external).length ? external : null);
  }

  // ----------------------------------------------------------------- subclass contract

  /** Converts the value written by the forms API into the component's value. Must not emit. */
  protected abstract applyExternalValue(value: unknown): void;

  /** Current validation errors, or `null`. Read the signals the rules depend on here. */
  protected abstract computeErrors(): ValidationErrors | null;

  /**
   * Returns the rule inputs (and parse state) that influence {@link computeErrors}, as an array; the
   * form re-validates when any of them changes. Leave out the value: the form validates that itself.
   */
  protected abstract validationDependencies(): unknown;

  /** Formats a value found in an error payload for display in a message. */
  protected abstract formatForMessage(value: unknown): string;

  // ----------------------------------------------------------------- ControlValueAccessor

  writeValue(value: unknown): void {
    this.applyExternalValue(value);
  }

  registerOnChange(fn: (value: unknown) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.formDisabled.set(isDisabled);
  }

  // ----------------------------------------------------------------- Validator

  validate(control?: AbstractControl): ValidationErrors | null {
    this.validatedRules = untracked(() => this.currentRules());
    const errors = this.computeErrors();
    if (errors?.['required'] && control && isSignalControl(control)) {
      // With Signal Forms, `required` comes from the schema, which reports the error itself.
      const { required: _, ...own } = errors;
      return Object.keys(own).length ? own : null;
    }
    return errors;
  }

  registerOnValidatorChange(fn: () => void): void {
    this.onValidatorChange = fn;
  }

  // ----------------------------------------------------------------- helpers for subclasses

  /** Notifies the forms API about a user-initiated change. */
  protected notifyChange(value: unknown): void {
    this.onChange(value);
  }

  /** Marks the control as touched (call on blur / popup close). */
  protected markTouched(): void {
    if (!this.touched()) {
      this.touched.set(true);
    }
    this.onTouched();
  }

  /** Errors that are currently relevant for display (own rules only). */
  protected readonly currentErrors = computed(() => this.computeErrors());

  /**
   * Own errors plus those of other validators on the bound form control (`Validators.required`, …).
   * Own `mtr*` errors are always taken from the component, which is never behind the control.
   */
  protected readonly displayErrors = computed<ValidationErrors | null>(() => {
    const own = this.currentErrors();
    const external = this.externalErrors();
    return own || external ? { ...external, ...own } : null;
  });

  /**
   * While true, no error is shown and the field is not `aria-invalid` (the value is still being
   * chosen, e.g. a range with only its start picked). Subclasses override it.
   */
  protected readonly errorsOnHold: Signal<boolean> = signal(false);

  /** The user is typing in the field: shown errors stay as they were until the text is committed. */
  protected readonly editing = signal(false);

  /**
   * The errors the user sees (`null` before the control was touched). Frozen while {@link editing}, so
   * the `role="alert"` region is not re-announced on every keystroke; leaving the field updates it.
   */
  private readonly shownErrors = linkedSignal<{ errors: ValidationErrors | null; editing: boolean }, ValidationErrors | null>({
    source: () => ({
      errors: !this.touched() || this.isDisabled() || this.errorsOnHold() ? null : this.displayErrors(),
      editing: this.editing(),
    }),
    computation: ({ errors, editing }, previous) => (editing && previous ? previous.value : errors),
  });

  /** Messages shown to the user: only after the control was touched. */
  protected readonly errorMessageList = computed(() => {
    const errors = this.shownErrors();
    if (!errors || !this.showErrors()) {
      return [];
    }
    const templates = { ...this.effectiveLocale().validationMessages, ...this.errorMessages() };
    return getErrorMessages(errors, templates, (value) => this.formatForMessage(value));
  });

  protected readonly invalid = computed(() => this.shownErrors() !== null);

  /**
   * In dev mode, warns when `min` is later than `max`: every value is then invalid. Call it from a
   * field initializer of a subclass that declares `min` and `max`.
   */
  protected warnIfMinAfterMax(min: Signal<TDate | null | undefined>, max: Signal<TDate | null | undefined>): EffectRef | undefined {
    if (!isDevMode()) {
      return undefined;
    }
    return effect(() => {
      const lo = min();
      const hi = max();
      if (lo != null && hi != null && this.adapter.isValid(lo) && this.adapter.isValid(hi) && this.adapter.isAfter(lo, hi)) {
        console.warn(`Momentra: min (${String(lo)}) is later than max (${String(hi)}); every value will be invalid.`);
      }
    });
  }
}
