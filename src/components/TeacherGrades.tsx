import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getTerms, getClassesForTeacher } from '../services/api';
import { gradeError } from '../services/grades';
import type { Term } from '../types/Terms';
import type { Class } from '../types/classes';

export default function TeacherGrades() {
  const headingId = useId();
  const [terms, setTerms] = useState<Term[]>([]);
  const [termId, setTermId] = useState(0);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loadingTerms, setLoadingTerms] = useState(true);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const classRequest = useRef(0);

  useEffect(() => {
    let active = true;
    getTerms().then(response => {
      if (!active) return;
      const firstTerm = response.terms[0]?.id ?? 0;
      setTerms(response.terms);
      setTermId(firstTerm);
      setLoadingClasses(firstTerm !== 0);
    }).catch(error => {
      if (active) setError(gradeError(error));
    }).finally(() => {
      if (active) setLoadingTerms(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!termId) return;
    const current = ++classRequest.current;
    getClassesForTeacher(termId).then(response => {
      if (current === classRequest.current) setClasses(response.classes);
    }).catch(error => {
      if (current === classRequest.current) setError(gradeError(error));
    }).finally(() => {
      if (current === classRequest.current) setLoadingClasses(false);
    });
    return () => { classRequest.current += 1; };
  }, [termId]);

  function chooseTerm(nextTerm: number) {
    if (nextTerm === termId) return;
    classRequest.current += 1;
    setTermId(nextTerm);
    setClasses([]);
    setError(null);
    setLoadingClasses(nextTerm !== 0);
  }

  let status = '';
  if (loadingTerms) status = 'Loading terms...';
  else if (loadingClasses) status = 'Loading classes...';
  else if (!error && !terms.length) status = 'No terms are available.';
  else if (!error && !termId) status = 'Select a term to view classes.';
  else if (!error && !classes.length) status = 'No classes were found in this term.';

  return (
    <section aria-labelledby={headingId} className="space-y-4 rounded-panel border border-divider bg-surface p-4 sm:p-5">
      <h2 id={headingId} className="text-section-title">Grades by class</h2>

      <label className="grid max-w-72 gap-1.5 text-label">
        Term
        <select
          className="academy-focus min-h-control w-full min-w-0 rounded-control border border-control-border bg-surface px-3 text-body text-ink disabled:bg-disabled-surface disabled:text-ink-muted"
          value={termId || ''}
          disabled={loadingTerms}
          onChange={event => chooseTerm(Number(event.target.value))}
        >
          <option value="">Select term</option>
          {terms.map(term => <option key={term.id} value={term.id}>{term.season} {term.year}</option>)}
        </select>
      </label>

      {error && <p role="alert" className="rounded-control border border-danger-border bg-danger-bg p-3 text-danger-fg [overflow-wrap:anywhere]">{error}</p>}
      <p role="status" className={status ? 'rounded-control border border-divider bg-surface-subtle p-4 text-ink-secondary' : 'sr-only'}>{status}</p>

      {classes.length > 0 && (
        <ul role="list" aria-label="Classes for grade recording" className="divide-y divide-divider rounded-control border border-divider">
          {classes.map(row => (
            <li key={row.id} className="grid gap-3 p-3 [overflow-wrap:anywhere] sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center xl:grid-cols-[minmax(10rem,1fr)_minmax(0,1.4fr)_auto]">
              <h3 className="text-label font-semibold sm:col-span-2 xl:col-span-1"><bdi>{row.name}</bdi></h3>
              <dl className="grid grid-cols-2 gap-2 text-label tabular-nums sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                <div><dt className="text-meta text-ink-secondary">Starts</dt><dd><bdi dir="ltr">{row.display?.start_date ?? '—'}</bdi></dd></div>
                <div><dt className="text-meta text-ink-secondary">Ends</dt><dd><bdi dir="ltr">{row.display?.end_date ?? '—'}</bdi></dd></div>
                <div className="col-span-2 sm:col-span-1"><dt className="text-meta text-ink-secondary">Enrolled students</dt><dd>{row.registrations_count}</dd></div>
              </dl>
              <Link
                className="academy-focus inline-flex min-h-control items-center gap-2 justify-self-start rounded-control px-2 text-label text-primary underline underline-offset-4 hover:text-primary-hover"
                to={`/grades/record/${row.id}`}
                aria-label={`Record grades for ${row.name}`}
              >
                Record grades <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
