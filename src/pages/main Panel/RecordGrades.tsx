import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import AppShell from '../../components/AppShell';
import UserSidebar from '../../components/UserSidebar';
import Button from '../../components/ui/Button';
import { getGrades, saveGrades } from '../../services/api';
import { gradeEntries, gradeError } from '../../services/grades';
import type { ApiGradesResponse, GradeRecord } from '../../types/Grades';
import type { ApiStudent } from '../../types/Students';
import { useSession } from '../../hooks/useSession';

type ClassLoad = { phase: 'loading' } | { phase: 'error'; message: string } | { phase: 'ready'; data: ApiGradesResponse };
type SaveFeedback = { kind: 'error' | 'success' | 'note'; message: string };

const fieldClass = 'academy-focus min-h-control w-full min-w-0 rounded-control border border-control-border bg-surface px-3 py-2 text-body text-ink tabular-nums read-only:bg-disabled-surface aria-[invalid=true]:border-danger';
const panelClass = 'rounded-panel border border-divider bg-surface p-4 sm:p-5';

function studentName(student: ApiStudent) {
  return `${student.user.first_name} ${student.user.last_name}`;
}

function inputId(student: ApiStudent) {
  return `grade-entry-${student.id}`;
}

function fieldError(input: HTMLInputElement, student: ApiStudent, saved: GradeRecord | undefined) {
  if (!input.validity.valid) return 'Enter a number from 0 to 20.';
  try {
    gradeEntries([student], { [student.id]: input.value }, saved ? [saved] : []);
    return '';
  } catch (error) {
    return gradeError(error);
  }
}

function GradeForm({ classId }: { classId: number }) {
  const [load, setLoad] = useState<ClassLoad>({ phase: 'loading' });
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<number, string>>({});
  const [showValidation, setShowValidation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<SaveFeedback | null>(null);
  const version = useRef(0);
  const submitting = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const validation = useRef<HTMLDivElement>(null);
  const data = load.phase === 'ready' ? load.data : null;
  const savedGrades = new Map(data?.grades.map(record => [record.student_id, record]));
  const invalidStudents = showValidation ? data?.students.filter(student => fieldErrors[student.id]) ?? [] : [];

  const loadClass = useCallback(async () => {
    const current = ++version.current;
    setLoad({ phase: 'loading' });
    try {
      const response = await getGrades(classId);
      if (current !== version.current) return;
      const saved = new Map(response.grades.map(record => [record.student_id, record.grade]));
      setDrafts(Object.fromEntries(response.students.map(student => [student.id, String(saved.get(student.id) ?? '')])));
      setLoad({ phase: 'ready', data: response });
    } catch (error) {
      if (current === version.current) setLoad({ phase: 'error', message: gradeError(error) });
    }
  }, [classId]);

  useEffect(() => {
    void loadClass();
    return () => { version.current += 1; };
  }, [loadClass]);

  function showFieldError(id: number, message: string) {
    setFieldErrors(previous => {
      if ((previous[id] ?? '') === message) return previous;
      const next = { ...previous };
      if (message) next[id] = message;
      else delete next[id];
      return next;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || submitting.current) return;

    const errors: Record<number, string> = {};
    for (const student of data.students) {
      const input = event.currentTarget.elements.namedItem(inputId(student));
      if (!(input instanceof HTMLInputElement)) continue;
      const message = fieldError(input, student, savedGrades.get(student.id));
      if (message) errors[student.id] = message;
    }
    setFieldErrors(errors);
    setFeedback(null);
    const invalid = Object.keys(errors).length > 0;
    setShowValidation(invalid);
    if (invalid) {
      window.requestAnimationFrame(() => validation.current?.focus());
      return;
    }

    const current = version.current;
    try {
      const entries = gradeEntries(data.students, drafts, data.grades);
      if (!entries.length) {
        setFeedback({ kind: 'note', message: 'No grade changes to save.' });
        return;
      }
      submitting.current = true;
      setSaving(true);
      const response = await saveGrades(classId, entries);
      if (current !== version.current) return;
      const savedIds = new Set(response.grades.map(row => row.student_id));
      setLoad({ phase: 'ready', data: {
        ...data,
        grades: [...data.grades.filter(row => !savedIds.has(row.student_id)), ...response.grades],
      } });
      setFeedback({ kind: 'success', message: 'Grades saved successfully.' });
    } catch (error) {
      if (current === version.current) setFeedback({ kind: 'error', message: gradeError(error) });
    } finally {
      if (current === version.current) {
        submitting.current = false;
        setSaving(false);
      }
    }
  }

  return (
    <div className="max-w-3xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 ref={heading} tabIndex={-1} className="text-page-title lg:text-page-title-wide">Record grades</h1>
        <Link to="/grades" className="academy-focus inline-flex min-h-control items-center rounded-control text-label text-primary underline underline-offset-4 hover:text-primary-hover">
          Back to grades
        </Link>
      </header>

      {load.phase === 'loading' && <p role="status" className={`${panelClass} text-ink-secondary`}>Loading the class and its enrolled students…</p>}
      {load.phase === 'error' && (
        <div className="space-y-3 rounded-panel border border-danger-border bg-danger-bg p-4 text-danger-fg sm:p-5">
          <p role="alert" className="[overflow-wrap:anywhere]">{load.message}</p>
          <Button onClick={() => { heading.current?.focus(); void loadClass(); }}>Reload class</Button>
        </div>
      )}

      {data && (
        <section aria-labelledby="grade-class-heading" className={`${panelClass} space-y-4`}>
          <header className="space-y-1">
            <h2 id="grade-class-heading" className="text-section-title [overflow-wrap:anywhere]"><bdi>{data.class.name}</bdi></h2>
            <p className="text-label text-ink-secondary">Active students: {data.students.length}</p>
          </header>

          {data.students.length === 0 ? (
            <p className="rounded-control border border-divider bg-surface-subtle p-3 text-ink-secondary">No active enrolled students in this class.</p>
          ) : (
            <form noValidate onSubmit={submit} className="space-y-4">
              <p className="text-ink-secondary">Enter a grade from 0 to 20. Blank new rows stay unrecorded. Only changed grades are saved.</p>

              {invalidStudents.length > 0 && (
                <div ref={validation} role="group" tabIndex={-1} aria-labelledby="grade-validation-heading" className="academy-focus space-y-2 rounded-control border border-danger-border bg-danger-bg p-3 text-danger-fg">
                  <h3 id="grade-validation-heading" className="text-label font-semibold">Check the highlighted grades</h3>
                  <ul className="list-disc space-y-1 ps-5 text-label">
                    {invalidStudents.map(student => (
                      <li key={student.id} className="[overflow-wrap:anywhere]">
                        <a href={`#${inputId(student)}`} className="academy-focus rounded-control underline underline-offset-2" onClick={event => {
                          event.preventDefault();
                          document.getElementById(inputId(student))?.focus();
                        }}><bdi>{studentName(student)}</bdi></a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <ul role="list" aria-label="Active students" className="divide-y divide-divider rounded-control border border-divider">
                {data.students.map(student => {
                  const id = inputId(student);
                  const error = fieldErrors[student.id];
                  return (
                    <li key={student.id} className="grid items-start gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,16rem)] sm:gap-4 sm:px-4">
                      <p id={`${id}-student`} className="text-label font-semibold [overflow-wrap:anywhere] sm:pt-2"><bdi>{studentName(student)}</bdi></p>
                      <div className="grid min-w-0 gap-1.5">
                        <label id={`${id}-label`} htmlFor={id} className="text-meta text-ink-secondary">Grade (0–20)</label>
                        <input
                          id={id}
                          name={id}
                          type="number"
                          inputMode="decimal"
                          min="0"
                          max="20"
                          step="any"
                          dir="ltr"
                          readOnly={saving}
                          value={drafts[student.id] ?? ''}
                          aria-labelledby={`${id}-label ${id}-student`}
                          aria-invalid={error ? true : undefined}
                          aria-describedby={error ? `${id}-error` : undefined}
                          className={fieldClass}
                          onBlur={event => {
                            if (!submitting.current) showFieldError(student.id, fieldError(event.currentTarget, student, savedGrades.get(student.id)));
                          }}
                          onChange={event => {
                            const value = event.currentTarget.value;
                            setDrafts(previous => ({ ...previous, [student.id]: value }));
                            showFieldError(student.id, '');
                            setFeedback(null);
                          }}
                        />
                        {error && <p id={`${id}-error`} className="text-label text-danger-fg [overflow-wrap:anywhere]">{error}</p>}
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                <Button type="submit" variant="primary" aria-disabled={saving || undefined} aria-busy={saving || undefined} className="w-full aria-disabled:cursor-wait aria-disabled:opacity-70 sm:w-auto">
                  Save grades
                </Button>
                <p role="status" className={saving || feedback?.kind === 'success' || feedback?.kind === 'note' ? 'text-label text-ink-secondary' : 'sr-only'}>
                  {saving ? 'Saving grades…' : feedback?.kind !== 'error' ? feedback?.message : ''}
                </p>
              </div>
              {feedback?.kind === 'error' && (
                <p role="alert" className="rounded-control border border-danger-border bg-danger-bg p-3 text-danger-fg [overflow-wrap:anywhere]">{feedback.message}</p>
              )}
            </form>
          )}
        </section>
      )}
    </div>
  );
}

export default function RecordGrades() {
  const { class_id } = useParams();
  const userId = useSession()?.user.id;

  return (
    <AppShell navigation={onNavigate => <UserSidebar responsive onNavigate={onNavigate} />}>
      <GradeForm key={`${userId}/${class_id}`} classId={Number(class_id)} />
    </AppShell>
  );
}
