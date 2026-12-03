import { ChevronDown, Languages } from 'lucide-react';
import { useI18n, type UiLocale } from '../lib/i18n';

export default function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();
  return <label className="language-switcher">
    <Languages size={16} className="language-icon" aria-hidden="true" />
    <span className="sr-only">{t('介面語言', 'Interface language')}</span>
    <select aria-label={t('介面語言', 'Interface language')} value={locale} onChange={event => setLocale(event.target.value as UiLocale)}>
      <option value="zh-TW" lang="zh-Hant">繁體中文</option>
      <option value="en" lang="en">English</option>
    </select>
    <ChevronDown size={13} className="language-chevron" aria-hidden="true" />
  </label>;
}
