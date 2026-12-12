import { gradeLabel, termLabel, timestampLabel } from '../../i18n/presentation';
import i18n from '../../i18n/index.ts';
import { useCallback, useEffect, useRef, useState } from 'react';
import AdminSidebar from '../../components/AdminSidebar';
import AppShell from '../../components/AppShell';
import Button from '../../components/ui/Button';
import { useSession } from '../../hooks/useSession';
import { getTerms, getClassesByTermId, getGrades } from '../../services/api';
import { gradeError } from '../../services/grades';
import type { Term } from '../../types/Terms';
import type { Class } from '../../types/classes';
import type { GradeRecord } from '../../types/Grades';

type Load<T> = { phase: 'loading' } | { phase: 'error'; message: string } | { phase: 'ready'; data: T };

const controlClass = 'academy-focus block min-h-control w-full min-w-0 rounded-control border border-control-border bg-surface px-3 py-2 text-body text-ink disabled:bg-disabled-surface disabled:text-ink-muted';
const columnHeading = 'px-4 py-3 text-start text-label font-semibold';

function Notice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className={'space-y-3 rounded-panel border p-4 sm:p-5 ' + (onRetry
      ? 'border-danger-border bg-danger-bg text-danger-fg'
      : 'border-divider bg-surface text-ink-secondary')}>
      <p role={onRetry ? 'alert' : 'status'} className="[overflow-wrap:anywhere]">{message}</p>
      {onRetry && <Button onClick={onRetry}>{i18n.t('ui:retry')}</Button>}
    </div>
  );
}

function GradeValue({ value }: { value: number }) {
  return <bdi dir="ltr" className="tabular-nums [overflow-wrap:anywhere]">{gradeLabel(value)}</bdi>;
}

function GradeRows({ rows, name }: { rows: GradeRecord[]; name: string }) {
  return (
    <section aria-labelledby="grade-results-heading" className="rounded-panel border border-divider bg-surface">
      <header className="space-y-1 border-b border-divider px-4 py-3 sm:px-5">
        <h2 id="grade-results-heading" className="text-section-title [overflow-wrap:anywhere]"><bdi>{name}</bdi></h2>
        <p role="status" className="text-label text-ink-secondary">{rows.length === 1 ? '1 recorded grade' : i18n.t('grades:recordedGradesCount', { count: rows.length })}</p>
      </header>
      <ul role="list" aria-label={i18n.t('grades:recordedGrades')} className="divide-y divide-divider md:hidden">
        {rows.map(row => (
          <li key={row.id} className="space-y-2 px-4 py-3 [overflow-wrap:anywhere]">
            <p className="text-label font-semibold">
              <bdi>{row.student.user.first_name} {row.student.user.last_name}</bdi>
            </p>
            <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3 text-label">
              <div><dt className="text-meta text-ink-secondary">{i18n.t('grades:grade')}</dt><dd className="font-semibold"><GradeValue value={row.grade} /></dd></div>
              <div><dt className="text-meta text-ink-secondary">{i18n.t('grades:updated')}</dt><dd><bdi dir="ltr" className="tabular-nums">{timestampLabel(row.updated_at)}</bdi></dd></div>
            </dl>
          </li>
        ))}
      </ul>
      <table aria-label={i18n.t('grades:recordedGrades')} className="hidden w-full table-fixed border-collapse md:table">
        <colgroup><col /><col /><col className="w-[15%]" /><col className="w-[28%]" /></colgroup>
        <thead className="border-b border-divider bg-surface-subtle text-ink-secondary">
          <tr>{[i18n.t('ui:firstName'), i18n.t('ui:lastName'), i18n.t('grades:grade'), i18n.t('grades:updated')].map(label => <th key={label} scope="col" className={columnHeading}>{label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-divider text-label [overflow-wrap:anywhere]">
          {rows.map(row => (
            <tr key={row.id}>
              <td className="px-4 py-3"><bdi>{row.student.user.first_name}</bdi></td>
              <td className="px-4 py-3"><bdi>{row.student.user.last_name}</bdi></td>
              <td className="px-4 py-3 font-semibold"><GradeValue value={row.grade} /></td>
              <td className="px-4 py-3 text-ink-secondary"><bdi dir="ltr" className="tabular-nums">{timestampLabel(row.updated_at)}</bdi></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function GradesByClass() {
  const [terms, setTerms] = useState<Load<Term[]>>({ phase: 'loading' });
  const [classes, setClasses] = useState<Load<Class[]> | null>(null);
  const [grades, setGrades] = useState<Load<GradeRecord[]> | null>(null);
  const [termId, setTermId] = useState<number | null>(null);
  const [classId, setClassId] = useState<number | null>(null);
  const termRequest = useRef(0);
  const classRequest = useRef(0);
  const gradeRequest = useRef(0);
  const displaying = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const termOptions = terms.phase === 'ready' ? terms.data : [];
  const classOptions = classes?.phase === 'ready' ? classes.data : [];
  const selectedTerm = termOptions.find(term => term.id === termId);
  const selectedClass = classOptions.find(row => row.id === classId);
  const loadingGrades = grades?.phase === 'loading';

  const loadTerms = useCallback(async () => {
    const request = ++termRequest.current;
    setTerms({ phase: 'loading' });
    try {
      const response = await getTerms(true);
      if (request === termRequest.current) setTerms({ phase: 'ready', data: response.terms });
    } catch (error) {
      if (request === termRequest.current) setTerms({ phase: 'error', message: gradeError(error, i18n.t('ui:couldNotLoadTerms')) });
    }
  }, []);

  useEffect(() => {
    void loadTerms();
    return () => {
      termRequest.current += 1;
      classRequest.current += 1;
      gradeRequest.current += 1;
    };
  }, [loadTerms]);

  async function loadClasses(selectedTermId: number) {
    const request = ++classRequest.current;
    setClasses({ phase: 'loading' });
    try {
      const response = await getClassesByTermId(selectedTermId, true);
      if (request === classRequest.current) setClasses({ phase: 'ready', data: response.classes });
    } catch (error) {
      if (request === classRequest.current) setClasses({ phase: 'error', message: gradeError(error, i18n.t('ui:couldNotLoadClasses')) });
    }
  }

  function chooseClass(value: number | null) {
    gradeRequest.current += 1;
    displaying.current = false;
    setClassId(value);
    setGrades(null);
  }

  function chooseTerm(value: number | null) {
    if (value === termId) return;
    setTermId(value);
    chooseClass(null);
    if (value === null) {
      classRequest.current += 1;
      setClasses(null);
    } else {
      void loadClasses(value);
    }
  }

  async function display() {
    if (classId === null || displaying.current) return;
    const request = ++gradeRequest.current;
    displaying.current = true;
    setGrades({ phase: 'loading' });
    try {
      const response = await getGrades(classId);
      if (request === gradeRequest.current) setGrades({ phase: 'ready', data: response.grades });
    } catch (error) {
      if (request === gradeRequest.current) setGrades({ phase: 'error', message: gradeError(error) });
    } finally {
      if (request === gradeRequest.current) displaying.current = false;
    }
  }

  function retry(load: () => Promise<void>) {
    heading.current?.focus();
    void load();
  }

  function renderGrades() {
    if (terms.phase === 'loading') return <Notice message={i18n.t('ui:loadingTermsShort')} />;
    if (terms.phase === 'error') return <Notice message={terms.message} onRetry={() => retry(loadTerms)} />;
    if (!termOptions.length) return <Notice message={i18n.t('ui:noTermsAreAvailable')} />;
    if (termId === null) return <Notice message={i18n.t('grades:selectATermAndClassToViewGrades')} />;
    if (classes?.phase === 'loading') return <Notice message={i18n.t('ui:loadingClassesShort')} />;
    if (classes?.phase === 'error') return <Notice message={classes.message} onRetry={() => retry(() => loadClasses(termId))} />;
    if (!classOptions.length) return <Notice message={i18n.t('grades:noClassesWereFoundInThisTerm')} />;
    if (!selectedClass) return <Notice message={i18n.t('grades:selectAClassToViewItsGrades')} />;
    if (!grades) return <Notice message={i18n.t('grades:selectDisplayToLoadGradesForThisClass')} />;
    if (grades.phase === 'loading') return <Notice message={i18n.t('grades:loadingGrades')} />;
    if (grades.phase === 'error') return <Notice message={grades.message} onRetry={() => retry(display)} />;
    if (!grades.data.length) return <Notice message={i18n.t('grades:noGradesHaveBeenRecordedForThisClass')} />;
    return <GradeRows rows={grades.data} name={selectedClass.name} />;
  }

  return (
    <AppShell navigation={onNavigate => <AdminSidebar responsive onNavigate={onNavigate} />}>
      <div className="space-y-5">
        <h1 ref={heading} tabIndex={-1} className="text-page-title lg:text-page-title-wide">{i18n.t('ui:grades')}</h1>

        <form aria-label={i18n.t('grades:gradeFilters')} className="grid min-w-0 items-end gap-3 rounded-panel border border-divider bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto]" onSubmit={event => {
          event.preventDefault();
          void display();
        }}>
          <label className="min-w-0 space-y-1">
            <span className="block text-label">{i18n.t('ui:term')}</span>
            <select name="grade-term" className={controlClass} value={termId ?? ''} disabled={!termOptions.length} onChange={event => chooseTerm(Number(event.target.value) || null)}>
              <option value="">{i18n.t('ui:selectATerm')}</option>
              {termOptions.map(term => <option key={term.id} value={term.id}>{termLabel(term, true)}</option>)}
            </select>
          </label>
          <label className="min-w-0 space-y-1">
            <span className="block text-label">{i18n.t('ui:class')}</span>
            <select name="grade-class" className={controlClass} value={classId ?? ''} disabled={!classOptions.length} onChange={event => chooseClass(Number(event.target.value) || null)}>
              <option value="">{i18n.t('ui:selectAClass')}</option>
              {classOptions.map(row => <option key={row.id} value={row.id}>{row.name}{row.deleted_at ? i18n.t('grades:archived2') : ''}</option>)}
            </select>
          </label>
          <Button type="submit" variant="primary" disabled={!selectedClass} aria-disabled={loadingGrades || undefined} aria-busy={loadingGrades || undefined} className="aria-disabled:cursor-wait aria-disabled:opacity-70">
            {i18n.t('ui:display')}
          </Button>
        </form>

        {(selectedTerm?.deleted_at || selectedClass?.deleted_at) && (
          <div className="space-y-1 rounded-control border border-info-border bg-info-bg px-3 py-2 text-label text-info-fg">
            {selectedTerm?.deleted_at && <p>{i18n.t('grades:theSelectedTermIsArchived')}</p>}
            {selectedClass?.deleted_at && <p>{i18n.t('grades:theSelectedClassIsArchived')}</p>}
          </div>
        )}

        {renderGrades()}
      </div>
    </AppShell>
  );
}

export default function Grades() {
  const userId = useSession()?.user.id;
  return <GradesByClass key={userId} />;
}
