import type { ConnectedPosition } from '@angular/cdk/overlay';

/**
 * Text direction support. Components read the direction from the DOM (the nearest `dir`
 * attribute, else the computed CSS `direction`), so `dir="rtl"` on `<html>`, a container or the
 * component itself all work, as does the CDK `Dir` directive, which sets the same attribute.
 */

/** Whether `element` is laid out right-to-left. */
export function isRtl(element: Element): boolean {
  const dir = element.closest('[dir]')?.getAttribute('dir')?.toLowerCase();
  if (dir === 'rtl' || dir === 'ltr') {
    return dir === 'rtl';
  }
  return element.ownerDocument.defaultView?.getComputedStyle(element).direction === 'rtl';
}

/** The text direction of `element`, for a `dir` attribute. */
export function directionOf(element: Element): 'ltr' | 'rtl' {
  return isRtl(element) ? 'rtl' : 'ltr';
}

/**
 * Maps a physical arrow key to its logical meaning: in RTL, ArrowLeft means "forward" (next day,
 * next list) and ArrowRight means "back", so the two are swapped. Other keys are unchanged.
 */
export function logicalArrowKey(key: string, rtl: boolean): string {
  if (!rtl) {
    return key;
  }
  return key === 'ArrowLeft' ? 'ArrowRight' : key === 'ArrowRight' ? 'ArrowLeft' : key;
}

const MIRRORED_X = { start: 'end', end: 'start', center: 'center' } as const;

/**
 * Mirrors overlay positions horizontally. The CDK overlay resolves `start`/`end` against its own
 * direction (LTR unless a `Dir` directive is used), so an RTL field passes mirrored positions to
 * keep its popup aligned with the field's right (start) edge.
 */
export function mirrorPositions(positions: readonly ConnectedPosition[]): ConnectedPosition[] {
  return positions.map((p) => ({
    ...p,
    originX: MIRRORED_X[p.originX],
    overlayX: MIRRORED_X[p.overlayX],
    offsetX: p.offsetX != null ? -p.offsetX : p.offsetX,
  }));
}
