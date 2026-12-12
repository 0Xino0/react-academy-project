import i18n, { getLanguage } from './index.ts';
import { formatDate, formatTime, formatTimestamp, formatWeekday, isCalendarDate } from '../services/calendar.ts';
import { formatMoney, formatNumber } from './numbers.ts';

export const dateLabel = (value: unknown) => formatDate(value, getLanguage());
export const timeLabel = (value: unknown) => formatTime(value, getLanguage());
export const timestampLabel = (value: unknown) => formatTimestamp(value, getLanguage());
export const weekdayLabel = (value: unknown) => formatWeekday(value, getLanguage());
export const paymentDateLabel = (value: unknown) => isCalendarDate(value) ? dateLabel(value) : timestampLabel(value);

export const amountLabel = (value: string) => formatMoney(value, getLanguage());
export const numberLabel = (value: number | bigint) => formatNumber(value, getLanguage());
export const gradeLabel = (value: number) => formatNumber(value, getLanguage(), {
  useGrouping: false, maximumSignificantDigits: 21,
});

const seasonKeys = { spring: 'ui:spring', summer: 'ui:summer', fall: 'ui:fall', winter: 'ui:winter' } as const;
const levelKeys = { beginner: 'ui:beginner', intermediate: 'ui:intermediate', advanced: 'ui:advanced' } as const;
const roleKeys = { manager: 'ui:managerRole', teacher: 'ui:teacher', student: 'ui:studentRole' } as const;

type CodeKey = (typeof seasonKeys)[keyof typeof seasonKeys]
  | (typeof levelKeys)[keyof typeof levelKeys]
  | (typeof roleKeys)[keyof typeof roleKeys];

function labelForCode(keys: Readonly<Partial<Record<string, CodeKey>>>, value: string): string {
  const code = value.toLowerCase();
  const key = Object.prototype.hasOwnProperty.call(keys, code) ? keys[code] : undefined;
  return key ? i18n.t(key) : value;
}

export const seasonLabel = (value: string) => labelForCode(seasonKeys, value);
export const courseLevelLabel = (value: string) => labelForCode(levelKeys, value);
export const roleLabel = (value: string) => labelForCode(roleKeys, value);
export const isolateText = (value: string) => '\u2068' + value + '\u2069';

export function termLabel(term: { season: string; year: number; deleted_at?: string | null }, showArchived = false): string {
  const year = formatNumber(term.year, getLanguage(), { useGrouping: false });
  const label = i18n.t('ui:seasonAndYear', { season: seasonLabel(term.season), year });
  return showArchived && term.deleted_at ? i18n.t('ui:archivedTermLabel', { label }) : label;
}
