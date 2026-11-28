import { Directive, booleanAttribute, input, model, output, viewChild } from '@angular/core';
import { MomentraTextControl } from './text-control';
import { MtrFieldShell } from './field-shell.component';
import { PopupController } from './popup-controller';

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

  /** Emits when the popup opens. */
  readonly opened = output<void>();
  /** Emits when the popup closes. */
  readonly closed = output<void>();

  protected readonly shell = viewChild.required(MtrFieldShell);
  protected readonly popupId = `${this.uid}-popup`;

  protected readonly popup = new PopupController({
    open: this.open,
    opened: this.opened,
    closed: this.closed,
    interactive: this.isInteractive,
    popupId: this.popupId,
    anchor: () => this.shell().element,
    beforeOpen: () => this.commitText(),
    afterClose: () => {
      this.syncText();
      this.markTouched();
    },
    restoreFocus: () => this.focusInput(),
  });

  /** The popup's actual state. */
  protected readonly isOpen = this.popup.isOpen;
  protected readonly popupDir = this.popup.dir;
  protected readonly positions = this.popup.positions;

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

  protected togglePopup(): void {
    this.popup.toggle();
  }

  /** Called by the overlay when it detaches for any reason (e.g. scrolled away). */
  protected onDetach(): void {
    this.popup.onDetach();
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
    this.focusInput();
  }
}
