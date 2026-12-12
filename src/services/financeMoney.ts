import i18n from '../i18n/index.ts';
// API amounts are canonical decimal strings. Never round financial values through Number.
export function moneyCents(value: unknown): bigint {
  if (typeof value !== 'string' || !/^(0|[1-9]\d*)\.\d{2}$/.test(value)) throw new Error(i18n.t('finance:invalidMonetaryAmount'));
  return BigInt(value.replace('.', ''));
}

export function normalizePaymentAmount(value: string): string {
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(value)) throw new Error(i18n.t('finance:enterAPositivePaymentAmountWithAtMost'));
  const [whole, fraction = ''] = value.split('.');
  const result = `${BigInt(whole)}.${fraction.padEnd(2, '0')}`;
  if (moneyCents(result) === 0n) throw new Error(i18n.t('finance:enterAPositivePaymentAmountWithAtMost'));
  return result;
}
