import { TestBed } from '@angular/core/testing';
import { provideMomentra } from '../core/config/momentra-config';
import { MomentraSettings } from '../core/services/momentra-settings';
import { EN_US_LOCALE, createLocale } from './locale';

describe('Gregorian month names', () => {
  // Intl names the months of the region's own calendar; Momentra's years are Gregorian.
  it.each([
    ['fa-IR', 'نوامبر'],
    ['ps-AF', 'نومبر'],
    ['en-US-u-ca-persian', 'November'],
  ])('%s calls November by its Gregorian name', (code, november) => {
    const locale = createLocale(code);
    expect(locale.monthNames[10]).toBe(november);
    expect(new Set(locale.monthNames).size).toBe(12);
    expect(locale.monthNamesShort[10]).toBe(
      new Intl.DateTimeFormat(code, { calendar: 'gregory', month: 'short', timeZone: 'UTC' }).format(Date.UTC(2026, 10, 15)),
    );
  });
});

describe('locale codes that Intl rejects', () => {
  const warnings = (run: (settings: MomentraSettings) => void, config = {}) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      TestBed.configureTestingModule({ providers: [provideMomentra(config)] });
      run(TestBed.inject(MomentraSettings));
      return warn.mock.calls.map(([message]) => String(message));
    } finally {
      warn.mockRestore();
    }
  };

  it('reads an underscore as a hyphen', () => {
    expect(createLocale('en_US')).toEqual(createLocale('en-US'));
    expect(createLocale('pt_BR').code).toBe('pt-BR');
    expect(createLocale('pt_BR').monthNames[0]).toBe('janeiro');
  });

  it('falls back to English for an empty or malformed code', () => {
    for (const code of ['', ' ', 'not a locale', 'C']) {
      const locale = createLocale(code);
      expect(locale.monthNames, code).toEqual(EN_US_LOCALE.monthNames);
      expect(locale.dateFormat, code).toBe(EN_US_LOCALE.dateFormat);
    }
    expect(createLocale('', { dateFormat: 'dd/MM/yyyy' }).dateFormat).toBe('dd/MM/yyyy');
  });

  it('resolves the same locale whichever separator the app uses', () => {
    const custom = createLocale('pt-BR', { dateFormat: 'yyyy-MM-dd' });
    warnings((settings) => {
      expect(settings.resolveLocale({ locale: 'en_US' }).monthNames).toBe(EN_US_LOCALE.monthNames);
      expect(settings.resolveLocale({ locale: 'pt_BR' }).dateFormat).toBe('yyyy-MM-dd');
      expect(settings.resolveLocale({ locale: 'ja_JP' }).labels.today).toBe('今日');
    }, { locales: [custom], uiStrings: { 'ja-JP': { labels: { today: '今日' } } } });
  });

  it('treats an empty locale input as unset', () => {
    warnings((settings) => {
      expect(settings.resolveLocale({ locale: '' }).code).toBe('fr-FR');
    }, { locale: 'fr-FR' });
  });

  it('warns once, in dev mode, and uses the built-in English', () => {
    const messages = warnings((settings) => {
      expect(settings.resolveLocale({ locale: 'not a locale' }).monthNames).toEqual(EN_US_LOCALE.monthNames);
      settings.resolveLocale({ locale: 'not a locale' });
    });
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('"not a locale"');
  });

  it('does not throw when the global locale is empty', () => {
    warnings((settings) => {
      expect(settings.resolveLocale().dateFormat).toBe(EN_US_LOCALE.dateFormat);
    }, { locale: '' });
  });
});
