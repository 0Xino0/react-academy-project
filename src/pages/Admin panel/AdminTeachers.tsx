import { numberLabel } from '../../i18n/presentation';
import i18n from '../../i18n/index.ts';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Pencil, Plus, RefreshCw, UserX } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import AdminSidebar from '../../components/AdminSidebar';
import AppShell from '../../components/AppShell';
import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
import { useSession } from '../../hooks/useSession';
import { getTeachers, updateTeacherSalary, deleteTeacher } from '../../services/api';
import { peopleError } from '../../services/people';
import type { ApiTeacher } from '../../types/teachers';

type TeachersList =
  | { phase: 'loading' }
  | { phase: 'error'; message: string }
  | { phase: 'ready'; teachers: ApiTeacher[] };

type Action = 'salary' | 'deactivate';

function teacherName({ user }: ApiTeacher) {
  return `${user.first_name} ${user.last_name}`.trim();
}

function TeacherContact({ teacher }: { teacher: ApiTeacher }) {
  return (
    <dl className="space-y-1 text-ink-secondary">
      <dt className="sr-only">{i18n.t('people:phone')}</dt>
      <dd><bdi dir="ltr" className="tabular-nums [overflow-wrap:anywhere]">{teacher.user.phone}</bdi></dd>
      <dt className="sr-only">{i18n.t('people:email')}</dt>
      <dd><bdi dir="ltr" className="[overflow-wrap:anywhere]">{teacher.user.email}</bdi></dd>
    </dl>
  );
}

function TeacherSalary({ salary }: { salary: ApiTeacher['salary'] }) {
  if (salary === null) return <span className="text-ink-secondary">{i18n.t('people:notSet')}</span>;

  return <bdi dir="ltr" className="tabular-nums [overflow-wrap:anywhere]">{numberLabel(BigInt(salary))}</bdi>;
}

function TeacherActions({ teacher, disabled, onOpen }: {
  teacher: ApiTeacher;
  disabled: boolean;
  onOpen(teacher: ApiTeacher, mode: Action, trigger: HTMLButtonElement): void;
}) {
  const name = teacherName(teacher);

  return (
    <div className="flex flex-wrap gap-1">
      <Button
        variant="quiet"
        aria-label={i18n.t('people:teacherSalaryEdit', { name: name })}
        title={i18n.t('people:editSalary')}
        disabled={disabled}
        onClick={event => onOpen(teacher, 'salary', event.currentTarget)}
      >
        <Pencil size={16} aria-hidden="true" />
        <span className="md:sr-only">{i18n.t('people:editSalary')}</span>
      </Button>
      <Button
        variant="quiet"
        aria-label={i18n.t('people:deactivateNamedProfile', { name: name })}
        title={i18n.t('people:deactivateProfile')}
        disabled={disabled}
        onClick={event => onOpen(teacher, 'deactivate', event.currentTarget)}
      >
        <UserX size={16} aria-hidden="true" />
        <span className="md:sr-only">{i18n.t('people:deactivateProfile')}</span>
      </Button>
    </div>
  );
}

export default function Teachers() {
  const userId = useSession()?.user.id;
  const version = useRef(0);
  const submitting = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const returnFocusRef = useRef<HTMLButtonElement | null>(null);
  const [list, setList] = useState<TeachersList>({ phase: 'loading' });
  const [selected, setSelected] = useState<{ teacher: ApiTeacher; mode: Action } | null>(null);
  const [salary, setSalary] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const pendingLabel = selected?.mode === 'deactivate' ? i18n.t('people:deactivatingProfile') : i18n.t('people:savingSalary');

  useEffect(() => {
    const current = ++version.current;
    submitting.current = false;
    setList({ phase: 'loading' });
    setSelected(null);
    setFormError(null);
    setBusy(false);

    getTeachers().then(response => {
      if (current === version.current) setList({ phase: 'ready', teachers: response.data });
    }).catch(error => {
      if (current === version.current) setList({ phase: 'error', message: peopleError(error) });
    });

    return () => { version.current += 1; };
  }, [revision, userId]);

  const reload = () => {
    headingRef.current?.focus();
    setRevision(value => value + 1);
  };

  const open = (teacher: ApiTeacher, mode: Action, trigger: HTMLButtonElement) => {
    returnFocusRef.current = trigger;
    setSelected({ teacher, mode });
    setSalary(teacher.salary ?? '');
    setFormError(null);
  };

  const close = () => {
    if (!submitting.current) setSelected(null);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected || submitting.current || list.phase !== 'ready') return;

    const current = version.current;
    const { teacher, mode } = selected;
    submitting.current = true;
    setBusy(true);
    setFormError(null);

    try {
      if (mode === 'salary') {
        const response = await updateTeacherSalary(teacher.id, { salary });
        if (current !== version.current) return;
        setList({ phase: 'ready', teachers: list.teachers.map(row => row.id === teacher.id ? response.data : row) });
        toast.success(i18n.t('people:teacherSalaryUpdated'));
      } else {
        await deleteTeacher(teacher.id);
        if (current !== version.current) return;
        setList({ phase: 'ready', teachers: list.teachers.filter(row => row.id !== teacher.id) });
        toast.success(i18n.t('people:teacherProfileDeactivated'));
      }

      setSelected(null);
    } catch (error) {
      if (current === version.current) setFormError(peopleError(error));
    } finally {
      if (current === version.current) {
        submitting.current = false;
        setBusy(false);
      }
    }
  };

  return (
    <AppShell navigation={onNavigate => <AdminSidebar responsive onNavigate={onNavigate} />}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 ref={headingRef} id="teachers-heading" tabIndex={-1} className="text-page-title lg:text-page-title-wide">{i18n.t('ui:teachers')}</h1>
        <div className="flex flex-wrap gap-2">
          {list.phase !== 'error' && (
            <Button onClick={reload} disabled={list.phase === 'loading' || busy}>
              <RefreshCw size={16} aria-hidden="true" />
              {i18n.t('people:reloadTeachers')}
            </Button>
          )}
          <Link
            to="/admin/teachers/new"
            className="academy-focus inline-flex min-h-control items-center justify-center gap-2 rounded-control border border-primary bg-primary px-3 py-2 text-label text-on-primary transition-colors duration-surface ease-academy hover:border-primary-hover hover:bg-primary-hover active:bg-primary-active motion-reduce:transition-none"
          >
            <Plus size={20} aria-hidden="true" />
            {i18n.t('people:addTeacher')}
          </Link>
        </div>
      </div>

      {list.phase === 'loading' ? (
        <div className="rounded-panel border border-divider bg-surface p-4 sm:p-6">
          <p role="status" className="text-ink-secondary">{i18n.t('people:loadingTeachers')}</p>
        </div>
      ) : list.phase === 'error' ? (
        <div className="space-y-3 rounded-panel border border-danger-border bg-danger-bg p-4 text-danger-fg sm:p-6">
          <p role="alert" className="[overflow-wrap:anywhere]">{list.message}</p>
          <Button onClick={reload}>{i18n.t('ui:retry')}</Button>
        </div>
      ) : list.teachers.length === 0 ? (
        <div className="rounded-panel border border-divider bg-surface p-4 sm:p-6">
          <h2 className="text-section-title">{i18n.t('people:noActiveTeacherProfiles')}</h2>
        </div>
      ) : (
        <div className="rounded-panel border border-divider bg-surface">
          <ul aria-label={i18n.t('people:activeTeacherProfiles')} className="divide-y divide-divider md:hidden">
            {list.teachers.map(teacher => (
              <li key={teacher.id} className="min-w-0 space-y-3 px-4 py-3">
                <h2 className="text-section-title [overflow-wrap:anywhere]"><bdi>{teacherName(teacher)}</bdi></h2>
                <TeacherContact teacher={teacher} />
                <div>
                  <p className="text-label text-ink-secondary">{i18n.t('people:salary')}</p>
                  <TeacherSalary salary={teacher.salary} />
                </div>
                <TeacherActions teacher={teacher} disabled={busy} onOpen={open} />
              </li>
            ))}
          </ul>
          <table aria-label={i18n.t('people:activeTeacherProfiles')} className="hidden w-full table-fixed border-collapse md:table">
            <colgroup>
              <col className="w-[26%]" />
              <col />
              <col className="w-[24%]" />
              <col className="w-[7.5rem]" />
            </colgroup>
            <thead className="border-b border-divider bg-surface-subtle text-ink-secondary">
              <tr>
                <th scope="col" className="rounded-ss-panel px-4 py-3 text-start text-label font-semibold">{i18n.t('ui:name')}</th>
                <th scope="col" className="px-3 py-3 text-start text-label font-semibold">{i18n.t('people:contact')}</th>
                <th scope="col" className="px-3 py-3 text-start text-label font-semibold">{i18n.t('people:salary')}</th>
                <th scope="col" className="rounded-se-panel px-3 py-3 text-start text-label font-semibold">{i18n.t('ui:actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-divider">
              {list.teachers.map(teacher => (
                <tr key={teacher.id}>
                  <th scope="row" className="px-4 py-3 text-start text-label font-semibold">
                    <bdi className="[overflow-wrap:anywhere]">{teacherName(teacher)}</bdi>
                  </th>
                  <td className="px-3 py-3 text-label"><TeacherContact teacher={teacher} /></td>
                  <td className="px-3 py-3 text-label"><TeacherSalary salary={teacher.salary} /></td>
                  <td className="px-3 py-3"><TeacherActions teacher={teacher} disabled={busy} onOpen={open} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <Dialog
          title={<>{selected.mode === 'salary' ? i18n.t('people:editSalary') : i18n.t('people:deactivateTeacherProfile')} — <bdi>{teacherName(selected.teacher)}</bdi></>}
          closeLabel={i18n.t('people:closeTeacherDialog')}
          busyMessage={busy ? pendingLabel : undefined}
          returnFocusRef={returnFocusRef}
          fallbackFocusRef={headingRef}
          onClose={close}
        >
          <form onSubmit={submit} className="space-y-4">
            {selected.mode === 'salary' ? (
              <div className="space-y-1.5">
                <label htmlFor="teacher-salary" className="block text-label">{i18n.t('people:salary')}</label>
                <input
                  id="teacher-salary"
                  type="number"
                  inputMode="numeric"
                  name="salary"
                  min="0"
                  step="1"
                  required
                  disabled={busy}
                  data-dialog-initial-focus
                  aria-describedby="teacher-salary-hint"
                  value={salary}
                  onChange={event => setSalary(event.target.value)}
                  className="academy-focus block min-h-control w-full min-w-0 rounded-control border border-control-border bg-surface px-3 py-2 text-body text-ink disabled:bg-disabled-surface disabled:text-ink-muted"
                />
                <p id="teacher-salary-hint" className="text-label text-ink-secondary">{i18n.t('people:enterAWholeNumberIncludingZero')}</p>
              </div>
            ) : (
              <p className="rounded-control border border-warning-border bg-warning-bg px-3 py-2 text-warning-fg">
                {i18n.t('people:thisDeactivatesTheTeacherProfileAndRemovesIts')}
              </p>
            )}
            {formError && <p role="alert" className="text-danger-fg [overflow-wrap:anywhere]">{formError}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button data-dialog-initial-focus={selected.mode === 'deactivate' ? true : undefined} disabled={busy} onClick={close}>
                {i18n.t('ui:cancel')}
              </Button>
              <Button type="submit" variant={selected.mode === 'salary' ? 'primary' : 'destructive'} disabled={busy}>
                {busy ? pendingLabel : selected.mode === 'salary' ? i18n.t('people:saveSalary') : i18n.t('people:confirmDeactivation')}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </AppShell>
  );
}
