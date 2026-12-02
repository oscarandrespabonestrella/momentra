import { Directive, booleanAttribute, computed, input } from '@angular/core';
import type { CalendarCell } from '../../core/utils/calendar-engine';

/**
 * The day (or month / year / decade) button of a calendar grid: classes, roving tabindex and ARIA
 * state, shared by `mtr-calendar`, `mtr-multiview-calendar` and `mtr-infinite-calendar` so the
 * semantics of a cell are defined once. The content (label or cell template) stays in each grid.
 *
 * ```html
 * <button [mtrCalendarCell]="cell" [cellPressed]="announced" (click)="pick(cell)">{{ cell.label }}</button>
 * ```
 */
@Directive({
  selector: 'button[mtrCalendarCell]',
  host: {
    type: 'button',
    // The focused element must be the gridcell itself: NVDA only switches to focus mode (so the arrow
    // keys reach the grid) when focus lands on a gridcell, not on a button inside one.
    role: 'gridcell',
    class: 'mtr-cell',
    '[class.mtr-selected]': 'cell().selected',
    '[class.mtr-today]': 'cell().today',
    '[class.mtr-outside]': 'cell().outside',
    '[class.mtr-disabled]': 'cell().disabled',
    '[class.mtr-in-range]': 'cell().inRange',
    '[class.mtr-range-start]': 'cell().rangeStart',
    '[class.mtr-range-end]': 'cell().rangeEnd',
    '[attr.tabindex]': 'cell().active ? 0 : -1',
    '[attr.aria-label]': 'cellName() ?? cell().ariaLabel',
    '[attr.aria-selected]': 'pressed()',
    '[attr.aria-current]': "cell().today ? 'date' : null",
    '[attr.aria-disabled]': 'ariaDisabled()',
  },
})
export class MtrCalendarCell {
  readonly cell = input.required<CalendarCell<unknown>>({ alias: 'mtrCalendarCell' });
  /**
   * Selection state announced to assistive technology (`aria-selected`). Defaults to `cell.selected`;
   * range grids pass the committed range here while `cell.selected` drives the visual style.
   */
  readonly cellPressed = input<boolean | undefined>(undefined);
  /** Accessible name. Defaults to `cell.ariaLabel`. */
  readonly cellName = input<string | undefined>(undefined);
  /** The whole control is disabled: every cell reports `aria-disabled`. */
  readonly cellControlDisabled = input(false, { transform: booleanAttribute });

  protected readonly pressed = computed(() => this.cellPressed() ?? this.cell().selected);
  protected readonly ariaDisabled = computed(() => (this.cell().disabled || this.cellControlDisabled() ? true : null));
}

/**
 * The `<td>` around a calendar cell. When it holds a cell button, the button is the gridcell and the
 * `<td>` is presentational. Pass `null` for empty cells (days of other months that a grid leaves
 * blank): the `<td>` is then an empty gridcell, so every row keeps its seven cells.
 */
@Directive({
  selector: 'td[mtrGridcell]',
  host: {
    '[attr.role]': "mtrGridcell() === null ? 'gridcell' : 'none'",
  },
})
export class MtrGridcell {
  readonly mtrGridcell = input<boolean | null>(null);
}
