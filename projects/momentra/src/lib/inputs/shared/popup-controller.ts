import { computed, effect, signal, untracked, type ModelSignal, type OutputEmitterRef, type Signal } from '@angular/core';
import type { ConnectedPosition } from '@angular/cdk/overlay';
import { directionOf, mirrorPositions } from '../../core/utils/direction';

/** Preferred popup positions: below the field, flipping above or aligning to the end edge when space is short. */
export const POPUP_POSITIONS: ConnectedPosition[] = [
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
  { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 4 },
  { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -4 },
];

/** {@link POPUP_POSITIONS} for a right-to-left field: aligned to its right (start) edge first. */
export const POPUP_POSITIONS_RTL: ConnectedPosition[] = mirrorPositions(POPUP_POSITIONS);

/** What a component with a popup supplies to {@link PopupController}. */
export interface PopupHost {
  /** The component's two-way `[(open)]` model. */
  readonly open: ModelSignal<boolean>;
  readonly opened: OutputEmitterRef<void>;
  readonly closed: OutputEmitterRef<void>;
  /** Whether the field accepts interaction (not disabled or read-only). */
  readonly interactive: Signal<boolean>;
  /** Id of the popup element, used to tell whether focus is inside it. */
  readonly popupId: string;
  /** The field the popup is anchored to. */
  anchor(): HTMLElement;
  /** Runs before the popup opens (commit typed text, pick the month to show, …). */
  beforeOpen?(): void;
  /** Runs after the popup closed (reformat text, mark touched, …). */
  afterClose?(): void;
  /** Moves focus back to the field. */
  restoreFocus(): void;
}

/**
 * The popup behaviour shared by every picker: open/closed state, `[(open)]` routed through the same
 * checks as the toggle button, direction and anchor positions copied from the field, outside-click,
 * Escape and Alt+↓ handling. Create it in a field initializer (it registers effects).
 */
export class PopupController {
  /** The popup's actual state; only {@link open} and {@link close} change it. */
  readonly isOpen = signal(false);
  /**
   * Direction of the popup. It is rendered in the overlay container, outside the field's DOM, so it
   * copies the field's direction (read when it opens) instead of inheriting it.
   */
  readonly dir = signal<'ltr' | 'rtl'>('ltr');
  readonly positions = computed(() => (this.dir() === 'rtl' ? POPUP_POSITIONS_RTL : POPUP_POSITIONS));

  constructor(private readonly host: PopupHost) {
    // Requests written to `[(open)]` by the host go through the guarded methods.
    effect(() => {
      const requested = host.open();
      untracked(() => {
        if (requested === this.isOpen()) {
          return;
        }
        if (requested) {
          this.open();
          if (!this.isOpen()) {
            host.open.set(false); // refused (disabled / read-only): revert the binding
          }
        } else {
          this.close(this.focusIsInPopup());
        }
      });
    });
    // A field that stops being interactive closes its popup.
    effect(() => {
      if (!host.interactive()) {
        untracked(() => this.close());
      }
    });
  }

  open(): void {
    if (!this.host.interactive() || this.isOpen()) {
      return;
    }
    this.dir.set(directionOf(this.host.anchor()));
    this.host.beforeOpen?.();
    this.isOpen.set(true);
    this.host.open.set(true);
    this.host.opened.emit();
  }

  /** Closes the popup. `restoreFocus` returns focus to the field (use for Escape and selections). */
  close(restoreFocus = false): void {
    if (!this.isOpen()) {
      return;
    }
    this.isOpen.set(false);
    this.host.open.set(false);
    this.host.afterClose?.();
    this.host.closed.emit();
    if (restoreFocus) {
      this.host.restoreFocus();
    }
  }

  toggle(): void {
    if (this.isOpen()) {
      this.close();
    } else {
      this.open();
    }
  }

  /** The overlay detached for any reason (e.g. scrolled away). */
  onDetach(): void {
    this.close();
  }

  onOutsideClick(event: MouseEvent): void {
    if (!this.host.anchor().contains(event.target as Node)) {
      this.close();
    }
  }

  onOverlayKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.close(true);
    }
  }

  /**
   * Popup keys pressed in the field: `Escape` closes an open popup, `Alt+↓` opens it.
   * Returns `true` when the key was handled.
   */
  handleFieldKeydown(event: KeyboardEvent): boolean {
    if (event.key === 'Escape' && this.isOpen()) {
      event.preventDefault();
      event.stopPropagation();
      this.close(true);
      return true;
    }
    if (event.key === 'ArrowDown' && event.altKey) {
      event.preventDefault();
      this.open();
      return true;
    }
    return false;
  }

  /** Whether keyboard focus is inside this popup (so closing it should return focus to the field). */
  private focusIsInPopup(): boolean {
    const doc = this.host.anchor().ownerDocument;
    return !!doc.getElementById(this.host.popupId)?.contains(doc.activeElement);
  }
}
