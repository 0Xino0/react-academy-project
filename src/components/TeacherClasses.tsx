import { Calendar } from 'lucide-react';
import { useId, useRef } from 'react';
import { getTerms, getClassesForTeacher, getSchedulesForTeacher } from '../services/api';
import { usePersonalClasses } from '../hooks/usePersonalClasses';
import PersonalScheduleDialog from './PersonalScheduleDialog';
import Button from './ui/Button';

const teacherApi = { getTerms, getClasses: getClassesForTeacher, getSchedules: getSchedulesForTeacher };

export default function TeacherClasses({ home = false }: { home?: boolean } = {}) {
  const { state, controller } = usePersonalClasses(teacherApi);
  const { selectedTerm, terms, classes, loadingTerms, isScheduleModalOpen } = state;
  const loading = state.loadingClasses;
  const error = state.termsError || state.classesError;
  const termId = useId();
  const termControl = useRef<HTMLSelectElement>(null);
  const scheduleTrigger = useRef<HTMLButtonElement>(null);
  const scheduleDisabled = !selectedTerm || isScheduleModalOpen;
  const openSchedule = () => void controller.openSchedule();
  const mayShowResult = !loading && (!home || !loadingTerms);
  const awaitingSelection = mayShowResult && !selectedTerm && (!home || !error);
  const hasResult = mayShowResult && !!selectedTerm && !error;
  const headingCell = 'px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider';
  const cell = 'px-6 py-4 whitespace-nowrap text-sm text-gray-500';

  return (
    <div className="space-y-6">
      <div className={home ? 'space-y-4 rounded-panel border border-divider bg-surface p-4 sm:p-5' : undefined}>
        <h2 className={home ? 'text-section-title' : 'text-lg font-semibold text-gray-900 mb-4'}>{home ? 'Assigned classes' : 'Teacher Classes'}</h2>
        
        {error && (
          <div role="alert" className={home ? 'rounded-control border border-danger-border bg-danger-bg p-3 text-danger-fg [overflow-wrap:anywhere]' : 'mb-4 p-4 text-sm text-red-700 bg-red-100 rounded-lg'}>
            {error}
          </div>
        )}

        <div className={home ? 'flex max-w-72 flex-col gap-1.5' : 'mb-4'}>
          {home && <label htmlFor={termId} className="text-label">Term</label>}
          <select
            id={termId}
            ref={termControl}
            className={home ? 'academy-focus min-h-control w-full rounded-control border border-control-border bg-surface px-3 text-body text-ink disabled:bg-disabled-surface disabled:text-ink-muted'
              : 'mt-1 block w-48 rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500'}
            value={selectedTerm}
            aria-label={home ? undefined : 'Term'}
            disabled={loadingTerms}
            onChange={(e) => controller.selectTerm(Number(e.target.value) || '')}
          >
            <option value="">Select Term</option>
            {terms.map(term => (
              <option key={term.id} value={term.id}>
                {term.season} {term.year}
              </option>
            ))}
          </select>
        </div>

        {loadingTerms && <p role="status" className={home ? 'text-ink-secondary' : 'py-4'}>Loading terms...</p>}
        {loading && (!home || !loadingTerms) && <div role="status" className="text-center py-4">Loading classes...</div>}
        {awaitingSelection && (
          <p className={home ? 'text-ink-secondary' : undefined}>{home && !terms.length ? 'No terms are available.' : 'Select a term to view classes.'}</p>
        )}
        {hasResult && !classes.length && <p className={home ? 'text-ink-secondary' : undefined}>No assigned classes in this term.</p>}
        {hasResult && classes.length > 0 && (home ? (
            <ul aria-label="Assigned classes" className="divide-y divide-divider rounded-control border border-divider">
              {classes.map(row => (
                <li key={row.id} className="grid gap-2 px-3 py-3 [overflow-wrap:anywhere] md:grid-cols-[minmax(0,1fr)_minmax(16rem,1.25fr)] md:items-center">
                  <h3 className="text-label font-semibold"><bdi>{row.name}</bdi></h3>
                  <dl className="grid grid-cols-2 gap-2 text-label tabular-nums sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                    <div><dt className="text-meta text-ink-secondary">Starts</dt><dd><bdi dir="ltr">{row.display?.start_date ?? '—'}</bdi></dd></div>
                    <div><dt className="text-meta text-ink-secondary">Ends</dt><dd><bdi dir="ltr">{row.display?.end_date ?? '—'}</bdi></dd></div>
                    <div><dt className="text-meta text-ink-secondary">Capacity</dt><dd>{row.capacity}</dd></div>
                  </dl>
                </li>
              ))}
            </ul>
          ) : (
          <div className="bg-white shadow-sm rounded-lg overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className={headingCell}>
                    Class Name
                  </th>
                  <th scope="col" className={headingCell}>
                    Start Date
                  </th>
                  <th scope="col" className={headingCell}>
                    End Date
                  </th>
                  <th scope="col" className={headingCell}>
                    Capacity
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {classes.map((class_) => (
                  <tr key={class_.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {class_.name}
                    </td>
                    <td className={cell}>
                      {class_.display?.start_date ?? '—'}
                    </td>
                    <td className={cell}>
                      {class_.display?.end_date ?? '—'}
                    </td>
                    <td className={cell}>
                      {class_.capacity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

        {home ? <Button ref={scheduleTrigger} onClick={openSchedule} disabled={scheduleDisabled}>
          <Calendar size={18} aria-hidden="true" /> View schedule
        </Button> : <button
          onClick={openSchedule}
          disabled={scheduleDisabled}
          className="mt-4 inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
        >
          <Calendar className="w-4 h-4 mr-2" />
          Schedule
        </button>}
      </div>

      <PersonalScheduleDialog open={isScheduleModalOpen}
        focus={home ? { trigger: scheduleTrigger, fallback: termControl } : undefined}
        term={terms.find(term => term.id === selectedTerm)} loading={state.loadingSchedules}
        error={state.schedulesError} schedules={state.schedules} onClose={controller.closeSchedule} />
    </div>
  );
}
