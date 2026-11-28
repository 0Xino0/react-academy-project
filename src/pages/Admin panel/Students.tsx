import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, UserX } from 'lucide-react';
import toast from 'react-hot-toast';
import AdminSidebar from '../../components/AdminSidebar';
import AppShell from '../../components/AppShell';
import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
import { useSession } from '../../hooks/useSession';
import { getTerms, getClassesByTermId, getStudentsByClassId, getStudentById, deleteStudent } from '../../services/api';
import { peopleError } from '../../services/people';
import type { Term } from '../../types/Terms';
import type { Class } from '../../types/classes';
import type { ApiStudent } from '../../types/Students';

type Load<T> = { phase: 'loading' } | { phase: 'error'; message: string } | { phase: 'ready'; data: T };
type RowAction = 'details' | 'deactivate';
type StudentDialog = { mode: RowAction; student: ApiStudent };

const controlClass = 'academy-focus block min-h-control w-full min-w-0 rounded-control border border-control-border bg-surface px-3 py-2 text-body text-ink disabled:bg-disabled-surface disabled:text-ink-muted';

function studentName({ user }: ApiStudent) {
  return [user.first_name, user.last_name].join(' ').trim();
}

function termName(term: Term) {
  return term.season.charAt(0).toUpperCase() + term.season.slice(1) + ' ' + term.year;
}

function Notice({ message, error, onRetry }: { message: string; error?: boolean; onRetry?: () => void }) {
  return (
    <div className={'space-y-3 rounded-panel border p-4 sm:p-6 ' + (error
      ? 'border-danger-border bg-danger-bg text-danger-fg'
      : 'border-divider bg-surface text-ink-secondary')}>
      <p role={error ? 'alert' : 'status'} className="[overflow-wrap:anywhere]">{message}</p>
      {onRetry && <Button onClick={onRetry}>Retry</Button>}
    </div>
  );
}

function StudentContact({ student }: { student: ApiStudent }) {
  return (
    <dl className="space-y-1 text-ink-secondary">
      <dt className="sr-only">Phone</dt>
      <dd><bdi dir="ltr" className="tabular-nums [overflow-wrap:anywhere]">{student.user.phone}</bdi></dd>
      <dt className="sr-only">Email</dt>
      <dd><bdi dir="ltr" className="[overflow-wrap:anywhere]">{student.user.email}</bdi></dd>
    </dl>
  );
}

type StudentRowProps = {
  student: ApiStudent;
  onOpen(mode: RowAction, student: ApiStudent, trigger: HTMLButtonElement): void;
};

function StudentActions({ student, onOpen }: StudentRowProps) {
  const name = studentName(student);

  return (
    <div className="flex flex-wrap gap-1">
      <Button variant="quiet" aria-label={'Details for ' + name} title="Student details" onClick={event => onOpen('details', student, event.currentTarget)}>
        <Eye size={16} aria-hidden="true" />
        <span className="md:sr-only">Details</span>
      </Button>
      <Button variant="quiet" aria-label={'Deactivate profile for ' + name} title="Deactivate profile" onClick={event => onOpen('deactivate', student, event.currentTarget)}>
        <UserX size={16} aria-hidden="true" />
        <span className="md:sr-only">Deactivate profile</span>
      </Button>
    </div>
  );
}

function StudentRows({ rows, onOpen }: { rows: ApiStudent[]; onOpen: StudentRowProps['onOpen'] }) {
  return (
    <div className="rounded-panel border border-divider bg-surface">
      <ul aria-label="Students in this class" className="divide-y divide-divider md:hidden">
        {rows.map(student => (
          <li key={student.id} className="min-w-0 space-y-3 px-4 py-3">
            <h2 className="text-section-title [overflow-wrap:anywhere]"><bdi>{studentName(student)}</bdi></h2>
            <StudentContact student={student} />
            <StudentActions student={student} onOpen={onOpen} />
          </li>
        ))}
      </ul>
      <table aria-label="Students in this class" className="hidden w-full table-fixed border-collapse md:table">
        <colgroup><col className="w-[32%]" /><col /><col className="w-[7.5rem]" /></colgroup>
        <thead className="border-b border-divider bg-surface-subtle text-ink-secondary">
          <tr>
            <th scope="col" className="rounded-ss-panel px-4 py-3 text-start text-label font-semibold">Name</th>
            <th scope="col" className="px-3 py-3 text-start text-label font-semibold">Contact</th>
            <th scope="col" className="rounded-se-panel px-3 py-3 text-start text-label font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-divider">
          {rows.map(student => (
            <tr key={student.id}>
              <th scope="row" className="px-4 py-3 text-start text-label font-semibold"><bdi className="[overflow-wrap:anywhere]">{studentName(student)}</bdi></th>
              <td className="px-3 py-3 text-label"><StudentContact student={student} /></td>
              <td className="px-3 py-3"><StudentActions student={student} onOpen={onOpen} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StudentDetail({ student }: { student: ApiStudent }) {
  const fields = [
    { label: 'First name', value: student.user.first_name },
    { label: 'Last name', value: student.user.last_name },
    { label: 'National ID', value: student.user.national_id, dir: 'ltr' },
    { label: 'Phone', value: student.user.phone, dir: 'ltr' },
    { label: 'Email', value: student.user.email, dir: 'ltr' },
    { label: "Father's name", value: student.father_name },
    { label: "Father's phone", value: student.father_phone, dir: 'ltr' },
    { label: "Mother's name", value: student.mother_name },
    { label: "Mother's phone", value: student.mother_phone, dir: 'ltr' },
  ];

  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {fields.map(({ label, value, dir }) => (
        <div key={label} className="min-w-0">
          <dt className="text-label text-ink-secondary">{label}</dt>
          <dd className="mt-1 [overflow-wrap:anywhere]"><bdi dir={dir}>{value ?? 'Not provided'}</bdi></dd>
        </div>
      ))}
    </dl>
  );
}

function StudentsByClass() {
  const [terms, setTerms] = useState<Load<Term[]>>({ phase: 'loading' });
  const [classes, setClasses] = useState<Load<Class[]> | null>(null);
  const [students, setStudents] = useState<Load<ApiStudent[]> | null>(null);
  const [termId, setTermId] = useState<number | null>(null);
  const [classId, setClassId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<StudentDialog | null>(null);
  const [detail, setDetail] = useState<Load<ApiStudent> | null>(null);
  const [deactivating, setDeactivating] = useState(false);
  const [deactivationError, setDeactivationError] = useState<string | null>(null);
  const termRequest = useRef(0);
  const classRequest = useRef(0);
  const rosterRequest = useRef(0);
  const detailRequest = useRef(0);
  const submitting = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const detailClose = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  const termOptions = terms.phase === 'ready' ? terms.data : [];
  const classOptions = classes?.phase === 'ready' ? classes.data : [];

  const loadTerms = useCallback(async () => {
    const request = ++termRequest.current;
    setTerms({ phase: 'loading' });
    try {
      const response = await getTerms();
      if (request === termRequest.current) setTerms({ phase: 'ready', data: response.terms });
    } catch (error) {
      if (request === termRequest.current) setTerms({ phase: 'error', message: peopleError(error, 'Could not load terms.') });
    }
  }, []);

  useEffect(() => {
    void loadTerms();
    return () => {
      termRequest.current += 1;
      classRequest.current += 1;
      rosterRequest.current += 1;
      detailRequest.current += 1;
    };
  }, [loadTerms]);

  async function loadClasses(selectedTerm: number) {
    const request = ++classRequest.current;
    setClasses({ phase: 'loading' });
    try {
      const response = await getClassesByTermId(selectedTerm);
      if (request === classRequest.current) setClasses({ phase: 'ready', data: response.classes });
    } catch (error) {
      if (request === classRequest.current) setClasses({ phase: 'error', message: peopleError(error, 'Could not load classes.') });
    }
  }

  function closeDialog() {
    if (submitting.current) return;
    detailRequest.current += 1;
    setDialog(null);
    setDetail(null);
  }

  function clearRoster() {
    rosterRequest.current += 1;
    setStudents(null);
    closeDialog();
  }

  function chooseTerm(value: string) {
    const next = value ? Number(value) : null;
    clearRoster();
    setTermId(next);
    setClassId(null);
    if (next !== null) {
      void loadClasses(next);
    } else {
      classRequest.current += 1;
      setClasses(null);
    }
  }

  function chooseClass(value: string) {
    clearRoster();
    setClassId(value ? Number(value) : null);
  }

  async function display() {
    if (classId === null || students?.phase === 'loading' || submitting.current) return;
    closeDialog();
    const request = ++rosterRequest.current;
    setStudents({ phase: 'loading' });
    try {
      const response = await getStudentsByClassId(classId);
      if (request === rosterRequest.current) setStudents({ phase: 'ready', data: response.data });
    } catch (error) {
      if (request === rosterRequest.current) setStudents({ phase: 'error', message: peopleError(error, 'Could not load students.') });
    }
  }

  async function loadDetail(student: ApiStudent) {
    const context = rosterRequest.current;
    const request = ++detailRequest.current;
    setDetail({ phase: 'loading' });
    try {
      const response = await getStudentById(student.id);
      if (context === rosterRequest.current && request === detailRequest.current) setDetail({ phase: 'ready', data: response.data });
    } catch (error) {
      if (context === rosterRequest.current && request === detailRequest.current) setDetail({ phase: 'error', message: peopleError(error, 'Could not load student details.') });
    }
  }

  function open(mode: RowAction, student: ApiStudent, trigger: HTMLButtonElement) {
    returnFocus.current = trigger;
    setDeactivationError(null);
    setDialog({ mode, student });
    if (mode === 'details') void loadDetail(student);
  }

  async function deactivate() {
    if (dialog?.mode !== 'deactivate' || submitting.current) return;
    const context = rosterRequest.current;
    const profileId = dialog.student.id;
    submitting.current = true;
    setDeactivating(true);
    setDeactivationError(null);
    try {
      await deleteStudent(profileId);
      if (context !== rosterRequest.current) return;
      setStudents(current => current?.phase === 'ready'
        ? { phase: 'ready', data: current.data.filter(student => student.id !== profileId) }
        : current);
      setDialog(null);
      toast.success('Student profile deactivated.');
    } catch (error) {
      if (context === rosterRequest.current) setDeactivationError(peopleError(error));
    } finally {
      if (context === rosterRequest.current) {
        submitting.current = false;
        setDeactivating(false);
      }
    }
  }

  function retryFromHeading(retry: () => Promise<void>) {
    heading.current?.focus();
    void retry();
  }

  function renderRoster() {
    if (terms.phase === 'loading') return <Notice message="Loading terms…" />;
    if (terms.phase === 'error') return <Notice error message={terms.message} onRetry={() => retryFromHeading(loadTerms)} />;
    if (!termOptions.length) return <Notice message="No terms available." />;
    if (termId === null) return <Notice message="Select a term and class to view its students." />;
    if (classes?.phase === 'loading') return <Notice message="Loading classes…" />;
    if (classes?.phase === 'error') return <Notice error message={classes.message} onRetry={() => retryFromHeading(() => loadClasses(termId))} />;
    if (!classOptions.length) return <Notice message="No classes found for this term." />;
    if (classId === null) return <Notice message="Select a class to view its students." />;
    if (students === null) return <Notice message="Select Display to load students in this class." />;
    if (students.phase === 'loading') return <Notice message="Loading students…" />;
    if (students.phase === 'error') return <Notice error message={students.message} onRetry={() => retryFromHeading(display)} />;
    if (!students.data.length) return <Notice message="No active students enrolled in this class." />;
    return <StudentRows rows={students.data} onOpen={open} />;
  }

  return (
    <AppShell navigation={onNavigate => <AdminSidebar responsive onNavigate={onNavigate} />}>
      <h1 ref={heading} id="students-heading" tabIndex={-1} className="mb-6 text-page-title lg:text-page-title-wide">Students by class</h1>

      <section aria-label="Student filters" className="mb-6 grid min-w-0 items-end gap-3 rounded-panel border border-divider bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <label className="min-w-0 space-y-1">
          <span className="block text-label">Term</span>
          <select name="student-list-term" className={controlClass} value={termId ?? ''} disabled={terms.phase !== 'ready' || !termOptions.length || deactivating} onChange={event => chooseTerm(event.target.value)}>
            <option value="">Select a term</option>
            {termOptions.map(term => <option key={term.id} value={term.id}>{termName(term)}</option>)}
          </select>
        </label>
        <label className="min-w-0 space-y-1">
          <span className="block text-label">Class</span>
          <select name="student-list-class" className={controlClass} value={classId ?? ''} disabled={classes?.phase !== 'ready' || !classOptions.length || deactivating} onChange={event => chooseClass(event.target.value)}>
            <option value="">Select a class</option>
            {classOptions.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        </label>
        <Button variant="primary" onClick={() => void display()} disabled={classId === null || students?.phase === 'loading' || deactivating}>
          {students?.phase === 'loading' ? 'Loading…' : 'Display'}
        </Button>
      </section>

      {renderRoster()}

      {dialog?.mode === 'details' && (
        <Dialog
          title={<>Student details — <bdi>{studentName(dialog.student)}</bdi></>}
          closeLabel="Close student details"
          returnFocusRef={returnFocus}
          fallbackFocusRef={heading}
          onClose={closeDialog}
        >
          {detail?.phase === 'error' ? <Notice error message={detail.message} onRetry={() => {
            detailClose.current?.focus();
            void loadDetail(dialog.student);
          }} />
            : detail?.phase === 'ready' ? <StudentDetail student={detail.data} />
              : <p role="status" className="text-ink-secondary">Loading student details…</p>}
          <div className="mt-6 flex justify-end"><Button ref={detailClose} onClick={closeDialog}>Close</Button></div>
        </Dialog>
      )}

      {dialog?.mode === 'deactivate' && (
        <Dialog
          title={<>Deactivate profile — <bdi>{studentName(dialog.student)}</bdi></>}
          closeLabel="Close student deactivation"
          busyMessage={deactivating ? 'Deactivating profile…' : undefined}
          returnFocusRef={returnFocus}
          fallbackFocusRef={heading}
          onClose={closeDialog}
        >
          <p className="rounded-control border border-warning-border bg-warning-bg px-3 py-2 text-warning-fg">
            This deactivates the student profile across the academy and removes its student role. Enrollments, debts, payments and grades remain. It does not cancel a class enrollment or free its seat.
          </p>
          {deactivationError && <p role="alert" className="mt-3 text-danger-fg [overflow-wrap:anywhere]">{deactivationError}</p>}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button data-dialog-initial-focus disabled={deactivating} onClick={closeDialog}>Cancel</Button>
            <Button variant="destructive" disabled={deactivating} onClick={() => void deactivate()}>
              {deactivating ? 'Deactivating profile…' : 'Confirm deactivation'}
            </Button>
          </div>
        </Dialog>
      )}
    </AppShell>
  );
}

export default function Students() {
  const userId = useSession()?.user.id;
  return <StudentsByClass key={userId} />;
}
