export const languages = ['en', 'fa'] as const;
export type Language = (typeof languages)[number];
export const defaultLanguage: Language = 'en';
export const localeByLanguage: Record<Language, string> = {
  en: 'en-US-u-nu-latn',
  fa: 'fa-IR-u-nu-arabext',
};

export function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'fa';
}
