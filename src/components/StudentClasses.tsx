import { amountLabel, dateLabel, isolateText, termLabel } from '../i18n/presentation';
import i18n from '../i18n/index.ts';
import { useEffect, useId, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';
import toast from 'react-hot-toast';
import { getTerms, getClassesForStudent, getSchedulesForStudent, cancelRegistration, getCancellationPolicy } from '../services/api';
import { usePersonalClasses } from '../hooks/usePersonalClasses';
import PersonalScheduleDialog from './PersonalScheduleDialog';
import Button from './ui/Button';
import Dialog from './ui/Dialog';

const studentApi = { getTerms, getClasses: getClassesForStudent, getSchedules: getSchedulesForStudent, cancelRegistration };
const detailLabel = 'text-meta text-ink-secondary';

export default function StudentClasses() {
  const [requiresSettlement, setRequiresSettlement] = useState<boolean | null>(null);
  const { state, controller } = usePersonalClasses(studentApi);
  const { ownerId, selectedTerm, terms, classes, loadingTerms, loadingClasses, selectedClass, isScheduleModalOpen, cancelling } = state;
  const error = state.termsError || state.classesError;
  const headingId = useId();
  const termId = useId();
  const cancellationDetailsId = useId();
  const policyId = useId();
  const termControl = useRef<HTMLSelectElement>(null);
  const scheduleTrigger = useRef<HTMLButtonElement>(null);
  const cancellationTrigger = useRef<HTMLButtonElement | null>(null);
  const mayShowResult = !loadingTerms && !loadingClasses && !error;
  const hasResult = mayShowResult && selectedTerm !== '';
  const cancellationPolicy = requiresSettlement === true ? i18n.t('enrollment:fullSettlementIsRequiredBeforeCancellation')
    : requiresSettlement === false ? i18n.t('enrollment:theUnpaidBalanceWillBeWaivedPreviousPayments')
      : i18n.t('enrollment:theAcademyCancellationPolicyWillBeCheckedBefore');

  useEffect(() => {
    let active = true;
    setRequiresSettlement(null);
    getCancellationPolicy().then(response => {
      if (active) setRequiresSettlement(response.policy.cancellation_requires_settlement);
    }).catch(() => {});
    return () => { active = false; };
  }, [ownerId]);

  async function confirmCancellation() {
    if (!selectedClass || cancelling) return;
    await controller.confirmCancellation();
    const result = controller.getSnapshot();
    if (!result.selectedClass && !result.classes.some(row => row.id === selectedClass.id)) {
      toast.success(i18n.t('enrollment:enrollmentCancelled'));
    }
  }

  return (
    <section aria-labelledby={headingId} className="space-y-4 rounded-panel border border-divider bg-surface p-4 sm:p-5">
      <h2 id={headingId} className="text-section-title">{i18n.t('enrollment:enrolledClasses')}</h2>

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
          disabled={loadingTerms || cancelling}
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
      {hasResult && !classes.length && <p className="text-ink-secondary">{i18n.t('enrollment:noActiveEnrollmentsInThisTerm')}</p>}
      {hasResult && classes.length > 0 && (
        <ul role="list" aria-label={i18n.t('enrollment:enrolledClasses')} className="divide-y divide-divider rounded-control border border-divider">
          {classes.map(row => (
            <li key={row.id} className="grid gap-3 px-3 py-3 [overflow-wrap:anywhere] lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center xl:grid-cols-[minmax(10rem,0.9fr)_minmax(0,2fr)_auto]">
              <h3 className="text-label font-semibold lg:col-span-2 xl:col-span-1"><bdi>{row.name}</bdi></h3>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-label tabular-nums sm:grid-cols-4">
                <div>
                  <dt className={detailLabel}>{i18n.t('ui:teacher')}</dt>
                  <dd><bdi>{row.teacher ? `${row.teacher.user.first_name} ${row.teacher.user.last_name}` : i18n.t('ui:unavailableTeacher')}</bdi></dd>
                </div>
                <div><dt className={detailLabel}>{i18n.t('enrollment:tuition')}</dt><dd><bdi dir="ltr">${amountLabel(row.tuition_fee)}</bdi></dd></div>
                <div><dt className={detailLabel}>{i18n.t('ui:starts')}</dt><dd><bdi dir="ltr">{dateLabel(row.start_date)}</bdi></dd></div>
                <div><dt className={detailLabel}>{i18n.t('ui:ends')}</dt><dd><bdi dir="ltr">{dateLabel(row.end_date)}</bdi></dd></div>
              </dl>
              <Button
                className="justify-self-start lg:justify-self-end"
                aria-label={i18n.t('enrollment:cancelNamedEnrollment', { name: row.name })}
                onClick={event => {
                  cancellationTrigger.current = event.currentTarget;
                  controller.openCancellation(row.id);
                }}
              >
                {i18n.t('enrollment:cancelEnrollment')}
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Button
        ref={scheduleTrigger}
        onClick={() => void controller.openSchedule()}
        disabled={!selectedTerm || isScheduleModalOpen || !!selectedClass}
      >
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

      {selectedClass && (
        <Dialog
          title={i18n.t('enrollment:cancelEnrollment')}
          closeLabel={i18n.t('enrollment:closeCancellation')}
          busyMessage={cancelling ? i18n.t('enrollment:cancellingEnrollment') : undefined}
          returnFocusRef={cancellationTrigger}
          fallbackFocusRef={termControl}
          onClose={controller.closeCancellation}
        >
          <div className="space-y-4 [overflow-wrap:anywhere]">
            <p id={cancellationDetailsId} className="text-ink-secondary">
              {i18n.t('enrollment:cancelEnrollmentWarning', { name: isolateText(selectedClass.name) })}
            </p>
            <p id={policyId} className={`rounded-control border p-3 ${requiresSettlement === true
              ? 'border-warning-border bg-warning-bg text-warning-fg' : 'border-info-border bg-info-bg text-info-fg'}`}>
              {cancellationPolicy}
            </p>
            {state.cancellationError && (
              <p role="alert" className="rounded-control border border-danger-border bg-danger-bg p-3 text-danger-fg">
                {state.cancellationError}
              </p>
            )}
          </div>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button data-dialog-initial-focus disabled={cancelling} onClick={controller.closeCancellation}>
              {i18n.t('enrollment:keepEnrollment')}
            </Button>
            <Button
              variant="destructive"
              disabled={cancelling}
              aria-describedby={`${cancellationDetailsId} ${policyId}`}
              onClick={() => void confirmCancellation()}
            >
              {cancelling ? i18n.t('enrollment:cancelling') : i18n.t('enrollment:confirmCancellation')}
            </Button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
