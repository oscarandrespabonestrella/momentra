import { DestroyRef, NgZone, computed, effect, inject, signal, untracked, type ModelSignal, type OutputEmitterRef, type Signal } from '@angular/core';
import type { ConnectedPosition } from '@angular/cdk/overlay';
import type { MtrPopupOpenOn, MtrTouchUi } from '../../core/config/momentra-config';
import { directionOf, mirrorPositions } from '../../core/utils/direction';

export type { MtrPopupOpenOn, MtrTouchUi } from '../../core/config/momentra-config';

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
 * Position used in touch mode. The bottom sheet is placed by CSS (`position: fixed`), so this only
 * needs no offset (an offset would make CDK set a `transform`, which would anchor the sheet to the pane).
 */
export const TOUCH_POSITIONS: ConnectedPosition[] = [{ originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top' }];

/**
 * Elements a click can usefully leave focus on. A focused element that matches none of these and is
 * only programmatically focusable (`tabindex="-1"`, e.g. a `<main>` used as a skip-link target) is
 * where a click on plain content puts focus; for the popup that counts as focus being lost.
 */
const INTERACTIVE =
  'a[href], area[href], button, input, select, textarea, summary, iframe, [contenteditable]:not([contenteditable="false"]), ' +
  '[role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="option"], ' +
  '[role="menuitem"], [role="gridcell"], [role="treeitem"], [role="slider"], [role="spinbutton"], [role="textbox"], [role="combobox"]';

/** Media query of `touchUi: 'auto'`. */
export const TOUCH_UI_QUERY = '(pointer: coarse) and (max-width: 640px)';

/** What a component with a popup supplies to {@link PopupController}. */
export interface PopupHost {
  /** The component's two-way `[(open)]` model. */
  readonly open: ModelSignal<boolean>;
  readonly opened: OutputEmitterRef<void>;
  readonly closed: OutputEmitterRef<void>;
  /** Whether the field accepts interaction (not disabled or read-only). */
  readonly interactive: Signal<boolean>;
  /** What opens the popup besides the toggle button and `Alt+ArrowDown`. */
  readonly openOn: Signal<MtrPopupOpenOn>;
  /** Whether the popup is a bottom sheet (`'auto'`: on small touch screens). */
  readonly touchUi: Signal<MtrTouchUi>;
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
  /** Moves focus into the open popup (its active cell or first control). */
  focusPopup(): void;
  /** Places the open popup next to the field again (the field moved). */
  reposition(): void;
}

/**
 * The popup behaviour shared by every picker: open/closed state, `[(open)]` routed through the same
 * checks as the toggle button, direction and anchor positions copied from the field, outside-click,
 * Escape, Alt+↓ / Alt+↑ handling and the `openOn` triggers (focus or click on the field). Create it in a field initializer (it registers effects).
 */
export class PopupController {
  /** The popup's actual state; only {@link open} and {@link close} change it. */
  readonly isOpen = signal(false);
  /**
   * Direction of the popup. It is rendered in the overlay container, outside the field's DOM, so it
   * copies the field's direction (read when it opens) instead of inheriting it.
   */
  readonly dir = signal<'ltr' | 'rtl'>('ltr');
  /** Whether the open popup is shown as a bottom sheet (`touchUi`, resolved when it opens). */
  readonly touch = signal(false);
  readonly positions = computed(() =>
    this.touch() ? TOUCH_POSITIONS : this.dir() === 'rtl' ? POPUP_POSITIONS_RTL : POPUP_POSITIONS,
  );

  /**
   * Whether focus should move into the popup once it is attached. `false` when it was opened by
   * focusing or clicking the field (`openOn`), so the user can keep typing.
   */
  focusOnAttach = true;
  /** Set while focus is returned to the field, so that focus does not reopen the popup. */
  private returningFocus = false;
  /**
   * Whether focus was last inside the popup (tracked while it is open). An outside click then drops
   * focus on `<body>`, so the field takes it back.
   */
  private focusWasInPopup = false;
  private trackedDocument: Document | null = null;
  private readonly onDocumentFocusin = (event: FocusEvent): void => {
    const target = event.target as Node;
    if (this.popupElement()?.contains(target)) {
      this.focusWasInPopup = true;
    } else if (this.host.anchor().contains(target)) {
      this.focusWasInPopup = false;
    }
    // Focus landing elsewhere is the outside click itself; onOutsideClick decides what it means.
  };
  /**
   * An element around the field scrolled (a dialog body, a side panel). The CDK overlay only follows
   * the page and `cdkScrollable` containers, so the popup would stay where the field was.
   */
  private readonly onDocumentScroll = (event: Event): void => {
    const target = event.target as Node;
    if (target !== this.trackedDocument && !this.touch() && target.contains(this.host.anchor())) {
      this.host.reposition();
    }
  };
  private readonly zone = inject(NgZone);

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
    inject(DestroyRef).onDestroy(() => this.stopTracking());
  }

  /** Opens the popup. `moveFocus` moves focus into it once attached (the toggle button, `Alt+↓`). */
  open(moveFocus = true): void {
    if (!this.host.interactive() || this.isOpen()) {
      return;
    }
    this.focusOnAttach = moveFocus;
    this.dir.set(directionOf(this.host.anchor()));
    this.touch.set(this.resolveTouch());
    this.host.beforeOpen?.();
    this.startTracking();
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
    this.stopTracking();
    this.host.open.set(false);
    this.host.afterClose?.();
    this.host.closed.emit();
    if (restoreFocus) {
      this.focusFieldQuietly();
    }
  }

  /** Moves focus to the field without letting `openOn: 'focus'` reopen the popup. */
  focusFieldQuietly(): void {
    this.returningFocus = true;
    try {
      this.host.restoreFocus();
    } finally {
      this.returningFocus = false;
    }
  }

  /** Focus landed on the field. */
  onFieldFocus(): void {
    if (this.host.openOn() === 'focus' && !this.returningFocus) {
      this.open(false);
    }
  }

  /** The field was clicked. */
  onFieldClick(): void {
    if (this.host.openOn() !== 'toggle') {
      this.open(false);
    }
  }

  /**
   * Focus left an element of the field (`focusout` on the field shell). When it moves to another part
   * of the page (not the popup, not the rest of the field) the popup closes, e.g. tabbing away from a
   * popup opened on focus.
   */
  onFieldFocusout(event: FocusEvent | undefined): void {
    const next = event?.relatedTarget as Node | null | undefined;
    if (!this.isOpen() || !next || this.host.anchor().contains(next)) {
      return;
    }
    const doc = this.host.anchor().ownerDocument;
    if (!doc.getElementById(this.host.popupId)?.contains(next)) {
      this.close();
    }
  }

  toggle(): void {
    if (this.isOpen()) {
      this.close();
    } else {
      this.open();
    }
  }

  /** The bottom sheet's backdrop was clicked. */
  onBackdropClick(): void {
    this.close();
  }

  /** The overlay detached for any reason (e.g. scrolled away). */
  onDetach(): void {
    this.close();
  }

  /**
   * A click outside the field and the popup closes it. When focus was in the popup and the click
   * left it nowhere (on `<body>`), it returns to the field, so keyboard and screen-reader users keep
   * their place; a click on something focusable keeps focus there. The bottom sheet never refocuses
   * the field, which would bring up the on-screen keyboard.
   */
  onOutsideClick(event: MouseEvent): void {
    if (this.host.anchor().contains(event.target as Node)) {
      return;
    }
    this.close(this.focusWasInPopup && !this.touch() && this.focusIsLost());
  }

  onOverlayKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' || (event.key === 'ArrowUp' && event.altKey)) {
      event.preventDefault();
      event.stopPropagation();
      this.close(true);
    }
  }

  /**
   * Popup keys pressed in the field: `Escape` and `Alt+↑` close an open popup, `Alt+↓` opens it (or
   * moves focus into it when it is already open).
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
      if (this.isOpen()) {
        this.host.focusPopup();
      } else {
        this.open();
      }
      return true;
    }
    if (event.key === 'ArrowUp' && event.altKey) {
      event.preventDefault();
      this.close(true);
      return true;
    }
    return false;
  }

  private resolveTouch(): boolean {
    const setting = this.host.touchUi();
    if (setting !== 'auto') {
      return setting;
    }
    const view = this.host.anchor().ownerDocument.defaultView;
    return typeof view?.matchMedia === 'function' && view.matchMedia(TOUCH_UI_QUERY).matches;
  }

  /** Whether keyboard focus is inside this popup (so closing it should return focus to the field). */
  private focusIsInPopup(): boolean {
    return !!this.popupElement()?.contains(this.host.anchor().ownerDocument.activeElement);
  }

  /**
   * Whether focus is nowhere useful: on `<body>`, on a non-interactive container that is only
   * programmatically focusable, or inside the popup that is about to go.
   */
  private focusIsLost(): boolean {
    const doc = this.host.anchor().ownerDocument;
    const active = doc.activeElement as HTMLElement | null;
    if (!active || active === doc.body || this.focusIsInPopup()) {
      return true;
    }
    return active.tabIndex < 0 && !active.matches(INTERACTIVE);
  }

  private popupElement(): HTMLElement | null {
    return this.host.anchor().ownerDocument.getElementById(this.host.popupId);
  }

  /** Listens for focus and scrolling around the open popup. */
  private startTracking(): void {
    this.stopTracking();
    this.focusWasInPopup = false;
    const doc = this.host.anchor().ownerDocument;
    this.trackedDocument = doc;
    doc.addEventListener('focusin', this.onDocumentFocusin, true);
    // Captured, because scroll events of elements do not bubble; outside the zone, because nothing Angular renders changes.
    this.zone.runOutsideAngular(() =>
      doc.addEventListener('scroll', this.onDocumentScroll, { capture: true, passive: true }),
    );
  }

  private stopTracking(): void {
    this.trackedDocument?.removeEventListener('focusin', this.onDocumentFocusin, true);
    this.trackedDocument?.removeEventListener('scroll', this.onDocumentScroll, true);
    this.trackedDocument = null;
  }
}
