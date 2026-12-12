import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { defaultLanguage, isLanguage, languages, type Language } from './language.ts';
import { defaultNS, resources } from './resources.ts';

const languageStorageKey = 'academy.language';
const i18n = createInstance();

function readLanguage(): Language {
  if (typeof window === 'undefined') return defaultLanguage;
  try {
    const saved = window.localStorage.getItem(languageStorageKey);
    if (isLanguage(saved)) return saved;
  } catch {
    // The chosen language can still be used for this visit.
  }
  return defaultLanguage;
}

export function getLanguage(): Language {
  const active = i18n.resolvedLanguage ?? i18n.language;
  return isLanguage(active) ? active : defaultLanguage;
}

export function changeLanguage(language: Language) {
  return i18n.changeLanguage(language);
}

i18n.on('languageChanged', () => {
  const language = getLanguage();
  if (typeof document !== 'undefined') {
    document.documentElement.lang = language;
    document.documentElement.dir = i18n.dir(language);
  }
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(languageStorageKey, language);
  } catch {
    // Storage restrictions should not interrupt a language switch.
  }
});

export const i18nReady = i18n.use(initReactI18next).init({
  lng: readLanguage(),
  supportedLngs: languages,
  fallbackLng: defaultLanguage,
  resources,
  defaultNS,
  ns: Object.keys(resources.en),
  interpolation: { escapeValue: false },
});

export default i18n;
