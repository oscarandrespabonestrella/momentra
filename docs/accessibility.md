# Accessibility

Accessibility is built into the components rather than added on top. This page lists what is implemented and what has and has not been verified.

## Verification status

- **Automated**: the test suite runs [axe-core](https://github.com/dequelabs/axe-core) over every component at rest, with validation errors, with each popup open, and in the month/year/decade views, and asserts keyboard and focus behaviour (`projects/momentra/src/lib/testing/a11y.spec.ts` and the per-component specs). axe found and we fixed one real problem during development (`role="alert"` on a list).
- **Contrast of the default palette**: `npm run check:contrast` reads the default light and dark palettes from `theming/_tokens.scss` and computes WCAG 2.x ratios for the pairs the components use (text ≥ 4.5:1; field borders, focus outlines and the today dot ≥ 3:1). All pass. Browser tests also measure the rendered field border and focus outline in both themes (`e2e/visual-accessibility.spec.ts`). Custom palettes are yours to check.
- **Real browsers**: Playwright tests (`e2e/`) run keyboard, focus, popup and layout checks, and axe with `color-contrast` (which the jsdom tests disable, as jsdom has no rendering), in Chromium, Firefox and WebKit.
- **NVDA, automated**: a scripted run in Chrome and Firefox found four problems, fixed in 1.0.0-beta.1.
- **Not verified**: no person has tested the components with a screen reader, and JAWS, VoiceOver and TalkBack have not been tried at all. Treat the markup as following the WAI-ARIA Authoring Practices patterns, not as certified.

## Labelling

Every control needs an accessible name. Use one of:

```html
<label for="due">Due date</label>
<mtr-date-picker inputId="due" />

<mtr-date-picker ariaLabel="Due date" />
<mtr-date-picker ariaLabelledby="heading-id" />
```

The range picker exposes a `group` named "Date range" (or your `ariaLabel`) containing inputs named "Start date" and "End date" (localized). Your own label is kept in both names: with `<label for="stay">Stay dates</label>` + `inputId="stay"`, or with `ariaLabelledby`, the inputs are named "Stay dates Start date" and "Stay dates End date" (via `aria-labelledby`; a `<label for>` without an `id` is given a generated one).

## Patterns used

| Piece | Semantics |
| --- | --- |
| Text input of a picker | A plain text field (as in the WAI-ARIA APG "Date Picker Dialog" pattern; not a combobox, because `↑`/`↓` edit the date or time under the caret instead of opening the popup), `aria-keyshortcuts="Alt+ArrowDown"`, `aria-invalid`, `aria-describedby` → error region |
| Toggle button | `<button>` with a localized label, `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls` (only while open); the popup semantics live here, not on the text field |
| Popup | `role="dialog"`, `aria-modal="true"`, labelled; `cdkTrapFocus` keeps Tab inside |
| Calendar grid | `<table role="grid">` named by its title; `<th scope="col" abbr>` weekday headers with the full name as label; each day is a `<button role="gridcell">` (its `<td>` is `role="none"`) with a full-date label ("Monday, November 23, 2026"), `aria-selected` for the selection, `aria-current="date"` for today, `aria-disabled` for unavailable days. Focus lands on the gridcell itself, so screen readers such as NVDA switch to focus mode and the arrow keys reach the grid |
| Range selection (`mtr-date-range-picker`) | In both popup months, every day of the committed range is `aria-selected`; the ends are named "…, Start date" / "…, End date"; the hover/focus preview is visual only. The popup's live footer says "Select the end date" while choosing, then the range and its length ("Nov 18 – Dec 3, 2026 · 16 days"). `mtr-multiview-calendar` exposes its `single`, `multiple` and `range` selections the same way (`aria-selected`, start/end names, preview visual only); `mtr-infinite-calendar` sets `aria-selected` on the selected day. |
| Calendar header | Previous/next buttons with specific labels ("Previous month", "Next decade", …), `aria-disabled` at `min` / `max` so they keep focus; the title is a button announcing the view change (`aria-live="polite"`) |
| Time lists | `role="listbox"` per column (named Hours, Minutes, …) with `role="option"`, `aria-selected`, `aria-disabled`; roving `tabindex` |
| Validation messages | `role="alert"` region linked with `aria-describedby`, shown after the control is touched (including `markAllAsTouched()`); `aria-invalid` also reflects validators attached to the form control. In the range picker, only the end that is wrong is `aria-invalid` and linked to the message; both are when the error is about the range (order, length) |
| Range hint | `aria-live="polite"` region announcing "Select the end date" |

## Keyboard

| Where | Keys |
| --- | --- |
| Field | `Alt+↓` opens the popup (or moves focus into it when it is open) · `Esc` or `Alt+↑` closes it · `↑`/`↓` step the value (in the range picker, the date of that input) · `Enter` normalizes the text · `Tab` moves on |
| Calendar | `←` `→` previous/next day (mirrored in RTL: `←` is the next day) · `↑` `↓` previous/next week · `PageUp`/`PageDown` previous/next month (`Shift`: year) · `Home`/`End` start/end of the week · `Enter`/`Space` select · `Ctrl+↑` coarser view |
| Month / year / decade views | arrows move by 1 and by a row, `PageUp`/`PageDown` by the next unit, `Home`/`End` start/end of the period |
| Time lists | `↑` `↓` change and select · `Home`/`End` first/last · `←` `→` between lists (mirrored in RTL) · `Tab` leaves the lists |
| Popup | `Esc` or `Alt+↑` closes and returns focus to the input; `Tab`/`Shift+Tab` cycle inside |

## Focus management

- Opening the popup moves focus to the active day (or the first time list); the calendar has exactly one tab stop.
- Closing with `Esc` or after a selection returns focus to the input. In the range picker, that is the input the user was last in (start or end).
- Clicking outside closes the popup. If focus was inside the popup and the click lands on plain content (focus would fall to `<body>`, or to a container such as `<main tabindex="-1">`), focus returns to the input instead, so keyboard and screen-reader users keep their place. If the click lands on something focusable (another field, a button), focus stays there. When focus was in the input rather than the popup, or the popup is a bottom sheet (`touchUi`), the click does not move focus. On touch screens, refocusing would bring up the on-screen keyboard.
- The control is marked touched when the popup closes or the field blurs without a popup open, so focus moving *into* the popup does not trigger validation messages.
- Focus rings use `:focus-visible` with a 2px outline in `--mtr-focus-ring`, which forced-colors mode keeps.
- Programmatic scrolling in `mtr-infinite-calendar` is instant under `prefers-reduced-motion: reduce`.

## Known gaps

No screen-reader testing by a person (the selection and range semantics above follow the ARIA spec but have not been confirmed with JAWS, VoiceOver or TalkBack); the AM/PM and hour lists are `listbox`es whose selection follows focus, which some screen readers announce verbosely.
