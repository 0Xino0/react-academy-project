import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import Button from './ui/Button';
import { getTerms, getClassesForStudent, getGradesOfStudent } from '../services/api';
import { gradeError } from '../services/grades';
import type { Term } from '../types/Terms';
import type { ApiGrade } from '../types/Grades';
import type { ClassForStudent } from '../types/classes';

const selectClass = 'academy-focus min-h-control w-full min-w-0 rounded-control border border-control-border bg-surface px-3 text-body text-ink disabled:bg-disabled-surface disabled:text-ink-muted';
const gradeNumber = new Intl.NumberFormat('fa-IR', { useGrouping: false, maximumSignificantDigits: 21 });

type GradeResult = { phase: 'idle' | 'loading' }
  | { phase: 'ready'; record: ApiGrade | null }
  | { phase: 'error'; message: string };

export default function StudentGrades() {
  const headingId = useId();
  const [terms, setTerms] = useState<Term[]>([]);
  const [termId, setTermId] = useState(0);
  const [classes, setClasses] = useState<ClassForStudent[]>([]);
  const [classId, setClassId] = useState(0);
  const [loadingTerms, setLoadingTerms] = useState(true);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [classesError, setClassesError] = useState<string | null>(null);
  const [result, setResult] = useState<GradeResult>({ phase: 'idle' });
  const [classLabelClipped, setClassLabelClipped] = useState(false);
  const classRequest = useRef(0);
  const gradeRequest = useRef(0);
  const classSelectRef = useRef<HTMLSelectElement>(null);
  const classLabelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    getTerms(true).then(response => {
      if (!active) return;
      const firstTerm = response.terms[0]?.id ?? 0;
      setTerms(response.terms);
      setTermId(firstTerm);
      setLoadingClasses(firstTerm !== 0);
    }).catch(error => {
      if (active) setTermsError(gradeError(error));
    }).finally(() => {
      if (active) setLoadingTerms(false);
    });
    return () => { active = false; gradeRequest.current += 1; };
  }, []);

  useEffect(() => {
    if (!termId) return;
    const current = ++classRequest.current;
    getClassesForStudent(termId, true).then(response => {
      if (current !== classRequest.current) return;
      setClasses(response.classes);
      setClassId(response.classes[0]?.id ?? 0);
    }).catch(error => {
      if (current === classRequest.current) setClassesError(gradeError(error));
    }).finally(() => {
      if (current === classRequest.current) setLoadingClasses(false);
    });
    return () => { classRequest.current += 1; };
  }, [termId]);

  function chooseClass(nextClass: number) {
    gradeRequest.current += 1;
    setClassId(nextClass);
    setResult({ phase: 'idle' });
  }

  function chooseTerm(nextTerm: number) {
    if (nextTerm === termId) return;
    classRequest.current += 1;
    setTermId(nextTerm);
    setClasses([]);
    setClassesError(null);
    setLoadingClasses(nextTerm !== 0);
    chooseClass(0);
  }

  async function showGrade() {
    if (!classId || loadingClasses || result.phase === 'loading') return;
    const current = ++gradeRequest.current;
    setResult({ phase: 'loading' });
    try {
      const response = await getGradesOfStudent(classId);
      if (current === gradeRequest.current) setResult({ phase: 'ready', record: response.grade });
    } catch (error) {
      if (current === gradeRequest.current) setResult({ phase: 'error', message: gradeError(error) });
    }
  }

  const selectedClass = classes.find(row => row.id === classId);
  const selectedClassLabel = selectedClass && (selectedClass.name + (selectedClass.deleted_at ? ' (archived)' : ''));

  useLayoutEffect(() => {
    const select = classSelectRef.current;
    const label = classLabelRef.current;
    if (!select || !label) {
      setClassLabelClipped(false);
      return;
    }

    const measure = () => {
      const style = getComputedStyle(select);
      // The native select reserves space for its arrow inside the control.
      const arrowWidth = parseFloat(style.fontSize) * 1.5;
      const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      setClassLabelClipped(label.getBoundingClientRect().width > select.clientWidth - padding - arrowWidth);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(select);
    observer.observe(label);
    return () => observer.disconnect();
  }, [selectedClassLabel]);

  const cancelled = selectedClass && selectedClass.registrations.length > 0
    && selectedClass.registrations.every(row => row.cancelled_at !== null);
  const error = termsError || classesError || (result.phase === 'error' ? result.message : null);
  const record = result.phase === 'ready' ? result.record : null;
  const loadingGrade = result.phase === 'loading';
  const missingGrade = result.phase === 'ready' && result.record === null;
  const dateDisplay = record?.class.display;
  const gradeText = record ? gradeNumber.format(record.grade) : '';
  const teacher = record?.class.teacher?.user;

  let status = '';
  if (loadingTerms) status = 'Loading terms...';
  else if (loadingClasses) status = 'Loading classes...';
  else if (loadingGrade) status = 'Loading grade...';
  else if (missingGrade) status = 'A grade has not been recorded yet.';
  else if (!error && !terms.length) status = 'No terms are available.';
  else if (!error && !termId) status = 'Select a term to view enrollment history.';
  else if (!error && !classes.length) status = 'No enrollment history in this term.';

  return (
    <section aria-labelledby={headingId} className="space-y-4 rounded-panel border border-divider bg-surface p-4 sm:p-5">
      <h2 id={headingId} className="text-section-title">Student grades</h2>

      <form className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto]" onSubmit={event => {
        event.preventDefault();
        void showGrade();
      }}>
        <label className="grid min-w-0 gap-1.5 text-label">
          Term
          <select className={selectClass} value={termId || ''} disabled={loadingTerms} onChange={event => chooseTerm(Number(event.target.value))}>
            <option value="">Select term</option>
            {terms.map(term => <option key={term.id} value={term.id}>{term.season} {term.year}{term.deleted_at ? ' (archived)' : ''}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1.5 text-label">
          Class
          <span className="relative min-w-0">
            <select ref={classSelectRef} className={selectClass} value={classId || ''} disabled={!termId || loadingClasses} onChange={event => chooseClass(Number(event.target.value))}>
              <option value="">Select class</option>
              {classes.map(row => <option key={row.id} value={row.id}>{row.name}{row.deleted_at ? ' (archived)' : ''}</option>)}
            </select>
            {selectedClassLabel && (
              <span aria-hidden="true" className="pointer-events-none invisible absolute inset-0 overflow-hidden text-body">
                <bdi ref={classLabelRef} className="inline-block whitespace-pre">{selectedClassLabel}</bdi>
              </span>
            )}
          </span>
        </label>
        {selectedClassLabel && classLabelClipped && (
          <p aria-hidden="true" className="text-label text-ink-secondary [overflow-wrap:anywhere] sm:order-last sm:col-span-3">
            Selected class
            <bdi dir="auto" className="mt-1 block font-semibold text-ink">{selectedClassLabel}</bdi>
          </p>
        )}
        <Button type="submit" variant="primary" disabled={!classId || loadingClasses || loadingGrade}>
          {loadingGrade ? 'Loading grade...' : 'Show grade'}
        </Button>
      </form>

      {(selectedClass?.deleted_at || cancelled) && (
        <div className="space-y-1 rounded-control border border-info-border bg-info-bg px-3 py-2 text-label text-info-fg">
          {selectedClass?.deleted_at && <p>This class is archived.</p>}
          {cancelled && <p>This enrollment was cancelled. Its recorded grade is retained.</p>}
        </div>
      )}
      {error && <p role="alert" className="rounded-control border border-danger-border bg-danger-bg p-3 text-danger-fg [overflow-wrap:anywhere]">{error}</p>}
      <p role="status" className={status ? 'rounded-control border border-divider bg-surface-subtle p-4 text-ink-secondary' : 'sr-only'}>
        {record ? <>Recorded grade <bdi dir="ltr" lang="fa">{gradeText}</bdi></> : status}
      </p>

      {record && (
        <article className="rounded-control border border-divider bg-surface-subtle p-4 [overflow-wrap:anywhere] sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1 basis-44">
              <p className="text-meta text-ink-secondary">Class</p>
              <h3 className="mt-1 text-section-title"><bdi>{record.class.name}</bdi></h3>
            </div>
            <dl className="min-w-0 max-w-full sm:max-w-[45%]">
              <dt className="text-meta text-ink-secondary">Recorded grade</dt>
              <dd className="mt-1 text-page-title text-primary tabular-nums"><bdi dir="ltr" lang="fa">{gradeText}</bdi></dd>
            </dl>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-divider pt-4 text-label sm:grid-cols-3">
            <div className="col-span-2 sm:col-span-1"><dt className="text-meta text-ink-secondary">Teacher</dt><dd><bdi>{teacher ? `${teacher.first_name} ${teacher.last_name}` : 'Unavailable teacher'}</bdi></dd></div>
            <div><dt className="text-meta text-ink-secondary">Starts</dt><dd><bdi dir="ltr">{dateDisplay?.start_date ?? '—'}</bdi></dd></div>
            <div><dt className="text-meta text-ink-secondary">Ends</dt><dd><bdi dir="ltr">{dateDisplay?.end_date ?? '—'}</bdi></dd></div>
          </dl>
        </article>
      )}
    </section>
  );
}
