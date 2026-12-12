import { termLabel, timeLabel, weekdayLabel } from '../i18n/presentation';
import i18n from '../i18n/index.ts';
import type { RefObject } from 'react';
import type { ApiSchedule } from '../types/Schedule';
import type { Term } from '../types/Terms';
import Button from './ui/Button';
import Dialog from './ui/Dialog';

interface Props {
  open: boolean;
  term?: Term;
  loading: boolean;
  error: string | null;
  schedules: ApiSchedule[];
  returnFocusRef: RefObject<HTMLElement>;
  fallbackFocusRef: RefObject<HTMLElement>;
  onClose(): void;
}

export default function PersonalScheduleDialog({
  open, term, loading, error, schedules, returnFocusRef, fallbackFocusRef, onClose,
}: Props) {
  if (!open) return null;
  const title = term ? i18n.t('scheduling:classScheduleForTerm', { term: termLabel(term) }) : i18n.t('ui:classSchedule');

  return (
    <Dialog title={title} closeLabel={i18n.t('scheduling:closeSchedule')} returnFocusRef={returnFocusRef} fallbackFocusRef={fallbackFocusRef} onClose={onClose}>
      {loading ? <p role="status" className="py-4">{i18n.t('scheduling:loadingSchedule')}</p>
        : error ? <p role="alert" className="py-4 text-danger-fg [overflow-wrap:anywhere]">{error}</p>
        : !schedules.length ? <p className="py-4">{i18n.t('scheduling:noScheduledSessionsInThisTerm')}</p> : (
          <ul role="list" aria-label={i18n.t('scheduling:scheduledSessions')} className="divide-y divide-divider rounded-control border border-divider">
            {schedules.map(schedule => (
              <li key={schedule.id} className="space-y-1 px-3 py-3 text-label [overflow-wrap:anywhere]">
                <p className="font-semibold"><bdi>{schedule.class.name}</bdi></p>
                <p className="flex flex-wrap gap-x-2 text-ink-secondary tabular-nums">
                  <bdi>{weekdayLabel(schedule.day_of_week)}</bdi>
                  <bdi dir="ltr">{timeLabel(schedule.start_time)} – {timeLabel(schedule.end_time)}</bdi>
                </p>
              </li>
            ))}
          </ul>
        )}
      <div className="mt-4 flex justify-end">
        <Button onClick={onClose}>{i18n.t('ui:close')}</Button>
      </div>
    </Dialog>
  );
}
