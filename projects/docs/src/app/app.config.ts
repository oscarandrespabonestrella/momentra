import type { ApplicationConfig } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideMomentra, ES_ES_LOCALE } from '@momentra/angular';
import { routes } from './routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ anchorScrolling: 'enabled' })),
    // ponytail: ES locale registered globally so pages can switch by code; theme is per-demo.
    provideMomentra({ locales: [ES_ES_LOCALE] }),
  ],
};
