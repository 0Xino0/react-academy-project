import en from './locales/en/common.json' with { type: 'json' };
import fa from './locales/fa/common.json' with { type: 'json' };

export const defaultNS = 'common';
export const resources = {
  en: { common: en },
  fa: { common: fa },
};
