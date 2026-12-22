import { es } from 'date-fns/locale';
import { momentraLocaleFromDateFns } from '../../../date-fns/date-fns-date-adapter';
import { ES_LABELS, PT_LABELS, PT_VALIDATION_MESSAGES, createLocale } from './locale';

/** A new UI string in a minor version must not break apps that customise only some of them. */
describe('partial UI strings in createLocale', () => {
  it('keeps the bundled strings that are not overridden', () => {
    const locale = createLocale('pt-BR', { labels: { today: 'Agora' }, validationMessages: { required: 'Falta.' } });
    expect(locale.labels).toEqual({ ...PT_LABELS, today: 'Agora' });
    expect(locale.validationMessages).toEqual({ ...PT_VALIDATION_MESSAGES, required: 'Falta.' });
  });

  it('works the same through momentraLocaleFromDateFns', () => {
    const locale = momentraLocaleFromDateFns('es-ES', es, { labels: { today: 'Ahora' }, dateFormat: 'yyyy-MM-dd' });
    expect(locale.labels).toEqual({ ...ES_LABELS, today: 'Ahora' });
    expect(locale.dateFormat).toBe('yyyy-MM-dd');
    expect(locale.monthNames[0]).toBe('enero');
  });
});
