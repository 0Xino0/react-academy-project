import { dateLabel, numberLabel, termLabel } from '../i18n/presentation';
import i18n from '../i18n/index.ts';
import { Calendar } from 'lucide-react';
import { useId, useRef } from 'react';
import { getTerms, getClassesForTeacher, getSchedulesForTeacher } from '../services/api';
import { usePersonalClasses } from '../hooks/usePersonalClasses';
import PersonalScheduleDialog from './PersonalScheduleDialog';
import Button from './ui/Button';

const teacherApi = { getTerms, getClasses: getClassesForTeacher, getSchedules: getSchedulesForTeacher };

export default function TeacherClasses() {
  const { state, controller } = usePersonalClasses(teacherApi);
  const { selectedTerm, terms, classes, loadingTerms, loadingClasses, isScheduleModalOpen } = state;
  const error = state.termsError || state.classesError;
  const headingId = useId();
  const termId = useId();
  const termControl = useRef<HTMLSelectElement>(null);
  const scheduleTrigger = useRef<HTMLButtonElement>(null);
  const mayShowResult = !loadingTerms && !loadingClasses && !error;
  const hasResult = mayShowResult && selectedTerm !== '';

  return (
    <section aria-labelledby={headingId} className="space-y-4 rounded-panel border border-divider bg-surface p-4 sm:p-5">
      <h2 id={headingId} className="text-section-title">{i18n.t('enrollment:assignedClasses')}</h2>

      {error && (
        <p role="alert" className="rounded-control border border-danger-border bg-danger-bg p-3 text-danger-fg [overflow-wrap:anywhere]">
          {error}
        </p>
      )}

      <div className="flex max-w-72 flex-col gap-1.5">
        <label htmlFor={termId} className="text-label">{i18n.t('ui:term')}</label>
        <select
          id={termId}
          ref={termControl}
          className="academy-focus min-h-control w-full rounded-control border border-control-border bg-surface px-3 text-body text-ink disabled:bg-disabled-surface disabled:text-ink-muted"
          value={selectedTerm}
          disabled={loadingTerms}
          onChange={event => controller.selectTerm(Number(event.target.value) || '')}
        >
          <option value="">{i18n.t('enrollment:selectTerm')}</option>
          {terms.map(term => <option key={term.id} value={term.id}>{termLabel(term)}</option>)}
        </select>
      </div>

      {loadingTerms && <p role="status" className="text-ink-secondary">{i18n.t('ui:loadingTerms')}</p>}
      {loadingClasses && !loadingTerms && <p role="status" className="py-4 text-center">{i18n.t('ui:loadingClasses')}</p>}
      {mayShowResult && !selectedTerm && (
        <p className="text-ink-secondary">{terms.length ? i18n.t('ui:selectATermToViewClasses') : i18n.t('ui:noTermsAreAvailable')}</p>
      )}
      {hasResult && !classes.length && <p className="text-ink-secondary">{i18n.t('enrollment:noAssignedClassesInThisTerm')}</p>}
      {hasResult && classes.length > 0 && (
        <ul role="list" aria-label={i18n.t('enrollment:assignedClasses')} className="divide-y divide-divider rounded-control border border-divider">
          {classes.map(row => (
            <li key={row.id} className="grid gap-2 px-3 py-3 [overflow-wrap:anywhere] md:grid-cols-[minmax(0,1fr)_minmax(16rem,1.25fr)] md:items-center">
              <h3 className="text-label font-semibold"><bdi>{row.name}</bdi></h3>
              <dl className="grid grid-cols-2 gap-2 text-label tabular-nums sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                <div><dt className="text-meta text-ink-secondary">{i18n.t('ui:starts')}</dt><dd><bdi dir="ltr">{dateLabel(row.start_date)}</bdi></dd></div>
                <div><dt className="text-meta text-ink-secondary">{i18n.t('ui:ends')}</dt><dd><bdi dir="ltr">{dateLabel(row.end_date)}</bdi></dd></div>
                <div><dt className="text-meta text-ink-secondary">{i18n.t('ui:capacity')}</dt><dd>{numberLabel(row.capacity)}</dd></div>
              </dl>
            </li>
          ))}
        </ul>
      )}

      <Button ref={scheduleTrigger} onClick={() => void controller.openSchedule()} disabled={!selectedTerm || isScheduleModalOpen}>
        <Calendar size={18} aria-hidden="true" /> {i18n.t('enrollment:viewSchedule')}
      </Button>

      <PersonalScheduleDialog
        open={isScheduleModalOpen}
        returnFocusRef={scheduleTrigger}
        fallbackFocusRef={termControl}
        term={terms.find(term => term.id === selectedTerm)}
        loading={state.loadingSchedules}
        error={state.schedulesError}
        schedules={state.schedules}
        onClose={controller.closeSchedule}
      />
    </section>
  );
}
