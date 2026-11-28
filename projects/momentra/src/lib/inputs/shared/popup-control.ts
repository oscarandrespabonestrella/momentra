import { Directive, booleanAttribute, computed, effect, input, model, output, signal, untracked, viewChild } from '@angular/core';
import type { ConnectedPosition } from '@angular/cdk/overlay';
import { directionOf, mirrorPositions } from '../../core/utils/direction';
import { MomentraTextControl } from './text-control';
import { MtrFieldShell } from './field-shell.component';

/** Preferred popup positions: below the field, flipping above or aligning to the end edge when space is short. */
export const POPUP_POSITIONS: ConnectedPosition[] = [
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
  { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 4 },
  { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -4 },
];

/** {@link POPUP_POSITIONS} for a right-to-left field: aligned to its right (start) edge first. */
export const POPUP_POSITIONS_RTL: ConnectedPosition[] = mirrorPositions(POPUP_POSITIONS);

/**
 * Adds an overlay popup to a text control: open/close state, outside-click and Escape handling,
 * and `Alt+ArrowDown` to open. The host template must contain one `<mtr-field>` (the anchor) and
 * render its popup with `cdkConnectedOverlay`.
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

  /** The popup's actual state; only {@link openPopup} and {@link closePopup} change it. */
  protected readonly isOpen = signal(false);

  protected readonly shell = viewChild.required(MtrFieldShell);
  protected readonly popupId = `${this.uid}-popup`;
  /**
   * Direction of the popup. It is rendered in the overlay container, outside the field's DOM, so it
   * copies the field's direction (read when it opens) instead of inheriting it.
   */
  protected readonly popupDir = signal<'ltr' | 'rtl'>('ltr');
  protected readonly positions = computed(() => (this.popupDir() === 'rtl' ? POPUP_POSITIONS_RTL : POPUP_POSITIONS));

  constructor() {
    super();
    // Requests written to `[(open)]` by the host go through the guarded methods.
    effect(() => {
      const requested = this.open();
      untracked(() => {
        if (requested === this.isOpen()) {
          return;
        }
        if (requested) {
          this.openPopup();
          if (!this.isOpen()) {
            this.open.set(false); // refused (disabled / read-only): revert the binding
          }
        } else {
          this.closePopup(this.focusIsInPopup());
        }
      });
    });
    // A field that stops being interactive closes its popup.
    effect(() => {
      if (!this.isInteractive()) {
        untracked(() => this.closePopup());
      }
    });
  }

  protected get shouldCloseOnSelect(): boolean {
    return this.closeOnSelect() ?? this.settings.config.closeOnSelect;
  }

  openPopup(): void {
    if (!this.isInteractive() || this.isOpen()) {
      return;
    }
    this.popupDir.set(directionOf(this.shell().element));
    this.commitText();
    this.isOpen.set(true);
    this.open.set(true);
    this.opened.emit();
  }

  /** Closes the popup. `restoreFocus` returns focus to the input (use for Escape and selections). */
  closePopup(restoreFocus = false): void {
    if (!this.isOpen()) {
      return;
    }
    this.isOpen.set(false);
    this.open.set(false);
    this.syncText();
    this.markTouched();
    this.closed.emit();
    if (restoreFocus) {
      this.focusInput();
    }
  }

  /** Whether keyboard focus is inside this popup (so closing it should return focus to the input). */
  private focusIsInPopup(): boolean {
    const doc = this.shell().element.ownerDocument;
    return !!doc.getElementById(this.popupId)?.contains(doc.activeElement);
  }

  /** Moves focus to the text input. */
  focusInput(): void {
    this.shell().element.querySelector('input')?.focus();
  }

  protected togglePopup(): void {
    if (this.isOpen()) {
      this.closePopup();
    } else {
      this.openPopup();
    }
  }

  /** Called by the overlay when it detaches for any reason (e.g. scrolled away). */
  protected onDetach(): void {
    this.closePopup();
  }

  protected onOutsideClick(event: MouseEvent): void {
    if (!this.shell().element.contains(event.target as Node)) {
      this.closePopup();
    }
  }

  protected onOverlayKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.closePopup(true);
    }
  }

  protected override onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.isOpen()) {
      event.preventDefault();
      event.stopPropagation();
      this.closePopup(true);
      return;
    }
    if (event.key === 'ArrowDown' && event.altKey) {
      event.preventDefault();
      this.openPopup();
      return;
    }
    super.onKeydown(event);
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
