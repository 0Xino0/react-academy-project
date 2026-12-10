import { useTranslation } from 'react-i18next';
import { changeLanguage, getLanguage } from '../i18n';
import { isLanguage } from '../i18n/language';

export default function LanguageSwitch() {
  const { t } = useTranslation();

  return (
    <select
      aria-label={t('language.label')}
      className="academy-focus min-h-control rounded-control border border-control-border bg-surface px-2 font-academy text-label text-ink"
      value={getLanguage()}
      onChange={event => {
        const { value } = event.currentTarget;
        if (isLanguage(value)) void changeLanguage(value);
      }}
    >
      <option value="en" lang="en">English</option>
      <option value="fa" lang="fa">فارسی</option>
    </select>
  );
}
