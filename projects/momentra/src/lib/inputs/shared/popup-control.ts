import { CdkConnectedOverlay } from '@angular/cdk/overlay';
import { Directive, Injector, afterNextRender, booleanAttribute, computed, inject, input, model, output, viewChild } from '@angular/core';
import { MomentraTextControl } from './text-control';
import { MtrFieldShell } from './field-shell.component';
import { PopupController, type MtrPopupOpenOn, type MtrTouchUi } from './popup-controller';

export { POPUP_POSITIONS, POPUP_POSITIONS_RTL } from './popup-controller';

/**
 * Adds an overlay popup to a text control: open/close state, outside-click and Escape handling,
 * and `Alt+ArrowDown` to open (see {@link PopupController}). The host template must contain one
 * `<mtr-field>` (the anchor) and render its popup with `cdkConnectedOverlay`.
 */
@Directive()
export abstract class MomentraPopupControl<TDate> extends MomentraTextControl<TDate> {
  /**
   * Whether the popup is open (two-way bindable: `[(open)]`). Writing it goes through the same
   * checks as the toggle button: it will not open a disabled or read-only field (the binding is set
   * back to `false`), and `opened` / `closed` are emitted.
   */
  readonly open = model(false);
  /** Closes the popup right after a selection. Defaults to the global setting. */
  readonly closeOnSelect = input<boolean | null | undefined, unknown>(undefined, {
    transform: (v) => (v == null ? undefined : booleanAttribute(v)),
  });
  /**
   * What opens the popup besides the toggle button and `Alt+ArrowDown`: `'toggle'` (nothing else),
   * `'click'` (clicking the text field) or `'focus'` (focusing or clicking it). A popup opened from
   * the field keeps focus in it. Defaults to the global `openOn`, else `'toggle'`.
   */
  readonly openOn = input<MtrPopupOpenOn | null | undefined>(undefined);
  /**
   * Shows the popup as a bottom sheet over a backdrop, with larger touch targets: `true`, `false` or
   * `'auto'` (small touch screens, checked when the popup opens). Defaults to the global `touchUi`, else `false`.
   */
  readonly touchUi = input<MtrTouchUi | null | undefined, unknown>(undefined, {
    transform: (v) => (v == null ? undefined : v === 'auto' ? 'auto' : booleanAttribute(v)),
  });
  protected readonly effectiveTouchUi = computed<MtrTouchUi>(() => this.touchUi() ?? this.settings.config.touchUi ?? false);
  protected readonly effectiveOpenOn = computed<MtrPopupOpenOn>(() => this.openOn() ?? this.settings.config.openOn ?? 'toggle');

  /** Emits when the popup opens. */
  readonly opened = output<void>();
  /** Emits when the popup closes. */
  readonly closed = output<void>();

  protected readonly shell = viewChild.required(MtrFieldShell);
  private readonly overlay = viewChild(CdkConnectedOverlay);
  private readonly popupInjector = inject(Injector);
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
    beforeOpen: () => this.commitText(),
    afterClose: () => this.afterPopupClose(),
    restoreFocus: () => this.focusInput(),
    focusPopup: () => this.focusPopup(),
    reposition: () => this.overlay()?.overlayRef?.updatePosition(),
  });

  /** The popup's actual state. */
  protected readonly isOpen = this.popup.isOpen;
  protected readonly popupDir = this.popup.dir;
  protected readonly positions = this.popup.positions;
  /** Whether the open popup is a bottom sheet. */
  protected readonly popupTouch = this.popup.touch;

  protected get shouldCloseOnSelect(): boolean {
    return this.closeOnSelect() ?? this.settings.config.closeOnSelect;
  }

  openPopup(): void {
    this.popup.open();
  }

  /** Closes the popup. `restoreFocus` returns focus to the input (use for Escape and selections). */
  closePopup(restoreFocus = false): void {
    this.popup.close(restoreFocus);
  }

  /** Moves focus to the text input. */
  focusInput(): void {
    this.shell().element.querySelector('input')?.focus();
  }

  /** Moves focus into the open popup (its active cell or first control). */
  protected abstract focusPopup(): void;

  /** The overlay attached: moves focus into it unless it was opened from the field (`openOn`). */
  protected onAttach(): void {
    if (this.popup.focusOnAttach) {
      afterNextRender(() => this.focusPopup(), { injector: this.popupInjector });
    }
  }

  /** The popup closed, whatever closed it; runs before `closed` is emitted. */
  protected afterPopupClose(): void {
    this.syncText();
    this.markTouched();
  }

  protected togglePopup(): void {
    this.popup.toggle();
  }

  protected onFieldFocus(): void {
    this.popup.onFieldFocus();
  }

  protected onFieldClick(): void {
    this.popup.onFieldClick();
  }

  protected onFieldFocusout(event: FocusEvent): void {
    this.popup.onFieldFocusout(event);
  }

  /** Called by the overlay when it detaches for any reason (e.g. scrolled away). */
  protected onDetach(): void {
    this.popup.onDetach();
  }

  protected onBackdropClick(): void {
    this.popup.onBackdropClick();
  }

  protected onOutsideClick(event: MouseEvent): void {
    this.popup.onOutsideClick(event);
  }

  protected onOverlayKeydown(event: KeyboardEvent): void {
    this.popup.onOverlayKeydown(event);
  }

  protected override onKeydown(event: KeyboardEvent): void {
    if (!this.popup.handleFieldKeydown(event)) {
      super.onKeydown(event);
    }
  }

  /** Blur of the input: only counts as "touched" when the popup is not taking over focus. */
  protected override onBlur(): void {
    this.commitText();
    if (!this.isOpen()) {
      this.markTouched();
    }
  }

  protected override afterClear(): void {
    this.closePopup();
    this.popup.focusFieldQuietly();
  }
}
