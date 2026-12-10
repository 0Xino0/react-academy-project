import type { CalendarField } from '../types/calendar.ts';
import { localeByLanguage, type Language } from '../i18n/language.ts';

const empty = '—';
const digits = '۰۱۲۳۴۵۶۷۸۹';
const persianDigits = (value: string) => value.replace(/[0-9]/g, digit => digits[Number(digit)]);
const dateFields = new Set(['start_date', 'end_date', 'startRegistration_Date', 'endRegistration_Date', 'payment_date']);
const timestampFields = new Set(['created_at', 'updated_at', 'deleted_at', 'cancelled_at', 'paid_at']);
const timeFields = new Set(['start_time', 'end_time']);
const weekdays: Record<string, string> = {
  saturday: 'شنبه', sunday: 'یکشنبه', monday: 'دوشنبه', tuesday: 'سه‌شنبه',
  wednesday: 'چهارشنبه', thursday: 'پنجشنبه', friday: 'جمعه',
};

function calendarFormatters(language: Language) {
  const locale = localeByLanguage[language];
  const options = { calendar: language === 'fa' ? 'persian' : 'gregory',
    year: 'numeric', month: '2-digit', day: '2-digit' } as const;
  return {
    date: new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }),
    timestamp: new Intl.DateTimeFormat(locale, { ...options, timeZone: 'Asia/Tehran',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
  };
}

const formatters = { en: calendarFormatters('en'), fa: calendarFormatters('fa') };

function parts(formatter: Intl.DateTimeFormat, date: Date, withTime = false): string {
  const values = Object.fromEntries(formatter.formatToParts(date).map(part => [part.type, part.value]));
  const formatted = `${values.year}/${values.month}/${values.day}`;
  return withTime ? `${formatted} ${values.hour}:${values.minute}` : formatted;
}

function parseCalendarDate(value: unknown): Date | undefined {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(`${value}T12:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() !== year
    || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) return;
  return date;
}

export function isCalendarDate(value: unknown): value is string {
  return parseCalendarDate(value) !== undefined;
}

export function formatDate(value: unknown, language: Language): string {
  const date = parseCalendarDate(value);
  return date ? parts(formatters[language].date, date) : empty;
}

export function formatTimestamp(value: unknown, language: Language): string {
  // A timestamp must identify an instant; a date or a timezone-less value is not one.
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T.+(?:Z|[+-]\d{2}:\d{2})$/.test(value)
    || !isCalendarDate(value.slice(0, 10))) return empty;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? parts(formatters[language].timestamp, date, true) : empty;
}

export function timeForInput(value: unknown): string {
  if (typeof value !== 'string') return '';
  const raw = value.trim();
  const standard = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(raw);
  if (standard) return `${standard[1]}:${standard[2]}${standard[3] && standard[3] !== '00' ? ':' + standard[3] : ''}`;
  const legacy = /^(0?[1-9]|1[0-2]):([0-5]\d) (AM|PM)$/i.exec(raw);
  if (!legacy) return '';
  const hour = Number(legacy[1]) % 12 + (legacy[3].toUpperCase() === 'PM' ? 12 : 0);
  return `${String(hour).padStart(2, '0')}:${legacy[2]}`;
}

export function formatTime(value: unknown, language: Language): string {
  const time = timeForInput(value);
  if (!time) return empty;
  return language === 'fa' ? persianDigits(time) : time;
}

export function formatWeekday(value: unknown, language: Language): string {
  if (typeof value !== 'string') return empty;
  const day = value.toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(weekdays, day)) return empty;
  return language === 'fa' ? weekdays[day] : day.charAt(0).toUpperCase() + day.slice(1);
}

export const persianDate = (value: unknown) => formatDate(value, 'fa');
export const persianTimestamp = (value: unknown) => formatTimestamp(value, 'fa');
export const persianTime = (value: unknown) => formatTime(value, 'fa');
export const persianWeekday = (value: unknown) => formatWeekday(value, 'fa');

export function withCalendarDisplay<T>(value: T): T {
  if (Array.isArray(value)) return value.map(item => withCalendarDisplay(item)) as T;
  if (typeof value !== 'object' || value === null) return value;
  const result: Record<string, unknown> = {};
  const display: Partial<Record<CalendarField, string>> = {};
  for (const [key, item] of Object.entries(value)) {
    if (key === 'display') continue;
    result[key] = withCalendarDisplay(item);
    if (dateFields.has(key)) display[key as CalendarField] = persianDate(item);
    else if (timestampFields.has(key)) display[key as CalendarField] = key === 'paid_at' && typeof item === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item)
      ? persianDate(item) : persianTimestamp(item);
    else if (timeFields.has(key)) display[key as CalendarField] = persianTime(item);
    else if (key === 'day_of_week') display.day_of_week = persianWeekday(item);
  }
  if (Object.keys(display).length) result.display = display;
  // Raw Gregorian/ISO fields remain available for edits and requests.
  return result as T;
}
