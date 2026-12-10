import { moneyCents } from '../services/financeMoney.ts';
import { localeByLanguage, type Language } from './language.ts';

export function formatNumber(value: number | bigint, language: Language, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(localeByLanguage[language], options).format(value);
}

export function formatMoney(value: string, language: Language): string {
  const cents = moneyCents(value);
  const whole = new Intl.NumberFormat(localeByLanguage[language], { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fraction = formatNumber(cents % 100n, language, { minimumIntegerDigits: 2, useGrouping: false });
  return whole.formatToParts(cents / 100n).map(part => part.type === 'fraction' ? fraction : part.value).join('');
}
