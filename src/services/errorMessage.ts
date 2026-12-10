import axios, { AxiosHeaders, type AxiosError } from 'axios';
import i18n, { getLanguage } from '../i18n/index.ts';
import { isLanguage } from '../i18n/language.ts';

export function staleErrorMessage(error: AxiosError): string | undefined {
  const requestLanguage = AxiosHeaders.from(error.config?.headers).get('Accept-Language');
  const headers = error.response?.headers;
  const responseLanguage = headers instanceof AxiosHeaders
    ? headers.get('Content-Language') : headers?.['content-language'] ?? headers?.['Content-Language'];
  const language = isLanguage(responseLanguage) ? responseLanguage : requestLanguage;
  if (isLanguage(language) && language !== getLanguage()) return i18n.t('errors.requestFailed');
}

export function errorMessage(error: unknown, fallback = i18n.t('errors.requestFailed')): string {
  if (!axios.isAxiosError<{ message?: unknown; errors?: unknown }>(error)) {
    return error instanceof Error ? error.message : fallback;
  }
  const staleMessage = staleErrorMessage(error);
  if (staleMessage) return staleMessage;

  const data = error.response?.data;
  const fields = data?.errors && typeof data.errors === 'object'
    ? Object.values(data.errors).flat().filter((message): message is string => typeof message === 'string' && message.trim() !== '')
    : [];
  if (fields.length) return fields.join(' ');
  return typeof data?.message === 'string' && data.message.trim() ? data.message : fallback;
}
