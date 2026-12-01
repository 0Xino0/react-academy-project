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
  const cancellationPolicy = requiresSettlement === true ? 'Full settlement is required before cancellation.'
    : requiresSettlement === false ? 'The unpaid balance will be waived. Previous payments remain in your history.'
      : 'The academy cancellation policy will be checked before confirming.';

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
      toast.success('Enrollment cancelled.');
    }
  }

  return (
    <section aria-labelledby={headingId} className="space-y-4 rounded-panel border border-divider bg-surface p-4 sm:p-5">
      <h2 id={headingId} className="text-section-title">Enrolled classes</h2>

      {error && (
        <p role="alert" className="rounded-control border border-danger-border bg-danger-bg p-3 text-danger-fg [overflow-wrap:anywhere]">
          {error}
        </p>
      )}

      <div className="flex max-w-72 flex-col gap-1.5">
        <label htmlFor={termId} className="text-label">Term</label>
        <select
          id={termId}
          ref={termControl}
          className="academy-focus min-h-control w-full rounded-control border border-control-border bg-surface px-3 text-body text-ink disabled:bg-disabled-surface disabled:text-ink-muted"
          value={selectedTerm}
          disabled={loadingTerms || cancelling}
          onChange={event => controller.selectTerm(Number(event.target.value) || '')}
        >
          <option value="">Select Term</option>
          {terms.map(term => <option key={term.id} value={term.id}>{term.season} {term.year}</option>)}
        </select>
      </div>

      {loadingTerms && <p role="status" className="text-ink-secondary">Loading terms...</p>}
      {loadingClasses && !loadingTerms && <p role="status" className="py-4 text-center">Loading classes...</p>}
      {mayShowResult && !selectedTerm && (
        <p className="text-ink-secondary">{terms.length ? 'Select a term to view classes.' : 'No terms are available.'}</p>
      )}
      {hasResult && !classes.length && <p className="text-ink-secondary">No active enrollments in this term.</p>}
      {hasResult && classes.length > 0 && (
        <ul role="list" aria-label="Enrolled classes" className="divide-y divide-divider rounded-control border border-divider">
          {classes.map(row => (
            <li key={row.id} className="grid gap-3 px-3 py-3 [overflow-wrap:anywhere] lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center xl:grid-cols-[minmax(10rem,0.9fr)_minmax(0,2fr)_auto]">
              <h3 className="text-label font-semibold lg:col-span-2 xl:col-span-1"><bdi>{row.name}</bdi></h3>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-label tabular-nums sm:grid-cols-4">
                <div>
                  <dt className={detailLabel}>Teacher</dt>
                  <dd><bdi>{row.teacher ? `${row.teacher.user.first_name} ${row.teacher.user.last_name}` : 'Unavailable teacher'}</bdi></dd>
                </div>
                <div><dt className={detailLabel}>Tuition</dt><dd><bdi dir="ltr">${row.tuition_fee}</bdi></dd></div>
                <div><dt className={detailLabel}>Starts</dt><dd><bdi dir="ltr">{row.display?.start_date ?? '—'}</bdi></dd></div>
                <div><dt className={detailLabel}>Ends</dt><dd><bdi dir="ltr">{row.display?.end_date ?? '—'}</bdi></dd></div>
              </dl>
              <Button
                className="justify-self-start lg:justify-self-end"
                aria-label={`Cancel enrollment in ${row.name}`}
                onClick={event => {
                  cancellationTrigger.current = event.currentTarget;
                  controller.openCancellation(row.id);
                }}
              >
                Cancel enrollment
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
        <Calendar size={18} aria-hidden="true" /> View schedule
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
          title="Cancel enrollment"
          closeLabel="Close cancellation"
          busyMessage={cancelling ? 'Cancelling enrollment...' : undefined}
          returnFocusRef={cancellationTrigger}
          fallbackFocusRef={termControl}
          onClose={controller.closeCancellation}
        >
          <div className="space-y-4 [overflow-wrap:anywhere]">
            <p id={cancellationDetailsId} className="text-ink-secondary">
              Cancel enrollment in <bdi className="font-semibold text-ink">{selectedClass.name}</bdi>? Enrollment, payment and grade records will be retained.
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
              Keep enrollment
            </Button>
            <Button
              variant="destructive"
              disabled={cancelling}
              aria-describedby={`${cancellationDetailsId} ${policyId}`}
              onClick={() => void confirmCancellation()}
            >
              {cancelling ? 'Cancelling...' : 'Confirm cancellation'}
            </Button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
