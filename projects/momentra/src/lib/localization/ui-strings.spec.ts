import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CalendarComponent } from '../calendar/calendar/calendar.component';
import { provideMomentra, type MomentraConfig } from '../core/config/momentra-config';
import { MomentraSettings } from '../core/services/momentra-settings';
import { DateInputComponent } from '../inputs/date-input/date-input.component';
import { blur, createHost } from '../testing/test-helpers';
import { EN_LABELS, EN_VALIDATION_MESSAGES, type MomentraLabels, type MomentraValidationMessages } from './locale';

/** Apps add or correct languages with `provideMomentra({ uiStrings })`, keyed by language or full code. */

const all = <T extends object>(source: T, text: (key: string) => string): T =>
  Object.fromEntries(Object.keys(source).map((key) => [key, text(key)])) as T;
const JA_LABELS: MomentraLabels = { ...all(EN_LABELS, (k) => `ja:${k}`), today: '今日', previousMonth: '前の月' };
const JA_MESSAGES: MomentraValidationMessages = { ...all(EN_VALIDATION_MESSAGES, (k) => `ja:${k}`), required: '必須です。' };

function settingsWith(uiStrings: MomentraConfig['uiStrings']): MomentraSettings {
  TestBed.configureTestingModule({ providers: [provideMomentra({ uiStrings })] });
  return TestBed.inject(MomentraSettings);
}

describe('app-supplied UI strings (provideMomentra uiStrings)', () => {
  it('adds a language for every region of it', () => {
    const settings = settingsWith({ ja: { labels: JA_LABELS, validationMessages: JA_MESSAGES } });
    expect(settings.resolveLocale({ locale: 'ja-JP' }).labels.today).toBe('今日');
    expect(settings.resolveLocale({ locale: 'ja' }).labels.previousMonth).toBe('前の月');
    expect(settings.resolveLocale({ locale: 'ja-JP' }).validationMessages.required).toBe('必須です。');
  });

  it('prefers a full-code entry over the language entry', () => {
    const settings = settingsWith({ pt: { labels: { today: 'Hoje (pt)' } }, 'pt-PT': { labels: { today: 'Hoje (pt-PT)' } } });
    expect(settings.resolveLocale({ locale: 'pt-PT' }).labels.today).toBe('Hoje (pt-PT)');
    expect(settings.resolveLocale({ locale: 'pt-BR' }).labels.today).toBe('Hoje (pt)');
  });

  it('corrects single strings of a bundled pack, keeping the rest', () => {
    const settings = settingsWith({ fr: { labels: { today: 'Ajd.' }, validationMessages: { required: 'Requis.' } } });
    const fr = settings.resolveLocale({ locale: 'fr-FR' });
    expect(fr.labels.today).toBe('Ajd.');
    expect(fr.labels.previousMonth).toBe('Mois précédent');
    expect(fr.validationMessages.required).toBe('Requis.');
    expect(fr.validationMessages.mtrInvalidDate).toBe('Saisissez une date valide.');
  });

  it('applies to the built-in en-US and es-ES locales too', () => {
    const settings = settingsWith({ es: { labels: { today: 'Hoy mismo' } }, 'en-US': { labels: { clear: 'Reset' } } });
    expect(settings.resolveLocale({ locale: 'es-ES' }).labels.today).toBe('Hoy mismo');
    expect(settings.resolveLocale({ locale: 'en-US' }).labels.clear).toBe('Reset');
    expect(settings.resolveLocale({ locale: 'en-US' }).labels.today).toBe('Today');
  });

  it('does not warn for a fully supplied language, and names the missing strings of a partial one', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const settings = settingsWith({
        ja: { labels: JA_LABELS, validationMessages: JA_MESSAGES },
        nl: { labels: { today: 'Vandaag' } },
      });
      settings.resolveLocale({ locale: 'ja-JP' });
      expect(warn).not.toHaveBeenCalled();
      settings.resolveLocale({ locale: 'nl-NL' });
      settings.resolveLocale({ locale: 'nl-NL' });
      expect(warn).toHaveBeenCalledTimes(1);
      const message = String(warn.mock.calls[0][0]);
      expect(message).toContain('nl-NL');
      expect(message).toContain('previousMonth');
      expect(message).toContain('required');
      expect(message).not.toContain('today');
    } finally {
      warn.mockRestore();
    }
  });
});

@Component({
  imports: [CalendarComponent, DateInputComponent],
  template: `
    <mtr-calendar locale="ja-JP" [initialDate]="initial" />
    <mtr-date-input locale="ja-JP" ariaLabel="日付" required />
  `,
})
class JapaneseHost {
  initial = new Date(2026, 10, 28);
}

describe('components with an app-supplied language', () => {
  it('render its labels and validation messages', async () => {
    TestBed.configureTestingModule({
      providers: [provideMomentra({ uiStrings: { ja: { labels: JA_LABELS, validationMessages: JA_MESSAGES } } })],
    });
    const fixture = await createHost(JapaneseHost);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.mtr-today-btn')!.textContent!.trim()).toBe('今日');
    expect(el.querySelector('.mtr-nav')!.getAttribute('aria-label')).toBe('前の月');
    await blur(fixture, el.querySelector('mtr-date-input input')!);
    expect(el.querySelector('mtr-date-input [role="alert"]')!.textContent).toContain('必須です。');
  });
});
