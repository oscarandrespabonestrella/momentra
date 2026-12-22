import { ApplicationConfig } from '@angular/core';
import { createLocale, provideMomentra } from '@momentra/angular';

/** A custom locale: Intl-derived names and formats and the bundled Portuguese strings, with two changes. */
export const PORTUGUESE = createLocale('pt-BR', {
  firstDayOfWeek: 0,
  labels: { done: 'OK' }, // the other labels stay as bundled
});

export const appConfig: ApplicationConfig = {
  providers: [
    provideMomentra({
      locale: 'pt-BR',
      locales: [PORTUGUESE],
      theme: 'auto',
      firstDayOfWeek: 1,
      dateFormat: 'dd/MM/yyyy',
      showTodayButton: true,
      closeOnSelect: true,
      validationMessages: { required: 'Campo obrigatório.' },
    }),
  ],
};
