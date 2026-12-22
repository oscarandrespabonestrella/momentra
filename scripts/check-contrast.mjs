#!/usr/bin/env node
/**
 * Computes WCAG 2.x contrast ratios for the default light and dark palettes, read from
 * projects/momentra/src/lib/theming/_tokens.scss. Run: `npm run check:contrast`.
 * Text needs >= 4.5:1 (AA); UI components and focus indicators need >= 3:1.
 */
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../projects/momentra/src/lib/theming/_tokens.scss', import.meta.url), 'utf8');

/** The `--_mtr-<name>: var(--mtr-<name>, <default>)` defaults of a token mixin. */
function palette(mixin) {
  const body = source.match(new RegExp(`@mixin ${mixin} \\{([^}]*)\\}`))?.[1];
  if (!body) {
    throw new Error(`No "@mixin ${mixin}" in _tokens.scss`);
  }
  const tokens = Object.fromEntries(
    [...body.matchAll(/--_mtr-([\w-]+):\s*var\(--mtr-[\w-]+,\s*(#[0-9a-f]{6})\)/gi)].map(([, name, color]) => [name, color]),
  );
  return (name) => {
    if (!tokens[name]) {
      throw new Error(`Token "${name}" of ${mixin} is missing or not a #rrggbb colour`);
    }
    return tokens[name];
  };
}

const channel = (v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const TEXT = 4.5;
const NON_TEXT = 3;
/** What is drawn, its colour token, the token behind it, and the minimum ratio. */
const CHECKS = [
  ['text', 'text', 'surface', TEXT],
  ['text on hover', 'text', 'surface-hover', TEXT],
  ['text of a read-only field', 'text', 'surface-alt', TEXT],
  ['placeholder, icons, month titles', 'text-muted', 'surface', TEXT],
  ['placeholder of a read-only field, month rail, tabs', 'text-muted', 'surface-alt', TEXT],
  ['tab and icon on hover', 'text-muted', 'surface-hover', TEXT],
  ['weekday headers, days of other months', 'text-subtle', 'surface', TEXT],
  ['preset heading', 'text-subtle', 'surface-alt', TEXT],
  ['days in a range', 'range-text', 'range', TEXT],
  ['selected day, primary button', 'primary-contrast', 'primary', TEXT],
  ['Today button', 'primary-text', 'surface', TEXT],
  ['Today button on hover', 'primary-text', 'surface-hover', TEXT],
  ['active preset, selected time, toggle icon', 'primary-text', 'primary-soft', TEXT],
  ['Now button in the footer', 'primary-text', 'surface-alt', TEXT],
  ['error message', 'danger', 'surface', TEXT],
  ['field border', 'border-strong', 'surface', NON_TEXT],
  ['border of a read-only field', 'border-strong', 'surface-alt', NON_TEXT],
  ['border of an invalid field', 'danger', 'surface-alt', NON_TEXT],
  ['border of a focused field', 'primary', 'surface', NON_TEXT],
  ['focus outline', 'focus-ring', 'surface', NON_TEXT],
  ['focus outline in the footer, presets and tabs', 'focus-ring', 'surface-alt', NON_TEXT],
  ['focus outline next to days in a range', 'focus-ring', 'range', NON_TEXT],
  ['focus outline on the toggle button', 'focus-ring', 'primary-soft', NON_TEXT],
  ['dot that marks today', 'today', 'surface', NON_TEXT],
  ['dot that marks today in a range', 'today', 'range', NON_TEXT],
];

let failed = 0;
for (const theme of ['light', 'dark']) {
  console.log(`\n${theme} theme`);
  const color = palette(`${theme}-tokens`);
  for (const [label, front, back, min] of CHECKS) {
    const r = ratio(color(front), color(back));
    const ok = r >= min;
    if (!ok) failed++;
    console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${r.toFixed(2)}:1 (need ${min}:1)  ${label}: ${front} ${color(front)} on ${back} ${color(back)}`);
  }
}
if (failed) {
  console.error(`\n${failed} contrast check(s) failed.`);
  process.exit(1);
}
console.log('\nAll contrast checks passed.');
