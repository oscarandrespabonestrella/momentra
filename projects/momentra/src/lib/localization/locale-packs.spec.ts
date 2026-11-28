import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CalendarComponent } from '../calendar/calendar/calendar.component';
import { NativeDateAdapter } from '../core/adapters/native-date-adapter';
import { MomentraSettings } from '../core/services/momentra-settings';
import { createHost } from '../testing/test-helpers';
import {
  DE_LABELS,
  DE_VALIDATION_MESSAGES,
  EN_LABELS,
  EN_US_LOCALE,
  EN_VALIDATION_MESSAGES,
  ES_LABELS,
  ES_VALIDATION_MESSAGES,
  FR_LABELS,
  FR_VALIDATION_MESSAGES,
  IT_LABELS,
  IT_VALIDATION_MESSAGES,
  PT_LABELS,
  PT_VALIDATION_MESSAGES,
  createLocale,
  hasUiStrings,
} from './locale';

const adapter = new NativeDateAdapter();
const nov28 = new Date(2026, 10, 28);

describe('bundled UI strings', () => {
  it('picks the pack by language, whatever the region', () => {
    expect(createLocale('fr-FR').labels).toBe(FR_LABELS);
    expect(createLocale('fr-CA').labels).toBe(FR_LABELS);
    expect(createLocale('de-AT').labels).toBe(DE_LABELS);
    expect(createLocale('it-IT').labels).toBe(IT_LABELS);
    expect(createLocale('pt-BR').labels).toBe(PT_LABELS);
    expect(createLocale('pt-PT').labels).toBe(PT_LABELS);
    expect(createLocale('es-MX').labels).toBe(ES_LABELS);
    expect(createLocale('en-GB').labels).toBe(EN_LABELS);
    expect(createLocale('fr-FR').validationMessages).toBe(FR_VALIDATION_MESSAGES);
    expect(createLocale('de-DE').labels.today).toBe('Heute');
    expect(createLocale('it-IT').labels.today).toBe('Oggi');
    expect(createLocale('pt-BR').labels.today).toBe('Hoje');
  });

  it('falls back to English for languages without a pack, and reports it', () => {
    expect(createLocale('ja-JP').labels).toBe(EN_LABELS);
    expect(hasUiStrings('ja-JP')).toBe(false);
    expect(hasUiStrings('fr-CA')).toBe(true);
    expect(hasUiStrings('en-AU')).toBe(true);
  });

  it('lets explicit overrides win over the pack', () => {
    const labels = { ...FR_LABELS, today: 'Ajd' };
    expect(createLocale('fr-FR', { labels }).labels.today).toBe('Ajd');
  });

  const packs = {
    es: [ES_LABELS, ES_VALIDATION_MESSAGES],
    fr: [FR_LABELS, FR_VALIDATION_MESSAGES],
    de: [DE_LABELS, DE_VALIDATION_MESSAGES],
    it: [IT_LABELS, IT_VALIDATION_MESSAGES],
    pt: [PT_LABELS, PT_VALIDATION_MESSAGES],
  } as const;
  const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

  for (const [language, [labels, messages]] of Object.entries(packs)) {
    it(`${language}: has every string, non-empty, with the same placeholders as English`, () => {
      for (const [english, translated] of [
        [EN_LABELS, labels],
        [EN_VALIDATION_MESSAGES, messages],
      ] as const) {
        expect(Object.keys(translated).sort()).toEqual(Object.keys(english).sort());
        for (const [key, text] of Object.entries(english)) {
          const value = (translated as unknown as Record<string, string>)[key];
          expect(value.trim(), `${language}.${key}`).not.toBe('');
          expect(placeholders(value), `${language}.${key}`).toEqual(placeholders(text));
        }
      }
    });
  }
});

describe('Intl word order for long dates and calendar titles', () => {
  const intl = (code: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(`${code}-u-ca-gregory-nu-latn`, { ...options, timeZone: 'UTC' }).format(Date.UTC(2026, 10, 28));

  // Languages whose long month name is the same standalone and inside a date (no genitive form).
  for (const code of ['en-GB', 'de-DE', 'fr-FR', 'es-ES', 'it-IT', 'pt-BR', 'nl-NL', 'ja-JP', 'ko-KR', 'zh-CN']) {
    it(`${code}: matches Intl`, () => {
      const locale = createLocale(code);
      expect(adapter.format(nov28, locale.longDateFormat, locale)).toBe(
        intl(code, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
      );
      expect(adapter.formatMonthYear(nov28, locale)).toBe(intl(code, { month: 'long', year: 'numeric' }));
    });
  }

  it('keeps the built-in en-US patterns', () => {
    expect(EN_US_LOCALE.longDateFormat).toBe('EEEE, MMMM d, yyyy');
    expect(EN_US_LOCALE.monthYearFormat).toBe('MMMM yyyy');
  });

  it('produces valid patterns for every locale it is given', () => {
    for (const code of ['ru-RU', 'pl-PL', 'ar-EG', 'he-IL', 'th-TH', 'hi-IN', 'xx-invalid']) {
      const locale = createLocale(code);
      expect(() => adapter.format(nov28, locale.longDateFormat, locale), code).not.toThrow();
      expect(() => adapter.formatMonthYear(nov28, locale), code).not.toThrow();
    }
  });
});

describe('English fallback warning', () => {
  it('warns once per locale in dev mode when UI strings fall back to English', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const settings = TestBed.inject(MomentraSettings);
      settings.resolveLocale({ locale: 'ja-JP' });
      settings.resolveLocale({ locale: 'ja-JP' });
      settings.resolveLocale({ locale: 'fr-FR' });
      settings.resolveLocale({ locale: 'en-GB' });
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0][0])).toContain('ja-JP');
    } finally {
      warn.mockRestore();
    }
  });
});

@Component({
  imports: [CalendarComponent],
  template: `<mtr-calendar locale="fr-FR" [initialDate]="initial" />`,
})
class FrenchHost {
  initial = nov28;
}

describe('a French calendar', () => {
  it('renders French UI strings and a French title', async () => {
    const fixture = await createHost(FrenchHost);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.mtr-today-btn')!.textContent!.trim()).toBe('Aujourd’hui');
    expect(el.querySelector('.mtr-nav')!.getAttribute('aria-label')).toBe('Mois précédent');
    expect(el.querySelector('.mtr-title')!.textContent!.trim()).toBe('novembre 2026');
    const day = Array.from(el.querySelectorAll('button.mtr-cell:not(.mtr-outside)')).find(
      (b) => b.textContent!.trim() === '28',
    )!;
    expect(day.getAttribute('aria-label')).toBe('samedi 28 novembre 2026');
  });
});
