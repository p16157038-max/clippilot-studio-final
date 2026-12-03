import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { UiLocale } from './locale';

export type { UiLocale } from './locale';

export const UI_LOCALE_KEY = 'clippilot.ui-language.v1';

/** Interface preferences never enter the authored project or export snapshot. */
export function readUiLocale(): UiLocale {
  try { return window.localStorage.getItem(UI_LOCALE_KEY) === 'en' ? 'en' : 'zh-TW'; }
  catch { return 'zh-TW'; }
}

type I18n = {
  locale: UiLocale;
  setLocale: (locale: UiLocale) => void;
  t: (traditionalChinese: string, english: string) => string;
};

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<UiLocale>(readUiLocale);
  const setLocale = useCallback((next: UiLocale) => {
    if (next === 'en' || next === 'zh-TW') setLocaleState(next);
  }, []);
  const t = useCallback((traditionalChinese: string, english: string) => locale === 'en' ? english : traditionalChinese, [locale]);

  useEffect(() => {
    document.documentElement.lang = locale === 'en' ? 'en' : 'zh-Hant';
    document.documentElement.dataset.uiLocale = locale;
    document.title = t('ClipPilot Studio · 商品影像創作工作室', 'ClipPilot Studio · Product Film Studio');
    document.querySelector('meta[name="description"]')?.setAttribute('content', t(
      'ClipPilot Studio — 從品牌知識到有故事的商品短片。具來源的腳本、可編輯分鏡與同版影片輸出。',
      'ClipPilot Studio — turn verified brand knowledge into product films. Plan your shoot, edit a bilingual storyboard, and export a complete video campaign.'
    ));
    try { window.localStorage.setItem(UI_LOCALE_KEY, locale); } catch { /* The preference still works for this session when storage is blocked. */ }
  }, [locale, t]);

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n requires I18nProvider');
  return value;
}
