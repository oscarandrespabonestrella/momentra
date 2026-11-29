// SSR and hydration smoke test for the built package (dist/momentra, run `npm run build` first).
//
// 1. Server-renders a page with every component through @angular/platform-server, with hydration
//    annotations on, and checks the markup came out.
// 2. Loads that HTML into jsdom and hydrates it with the browser platform, failing on any error or
//    hydration mismatch (NG05xx) Angular reports.
//
// The components are compiled at runtime (JIT), like the partial-compiled package in a consumer app.
import '@angular/compiler';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const root = fileURLToPath(new URL('..', import.meta.url));
const bundle = new URL('dist/momentra/fesm2022/momentra-angular.mjs', pathToFileURL(root));
if (!existsSync(bundle)) {
  console.error('dist/momentra is missing: run `npm run build` first.');
  process.exit(1);
}

const { Component, ErrorHandler, provideZonelessChangeDetection } = await import('@angular/core');
const { provideClientHydration, withNoHttpTransferCache } = await import('@angular/platform-browser');
const momentra = await import(bundle.href);

const TEMPLATE = `
  <mtr-date-input ariaLabel="Date input" [value]="day" />
  <mtr-date-picker ariaLabel="Date picker" [value]="day" touchUi="auto" openOn="focus" />
  <mtr-date-picker ariaLabel="Month picker" selectionView="month" [value]="day" />
  <mtr-time-picker ariaLabel="Time picker" [value]="day" />
  <mtr-datetime-input ariaLabel="Date-time input" [value]="day" />
  <mtr-datetime-picker ariaLabel="Date-time picker" [value]="day" />
  <label for="stay">Stay</label>
  <mtr-date-range-picker inputId="stay" [value]="range" touchUi="auto" />
  <mtr-calendar ariaLabel="Calendar" [value]="day" />
  <mtr-month-picker ariaLabel="Months" />
  <mtr-year-picker ariaLabel="Years" />
  <mtr-decade-picker ariaLabel="Decades" />
  <mtr-multiview-calendar ariaLabel="Multiview" mode="range" [value]="[range.start, range.end]" />
  <mtr-infinite-calendar ariaLabel="Infinite" [value]="day" />
`;
const SELECTORS = [...new Set([...TEMPLATE.matchAll(/<(mtr-[a-z-]+)/g)].map((m) => m[1]))];

function rootComponent() {
  class Root {
    day = new Date(2026, 10, 28, 14, 35);
    range = { start: new Date(2026, 10, 20), end: new Date(2026, 10, 28) };
  }
  return Component({
    selector: 'app-root',
    imports: [
      momentra.DateInputComponent,
      momentra.DatePickerComponent,
      momentra.TimePickerComponent,
      momentra.DateTimeInputComponent,
      momentra.DateTimePickerComponent,
      momentra.DateRangePickerComponent,
      momentra.CalendarComponent,
      momentra.MonthPickerComponent,
      momentra.YearPickerComponent,
      momentra.DecadePickerComponent,
      momentra.MultiviewCalendarComponent,
      momentra.InfiniteCalendarComponent,
    ],
    template: TEMPLATE,
  })(Root);
}

/** Collects what Angular reports through ErrorHandler and console.error / console.warn. */
function collector(label) {
  const problems = [];
  const handler = { provide: ErrorHandler, useValue: { handleError: (e) => problems.push(`${label}: ${e?.stack ?? e}`) } };
  return { problems, handler };
}

function captureConsole(problems, label) {
  const original = { error: console.error, warn: console.warn };
  console.error = (...args) => problems.push(`${label} console.error: ${args.join(' ')}`);
  console.warn = (...args) => problems.push(`${label} console.warn: ${args.join(' ')}`);
  return () => Object.assign(console, original);
}

const failures = [];

// ---------------------------------------------------------------- 1. server render
const { renderApplication, provideServerRendering } = await import('@angular/platform-server');
const { bootstrapApplication } = await import('@angular/platform-browser');
const server = collector('server');
const restoreServerConsole = captureConsole(server.problems, 'server');
let html;
try {
  html = await renderApplication(
    (context) =>
      bootstrapApplication(
        rootComponent(),
        {
          providers: [
            provideZonelessChangeDetection(),
            provideServerRendering(),
            provideClientHydration(withNoHttpTransferCache()),
            momentra.provideMomentra({ locale: 'en-US' }),
            server.handler,
          ],
        },
        context,
      ),
    { document: '<!doctype html><html><head></head><body><app-root></app-root></body></html>', url: 'http://localhost/', allowedHosts: ['localhost'] },
  );
} catch (e) {
  failures.push(`server render threw: ${e?.stack ?? e}`);
} finally {
  restoreServerConsole();
}
failures.push(...server.problems);

if (html) {
  for (const selector of SELECTORS) {
    if (!html.includes(`<${selector}`)) {
      failures.push(`server HTML has no <${selector}>`);
    }
  }
  if (!html.includes('ngh=')) {
    failures.push('server HTML has no hydration annotations (ngh)');
  }
  if (!html.includes('value="11/28/2026"')) {
    failures.push('server HTML does not show the date input value 11/28/2026');
  }
}

// ---------------------------------------------------------------- 2. hydrate in jsdom
if (html) {
  const dom = new JSDOM(html, { url: 'http://localhost/', pretendToBeVisual: true });
  const { window } = dom;
  // jsdom implements no scrolling; every browser has Element.scrollTo (used by mtr-infinite-calendar).
  window.Element.prototype.scrollTo ??= function scrollTo() {};
  const globals = ['window', 'document', 'navigator', 'Node', 'Element', 'HTMLElement', 'Event', 'KeyboardEvent', 'MouseEvent', 'FocusEvent', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'MutationObserver'];
  const saved = Object.fromEntries(globals.map((g) => [g, Object.getOwnPropertyDescriptor(globalThis, g)]));
  for (const g of globals) {
    const value = g === 'window' ? window : window[g];
    Object.defineProperty(globalThis, g, { value: typeof value === 'function' && g !== 'window' && !/^[A-Z]/.test(g) ? value.bind(window) : value, configurable: true, writable: true });
  }
  const client = collector('client');
  const restoreClientConsole = captureConsole(client.problems, 'client');
  try {
    const app = await bootstrapApplication(rootComponent(), {
      providers: [
        provideZonelessChangeDetection(),
        provideClientHydration(withNoHttpTransferCache()),
        momentra.provideMomentra({ locale: 'en-US' }),
        client.handler,
      ],
    });
    await app.whenStable();
    const doc = window.document;
    const hydrated = doc.querySelectorAll('[ngh]').length;
    const input = doc.querySelector('mtr-date-input input');
    if (input?.value !== '11/28/2026') {
      failures.push(`hydrated date input shows "${input?.value}", expected 11/28/2026`);
    }
    if (doc.querySelectorAll('mtr-date-input').length !== 1) {
      failures.push('hydration duplicated or lost <mtr-date-input> (client render instead of hydration?)');
    }
    console.log(`Hydrated ${SELECTORS.length} components (${hydrated} annotated nodes left after cleanup).`);
    app.destroy();
  } catch (e) {
    failures.push(`client hydration threw: ${e?.stack ?? e}`);
  } finally {
    restoreClientConsole();
    for (const [g, descriptor] of Object.entries(saved)) {
      if (descriptor) {
        Object.defineProperty(globalThis, g, descriptor);
      } else {
        delete globalThis[g];
      }
    }
    window.close();
  }
  failures.push(...client.problems.filter((p) => !/Angular is running in development mode/.test(p)));
}

if (failures.length) {
  console.error(`SSR smoke test failed:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`SSR smoke test passed: ${SELECTORS.length} components rendered on the server and hydrated.`);
