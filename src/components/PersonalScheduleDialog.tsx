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
  const title = `Class schedule${term ? ` — ${term.season} ${term.year}` : ''}`;

  return (
    <Dialog title={title} closeLabel="Close schedule" returnFocusRef={returnFocusRef} fallbackFocusRef={fallbackFocusRef} onClose={onClose}>
      {loading ? <p role="status" className="py-4">Loading schedule...</p>
        : error ? <p role="alert" className="py-4 text-danger-fg [overflow-wrap:anywhere]">{error}</p>
        : !schedules.length ? <p className="py-4">No scheduled sessions in this term.</p> : (
          <ul role="list" aria-label="Scheduled sessions" className="divide-y divide-divider rounded-control border border-divider">
            {schedules.map(schedule => (
              <li key={schedule.id} className="space-y-1 px-3 py-3 text-label [overflow-wrap:anywhere]">
                <p className="font-semibold"><bdi>{schedule.class.name}</bdi></p>
                <p className="flex flex-wrap gap-x-2 text-ink-secondary tabular-nums">
                  <bdi>{schedule.display?.day_of_week ?? '—'}</bdi>
                  <bdi dir="ltr">{schedule.display?.start_time ?? '—'} – {schedule.display?.end_time ?? '—'}</bdi>
                </p>
              </li>
            ))}
          </ul>
        )}
      <div className="mt-4 flex justify-end">
        <Button onClick={onClose}>Close</Button>
      </div>
    </Dialog>
  );
}
