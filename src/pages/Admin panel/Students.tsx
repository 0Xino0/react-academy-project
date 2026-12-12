import { termLabel } from '../../i18n/presentation';
import i18n from '../../i18n/index.ts';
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

function Notice({ message, error, onRetry }: { message: string; error?: boolean; onRetry?: () => void }) {
  return (
    <div className={'space-y-3 rounded-panel border p-4 sm:p-6 ' + (error
      ? 'border-danger-border bg-danger-bg text-danger-fg'
      : 'border-divider bg-surface text-ink-secondary')}>
      <p role={error ? 'alert' : 'status'} className="[overflow-wrap:anywhere]">{message}</p>
      {onRetry && <Button onClick={onRetry}>{i18n.t('ui:retry')}</Button>}
    </div>
  );
}

function StudentContact({ student }: { student: ApiStudent }) {
  return (
    <dl className="space-y-1 text-ink-secondary">
      <dt className="sr-only">{i18n.t('people:phone')}</dt>
      <dd><bdi dir="ltr" className="tabular-nums [overflow-wrap:anywhere]">{student.user.phone}</bdi></dd>
      <dt className="sr-only">{i18n.t('people:email')}</dt>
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
      <Button variant="quiet" aria-label={i18n.t('people:namedStudentDetails', { name: name })} title={i18n.t('people:studentDetails')} onClick={event => onOpen('details', student, event.currentTarget)}>
        <Eye size={16} aria-hidden="true" />
        <span className="md:sr-only">{i18n.t('ui:details')}</span>
      </Button>
      <Button variant="quiet" aria-label={i18n.t('people:deactivateNamedProfile', { name: name })} title={i18n.t('people:deactivateProfile')} onClick={event => onOpen('deactivate', student, event.currentTarget)}>
        <UserX size={16} aria-hidden="true" />
        <span className="md:sr-only">{i18n.t('people:deactivateProfile')}</span>
      </Button>
    </div>
  );
}

function StudentRows({ rows, onOpen }: { rows: ApiStudent[]; onOpen: StudentRowProps['onOpen'] }) {
  return (
    <div className="rounded-panel border border-divider bg-surface">
      <ul aria-label={i18n.t('people:studentsInThisClass')} className="divide-y divide-divider md:hidden">
        {rows.map(student => (
          <li key={student.id} className="min-w-0 space-y-3 px-4 py-3">
            <h2 className="text-section-title [overflow-wrap:anywhere]"><bdi>{studentName(student)}</bdi></h2>
            <StudentContact student={student} />
            <StudentActions student={student} onOpen={onOpen} />
          </li>
        ))}
      </ul>
      <table aria-label={i18n.t('people:studentsInThisClass')} className="hidden w-full table-fixed border-collapse md:table">
        <colgroup><col className="w-[32%]" /><col /><col className="w-[7.5rem]" /></colgroup>
        <thead className="border-b border-divider bg-surface-subtle text-ink-secondary">
          <tr>
            <th scope="col" className="rounded-ss-panel px-4 py-3 text-start text-label font-semibold">{i18n.t('ui:name')}</th>
            <th scope="col" className="px-3 py-3 text-start text-label font-semibold">{i18n.t('people:contact')}</th>
            <th scope="col" className="rounded-se-panel px-3 py-3 text-start text-label font-semibold">{i18n.t('ui:actions')}</th>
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
    { label: i18n.t('ui:firstName'), value: student.user.first_name },
    { label: i18n.t('ui:lastName'), value: student.user.last_name },
    { label: i18n.t('ui:nationalId'), value: student.user.national_id, dir: 'ltr' },
    { label: i18n.t('people:phone'), value: student.user.phone, dir: 'ltr' },
    { label: i18n.t('people:email'), value: student.user.email, dir: 'ltr' },
    { label: i18n.t('people:fatherSName'), value: student.father_name },
    { label: i18n.t('people:fatherSPhone'), value: student.father_phone, dir: 'ltr' },
    { label: i18n.t('people:motherSName'), value: student.mother_name },
    { label: i18n.t('people:motherSPhone'), value: student.mother_phone, dir: 'ltr' },
  ];

  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {fields.map(({ label, value, dir }) => (
        <div key={label} className="min-w-0">
          <dt className="text-label text-ink-secondary">{label}</dt>
          <dd className="mt-1 [overflow-wrap:anywhere]"><bdi dir={dir}>{value ?? i18n.t('people:notProvided')}</bdi></dd>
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
      if (request === termRequest.current) setTerms({ phase: 'error', message: peopleError(error, i18n.t('ui:couldNotLoadTerms')) });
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
      if (request === classRequest.current) setClasses({ phase: 'error', message: peopleError(error, i18n.t('ui:couldNotLoadClasses')) });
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
      if (request === rosterRequest.current) setStudents({ phase: 'error', message: peopleError(error, i18n.t('people:couldNotLoadStudents')) });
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
      if (context === rosterRequest.current && request === detailRequest.current) setDetail({ phase: 'error', message: peopleError(error, i18n.t('people:couldNotLoadStudentDetails')) });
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
      toast.success(i18n.t('people:studentProfileDeactivated'));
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
    if (terms.phase === 'loading') return <Notice message={i18n.t('ui:loadingTermsShort')} />;
    if (terms.phase === 'error') return <Notice error message={terms.message} onRetry={() => retryFromHeading(loadTerms)} />;
    if (!termOptions.length) return <Notice message={i18n.t('ui:noTermsAvailable')} />;
    if (termId === null) return <Notice message={i18n.t('people:selectATermAndClassToViewIts')} />;
    if (classes?.phase === 'loading') return <Notice message={i18n.t('ui:loadingClassesShort')} />;
    if (classes?.phase === 'error') return <Notice error message={classes.message} onRetry={() => retryFromHeading(() => loadClasses(termId))} />;
    if (!classOptions.length) return <Notice message={i18n.t('ui:noClassesFoundForThisTerm')} />;
    if (classId === null) return <Notice message={i18n.t('people:selectAClassToViewItsStudents')} />;
    if (students === null) return <Notice message={i18n.t('people:selectDisplayToLoadStudentsInThisClass')} />;
    if (students.phase === 'loading') return <Notice message={i18n.t('people:loadingStudents')} />;
    if (students.phase === 'error') return <Notice error message={students.message} onRetry={() => retryFromHeading(display)} />;
    if (!students.data.length) return <Notice message={i18n.t('people:noActiveStudentsEnrolledInThisClass')} />;
    return <StudentRows rows={students.data} onOpen={open} />;
  }

  return (
    <AppShell navigation={onNavigate => <AdminSidebar responsive onNavigate={onNavigate} />}>
      <h1 ref={heading} id="students-heading" tabIndex={-1} className="mb-6 text-page-title lg:text-page-title-wide">{i18n.t('people:studentsByClass')}</h1>

      <section aria-label={i18n.t('people:studentFilters')} className="mb-6 grid min-w-0 items-end gap-3 rounded-panel border border-divider bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <label className="min-w-0 space-y-1">
          <span className="block text-label">{i18n.t('ui:term')}</span>
          <select name="student-list-term" className={controlClass} value={termId ?? ''} disabled={terms.phase !== 'ready' || !termOptions.length || deactivating} onChange={event => chooseTerm(event.target.value)}>
            <option value="">{i18n.t('ui:selectATerm')}</option>
            {termOptions.map(term => <option key={term.id} value={term.id}>{termLabel(term)}</option>)}
          </select>
        </label>
        <label className="min-w-0 space-y-1">
          <span className="block text-label">{i18n.t('ui:class')}</span>
          <select name="student-list-class" className={controlClass} value={classId ?? ''} disabled={classes?.phase !== 'ready' || !classOptions.length || deactivating} onChange={event => chooseClass(event.target.value)}>
            <option value="">{i18n.t('ui:selectAClass')}</option>
            {classOptions.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        </label>
        <Button variant="primary" onClick={() => void display()} disabled={classId === null || students?.phase === 'loading' || deactivating}>
          {students?.phase === 'loading' ? i18n.t('people:loading') : i18n.t('ui:display')}
        </Button>
      </section>

      {renderRoster()}

      {dialog?.mode === 'details' && (
        <Dialog
          title={<>{i18n.t('people:studentDetails2')} <bdi>{studentName(dialog.student)}</bdi></>}
          closeLabel={i18n.t('people:closeStudentDetails')}
          returnFocusRef={returnFocus}
          fallbackFocusRef={heading}
          onClose={closeDialog}
        >
          {detail?.phase === 'error' ? <Notice error message={detail.message} onRetry={() => {
            detailClose.current?.focus();
            void loadDetail(dialog.student);
          }} />
            : detail?.phase === 'ready' ? <StudentDetail student={detail.data} />
              : <p role="status" className="text-ink-secondary">{i18n.t('people:loadingStudentDetails')}</p>}
          <div className="mt-6 flex justify-end"><Button ref={detailClose} onClick={closeDialog}>{i18n.t('ui:close')}</Button></div>
        </Dialog>
      )}

      {dialog?.mode === 'deactivate' && (
        <Dialog
          title={<>{i18n.t('people:deactivateProfile2')} <bdi>{studentName(dialog.student)}</bdi></>}
          closeLabel={i18n.t('people:closeStudentDeactivation')}
          busyMessage={deactivating ? i18n.t('people:deactivatingProfile') : undefined}
          returnFocusRef={returnFocus}
          fallbackFocusRef={heading}
          onClose={closeDialog}
        >
          <p className="rounded-control border border-warning-border bg-warning-bg px-3 py-2 text-warning-fg">
            {i18n.t('people:thisDeactivatesTheStudentProfileAcrossTheAcademy')}
          </p>
          {deactivationError && <p role="alert" className="mt-3 text-danger-fg [overflow-wrap:anywhere]">{deactivationError}</p>}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button data-dialog-initial-focus disabled={deactivating} onClick={closeDialog}>{i18n.t('ui:cancel')}</Button>
            <Button variant="destructive" disabled={deactivating} onClick={() => void deactivate()}>
              {deactivating ? i18n.t('people:deactivatingProfile') : i18n.t('people:confirmDeactivation')}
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
