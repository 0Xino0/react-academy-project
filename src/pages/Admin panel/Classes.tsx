import { amountLabel, dateLabel, isolateText, numberLabel, termLabel } from '../../i18n/presentation';
import i18n from '../../i18n/index.ts';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import AdminSidebar from '../../components/AdminSidebar';
import AppShell from '../../components/AppShell';
import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
import { getTerms, getClassesByTermId, getCourses, getTeachers, createClass, updateClass, deleteClass } from '../../services/api';
import { academicErrorMessage } from '../../services/academics';
import type { Term } from '../../types/Terms';
import type { Class, ClassFormData } from '../../types/classes';
import type { Course } from '../../types/Courses';
import type { ApiTeacher } from '../../types/teachers';

type Load<T> = { phase: 'loading' } | { phase: 'error'; message: string } | { phase: 'ready'; data: T };
type Action = 'details' | 'edit' | 'delete';
type ClassDialog = { mode: 'create' } | { mode: Action; row: Class };
type Draft = Record<keyof ClassFormData, string>;
type DateField = 'start_date' | 'end_date' | 'startRegistration_Date' | 'endRegistration_Date';
type EditorOptions = { courses: Course[]; teachers: ApiTeacher[] };

const emptyDraft: Draft = {
  name: '',
  term_id: '',
  course_id: '',
  teacher_id: '',
  start_date: '',
  end_date: '',
  startRegistration_Date: '',
  endRegistration_Date: '',
  capacity: '',
  tuition_fee: '',
};

const dateFields: { name: DateField; label: string }[] = [
  { name: 'start_date', get label() { return i18n.t('academics:startDate'); } },
  { name: 'end_date', get label() { return i18n.t('academics:endDate'); } },
  { name: 'startRegistration_Date', get label() { return i18n.t('academics:registrationStart'); } },
  { name: 'endRegistration_Date', get label() { return i18n.t('academics:registrationEnd'); } },
];
const controlClass = 'academy-focus block min-h-control w-full min-w-0 rounded-control border border-control-border bg-surface px-3 py-2 text-body text-ink disabled:bg-disabled-surface disabled:text-ink-muted';

function profileName(teacher: ApiTeacher) {
  return [teacher.user.first_name, teacher.user.last_name].join(' ');
}

function teacherLabel(row: Class) {
  return row.teacher ? profileName(row.teacher) : i18n.t('ui:unavailableTeacher');
}

function ClassDate({ row, name }: { row: Class; name: DateField }) {
  const display = dateLabel(row[name]);
  if (!display || display === '—') return <span>—</span>;

  return <time dir="ltr" dateTime={row[name]} className="whitespace-nowrap tabular-nums">{display}</time>;
}

function Tuition({ row }: { row: Class }) {
  return <bdi dir="ltr" className="tabular-nums [overflow-wrap:anywhere]">${amountLabel(row.tuition_fee)}</bdi>;
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-label text-ink-secondary">{label}</dt>
      <dd className="mt-1 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function Notice({ children, error, onRetry }: { children: ReactNode; error?: boolean; onRetry?: () => void }) {
  return (
    <div className={'space-y-3 rounded-panel border p-4 sm:p-6 ' + (error
      ? 'border-danger-border bg-danger-bg text-danger-fg'
      : 'border-divider bg-surface text-ink-secondary')}>
      <p role={error ? 'alert' : 'status'} className="[overflow-wrap:anywhere]">{children}</p>
      {onRetry && <Button onClick={onRetry}>{i18n.t('ui:retry')}</Button>}
    </div>
  );
}

type RowProps = {
  row: Class;
  onOpen(mode: Action, row: Class, trigger: HTMLButtonElement): void;
};

function ClassIdentity({ row, onOpen }: RowProps) {
  return (
    <>
      <button
        type="button"
        aria-label={i18n.t('academics:namedClassDetails', { name: row.name })}
        onClick={event => onOpen('details', row, event.currentTarget)}
        className="academy-focus inline-flex min-h-control max-w-full items-center rounded-control text-start font-semibold text-primary underline decoration-primary/50 underline-offset-4 hover:decoration-primary"
      >
        <bdi className="min-w-0 [overflow-wrap:anywhere]">{row.name}</bdi>
      </button>
      <p className="text-label font-normal text-ink-secondary">
        <bdi className="[overflow-wrap:anywhere]">{row.course?.title ?? i18n.t('academics:unavailableCourse')}</bdi>
      </p>
    </>
  );
}

function ClassActions({ row, onOpen }: RowProps) {
  return (
    <div className="flex flex-wrap gap-1">
      <Button variant="quiet" aria-label={i18n.t('academics:editNamedClass', { name: row.name })} title={i18n.t('academics:editClass')} onClick={event => onOpen('edit', row, event.currentTarget)}>
        <Pencil size={16} aria-hidden="true" />
        <span className="md:sr-only">{i18n.t('ui:edit')}</span>
      </Button>
      <Button variant="quiet" aria-label={i18n.t('academics:deleteNamedClass', { name: row.name })} title={i18n.t('academics:deleteClass')} onClick={event => onOpen('delete', row, event.currentTarget)}>
        <Trash2 size={16} aria-hidden="true" />
        <span className="md:sr-only">{i18n.t('ui:delete')}</span>
      </Button>
    </div>
  );
}

function ClassRows({ rows, onOpen }: { rows: Class[]; onOpen: RowProps['onOpen'] }) {
  const headers = [i18n.t('academics:classAndCourse'), i18n.t('ui:teacher'), i18n.t('academics:classDates'), i18n.t('academics:tuitionFee'), i18n.t('ui:actions')];

  return (
    <div className="rounded-panel border border-divider bg-surface">
      <ul aria-label={i18n.t('ui:classes')} className="divide-y divide-divider md:hidden">
        {rows.map(row => (
          <li key={row.id} className="min-w-0 space-y-3 px-4 py-3">
            <div><ClassIdentity row={row} onOpen={onOpen} /></div>
            <dl className="grid grid-cols-2 gap-3">
              <Detail label={i18n.t('ui:teacher')}><bdi>{teacherLabel(row)}</bdi></Detail>
              <Detail label={i18n.t('academics:tuitionFee')}><Tuition row={row} /></Detail>
              <Detail label={i18n.t('academics:startDate')}><ClassDate row={row} name="start_date" /></Detail>
              <Detail label={i18n.t('academics:endDate')}><ClassDate row={row} name="end_date" /></Detail>
            </dl>
            <ClassActions row={row} onOpen={onOpen} />
          </li>
        ))}
      </ul>
      <table aria-labelledby="classes-heading" className="hidden w-full table-fixed border-collapse md:table">
        <colgroup>
          <col />
          <col className="w-[20%]" />
          <col className="w-[18%]" />
          <col className="w-[16%]" />
          <col className="w-[7.5rem]" />
        </colgroup>
        <thead className="border-b border-divider bg-surface-subtle text-ink-secondary">
          <tr>
            {headers.map(header => (
              <th key={header} scope="col" className="px-3 py-3 text-start text-label font-semibold first:rounded-ss-panel last:rounded-se-panel">{header}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-divider">
          {rows.map(row => (
            <tr key={row.id}>
              <th scope="row" className="px-3 py-2 text-start text-label"><ClassIdentity row={row} onOpen={onOpen} /></th>
              <td className="px-3 py-3 text-label text-ink-secondary"><bdi className="[overflow-wrap:anywhere]">{teacherLabel(row)}</bdi></td>
              <td className="space-y-1 px-3 py-3 text-label text-ink-secondary">
                <p><span className="sr-only">{i18n.t('academics:startDate2')} </span><ClassDate row={row} name="start_date" /></p>
                <p><span className="sr-only">{i18n.t('academics:endDate2')} </span><ClassDate row={row} name="end_date" /></p>
              </td>
              <td className="px-3 py-3 text-label"><Tuition row={row} /></td>
              <td className="px-3 py-3"><ClassActions row={row} onOpen={onOpen} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ClassEditor({ draft, update, terms, options, editing, busy, error, onRetry, onSubmit, onClose }: {
  draft: Draft;
  update(name: keyof Draft, value: string): void;
  terms: Term[];
  options: Load<EditorOptions>;
  editing: Class | null;
  busy: boolean;
  error: string | null;
  onRetry(): void;
  onSubmit(event: FormEvent<HTMLFormElement>): void;
  onClose(): void;
}) {
  const data = options.phase === 'ready' ? options.data : null;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {options.phase === 'loading' && <p role="status" className="text-ink-secondary">{i18n.t('academics:loadingCoursesAndTeachers')}</p>}
      {options.phase === 'error' && <Notice error onRetry={onRetry}>{options.message}</Notice>}
      {error && <p role="alert" className="text-danger-fg [overflow-wrap:anywhere]">{error}</p>}
      <fieldset disabled={busy || !data} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <label className="min-w-0 space-y-1">
          <span className="block text-label">{i18n.t('ui:term')}</span>
          <select name="term_id" className={controlClass} required value={draft.term_id} disabled={editing !== null} onChange={event => update('term_id', event.target.value)}>
            <option value="">{i18n.t('ui:selectATerm')}</option>
            {terms.map(term => <option key={term.id} value={term.id}>{termLabel(term)}</option>)}
          </select>
        </label>
        <label className="min-w-0 space-y-1">
          <span className="block text-label">{i18n.t('academics:course')}</span>
          <select name="course_id" className={controlClass} required value={draft.course_id} onChange={event => update('course_id', event.target.value)}>
            <option value="">{i18n.t('academics:selectACourse')}</option>
            {data && draft.course_id && !data.courses.some(course => String(course.id) === draft.course_id) && (
              <option value={draft.course_id} disabled>{i18n.t('academics:unavailableCourse')}</option>
            )}
            {data?.courses.map(course => <option key={course.id} value={course.id}>{course.title}</option>)}
          </select>
        </label>
        <label className="min-w-0 space-y-1">
          <span className="block text-label">{i18n.t('ui:teacher')}</span>
          <select name="teacher_id" className={controlClass} required value={draft.teacher_id} onChange={event => update('teacher_id', event.target.value)}>
            <option value="">{i18n.t('academics:selectATeacher')}</option>
            {data && draft.teacher_id && !data.teachers.some(teacher => String(teacher.id) === draft.teacher_id) && (
              <option value={draft.teacher_id} disabled>{i18n.t('ui:unavailableTeacher')}</option>
            )}
            {data?.teachers.map(teacher => <option key={teacher.id} value={teacher.id}>{profileName(teacher)}</option>)}
          </select>
        </label>
        <label className="min-w-0 space-y-1">
          <span className="block text-label">{i18n.t('ui:className')}</span>
          <input name="name" className={controlClass} required data-dialog-initial-focus value={draft.name} onChange={event => update('name', event.target.value)} />
        </label>
        {dateFields.slice(0, 2).map(({ name, label }) => (
          <label key={name} className="min-w-0 space-y-1">
            <span className="block text-label">{label}</span>
            <input type="date" name={name} className={controlClass} required value={draft[name]} onChange={event => update(name, event.target.value)} />
          </label>
        ))}
        <label className="min-w-0 space-y-1">
          <span className="block text-label">{i18n.t('ui:capacity')}</span>
          <input type="number" name="capacity" className={controlClass} required min={Math.max(1, editing?.registrations_count ?? 0)} max="2147483647" step="1" value={draft.capacity} onChange={event => update('capacity', event.target.value)} />
        </label>
        <label className="min-w-0 space-y-1">
          <span className="block text-label">{i18n.t('academics:tuitionFee')}</span>
          <input type="number" name="tuition_fee" className={controlClass} required min="0" max="99999999.99" step="0.01" value={draft.tuition_fee} onChange={event => update('tuition_fee', event.target.value)} />
        </label>
        {dateFields.slice(2).map(({ name, label }) => (
          <label key={name} className="min-w-0 space-y-1">
            <span className="block text-label">{label}</span>
            <input type="date" name={name} className={controlClass} required value={draft[name]} onChange={event => update(name, event.target.value)} />
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap justify-end gap-2">
        <Button disabled={busy} onClick={onClose}>{i18n.t('ui:cancel')}</Button>
        <Button type="submit" variant="primary" disabled={busy || !data}>
          {busy ? i18n.t('academics:savingClass') : editing ? i18n.t('academics:updateClass') : i18n.t('academics:createClass')}
        </Button>
      </div>
    </form>
  );
}

export default function Classes() {
  const [terms, setTerms] = useState<Load<Term[]>>({ phase: 'loading' });
  const [termId, setTermId] = useState<number | null>(null);
  const [classList, setClassList] = useState<{ termId: number; result: Load<Class[]> } | null>(null);
  const [dialog, setDialog] = useState<ClassDialog | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [options, setOptions] = useState<Load<EditorOptions>>({ phase: 'loading' });
  const [optionAttempt, setOptionAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [operationError, setOperationError] = useState<string | null>(null);
  const termRequest = useRef(0);
  const classRequest = useRef(0);
  const submitting = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  const editor = dialog?.mode === 'create' || dialog?.mode === 'edit' ? dialog : null;
  const termOptions = terms.phase === 'ready' ? terms.data : [];
  const visibleList: Load<Class[]> = classList && classList.termId === termId ? classList.result : { phase: 'loading' };
  const loading = terms.phase === 'loading' || (termId !== null && visibleList.phase === 'loading');

  const loadTerms = useCallback(async () => {
    const request = ++termRequest.current;
    setTerms({ phase: 'loading' });
    try {
      const response = await getTerms();
      if (request !== termRequest.current) return;
      setTerms({ phase: 'ready', data: response.terms });
      setTermId(response.terms[0]?.id ?? null);
    } catch (error) {
      if (request === termRequest.current) setTerms({ phase: 'error', message: academicErrorMessage(error, i18n.t('ui:couldNotLoadTerms')) });
    }
  }, []);

  const loadClasses = useCallback(async (selectedId: number, showLoading = true) => {
    const request = ++classRequest.current;
    if (showLoading) setClassList({ termId: selectedId, result: { phase: 'loading' } });
    try {
      const response = await getClassesByTermId(selectedId);
      if (request === classRequest.current) setClassList({ termId: selectedId, result: { phase: 'ready', data: response.classes } });
    } catch (error) {
      if (request === classRequest.current) {
        setClassList({ termId: selectedId, result: { phase: 'error', message: academicErrorMessage(error, i18n.t('ui:couldNotLoadClasses')) } });
      }
    }
  }, []);

  useEffect(() => {
    void loadTerms();
    return () => { termRequest.current += 1; };
  }, [loadTerms]);

  useEffect(() => {
    if (termId !== null) void loadClasses(termId);
    return () => { classRequest.current += 1; };
  }, [termId, loadClasses]);

  useEffect(() => {
    if (!editor) return;

    let active = true;
    Promise.all([getCourses(), getTeachers()]).then(([courses, teachers]) => {
      if (active) setOptions({ phase: 'ready', data: { courses: courses.data, teachers: teachers.data } });
    }).catch(error => {
      if (active) setOptions({ phase: 'error', message: academicErrorMessage(error, i18n.t('academics:couldNotLoadCoursesAndTeachers')) });
    });
    return () => { active = false; };
  }, [editor, optionAttempt]);

  function openCreate(trigger: HTMLButtonElement) {
    returnFocus.current = trigger;
    setOperationError(null);
    setDraft(emptyDraft);
    setOptions({ phase: 'loading' });
    setDialog({ mode: 'create' });
  }

  function openRow(mode: Action, row: Class, trigger: HTMLButtonElement) {
    returnFocus.current = trigger;
    setOperationError(null);
    if (mode === 'edit') {
      setDraft({
        name: row.name,
        term_id: String(row.term_id),
        course_id: String(row.course_id),
        teacher_id: String(row.teacher_id),
        start_date: row.start_date,
        end_date: row.end_date,
        startRegistration_Date: row.startRegistration_Date,
        endRegistration_Date: row.endRegistration_Date,
        capacity: String(row.capacity),
        tuition_fee: String(row.tuition_fee),
      });
      setOptions({ phase: 'loading' });
    }
    setDialog({ mode, row });
  }

  function close() {
    if (!submitting.current) setDialog(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || submitting.current || options.phase !== 'ready') return;
    if (Object.values(draft).some(value => value === '')) {
      setOperationError(i18n.t('academics:pleaseFillInAllRequiredFields'));
      return;
    }

    const payload: ClassFormData = {
      ...draft,
      term_id: Number(draft.term_id),
      course_id: Number(draft.course_id),
      teacher_id: Number(draft.teacher_id),
      capacity: Number(draft.capacity),
      tuition_fee: Number(draft.tuition_fee),
    };

    submitting.current = true;
    setBusy(true);
    setOperationError(null);
    try {
      if (editor.mode === 'edit') {
        await updateClass(editor.row, payload);
        toast.success(i18n.t('academics:classUpdatedSuccessfully'));
      } else {
        await createClass(payload);
        toast.success(i18n.t('academics:classCreatedSuccessfully'));
      }
      if (termId !== null) await loadClasses(termId, false);
      setDialog(null);
    } catch (error) {
      setOperationError(academicErrorMessage(error, i18n.t('academics:couldNotSaveTheClass')));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function archive() {
    if (dialog?.mode !== 'delete' || submitting.current) return;

    submitting.current = true;
    setBusy(true);
    setOperationError(null);
    try {
      await deleteClass(dialog.row);
      toast.success(i18n.t('academics:classArchivedActiveEnrollmentsAndSchedulesClosed'));
      if (termId !== null) await loadClasses(termId, false);
      setDialog(null);
    } catch (error) {
      setOperationError(academicErrorMessage(error, i18n.t('academics:couldNotArchiveTheClass')));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <AppShell navigation={onNavigate => <AdminSidebar responsive onNavigate={onNavigate} />}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="w-full min-w-0 space-y-3 sm:w-auto">
          <h1 ref={heading} id="classes-heading" tabIndex={-1} className="text-page-title lg:text-page-title-wide">{i18n.t('ui:classes')}</h1>
          <label className="block max-w-xs space-y-1">
            <span className="block text-label">{i18n.t('ui:term')}</span>
            <select
              name="class-list-term"
              className={controlClass}
              value={termId ?? ''}
              disabled={loading || !termOptions.length || !!dialog}
              onChange={event => setTermId(Number(event.target.value))}
            >
              {termOptions.length === 0 && <option value="">{terms.phase === 'loading' ? i18n.t('ui:loadingTermsShort') : i18n.t('academics:noTermsAvailable2')}</option>}
              {termOptions.map(term => <option key={term.id} value={term.id}>{termLabel(term)}</option>)}
            </select>
          </label>
        </div>
        <Button variant="primary" disabled={loading || termId === null || !!dialog} onClick={event => openCreate(event.currentTarget)}>
          <Plus size={20} aria-hidden="true" />
          {i18n.t('academics:addClass')}
        </Button>
      </div>

      {terms.phase === 'loading' ? <Notice>{i18n.t('ui:loadingTermsShort')}</Notice>
        : terms.phase === 'error' ? (
          <Notice error onRetry={() => {
            heading.current?.focus();
            void loadTerms();
          }}>{terms.message}</Notice>
        ) : termId === null ? <Notice>{i18n.t('ui:noTermsAvailable')}</Notice>
          : visibleList.phase === 'loading' ? <Notice>{i18n.t('ui:loadingClassesShort')}</Notice>
            : visibleList.phase === 'error' ? (
              <Notice error onRetry={() => {
                heading.current?.focus();
                void loadClasses(termId);
              }}>{visibleList.message}</Notice>
            ) : visibleList.data.length === 0 ? <Notice>{i18n.t('ui:noClassesFoundForThisTerm')}</Notice>
              : <ClassRows rows={visibleList.data} onOpen={openRow} />}

      {editor && (
        <Dialog
          title={editor.mode === 'edit' ? i18n.t('academics:editClass') : i18n.t('academics:addNewClass')}
          closeLabel={i18n.t('academics:closeClassEditor')}
          busyMessage={busy ? i18n.t('academics:savingClass') : undefined}
          returnFocusRef={returnFocus}
          fallbackFocusRef={heading}
          onClose={close}
        >
          <ClassEditor
            draft={draft}
            update={(name, value) => setDraft(current => ({ ...current, [name]: value }))}
            terms={termOptions}
            options={options}
            editing={editor.mode === 'edit' ? editor.row : null}
            busy={busy}
            error={operationError}
            onRetry={() => {
              setOptions({ phase: 'loading' });
              setOptionAttempt(attempt => attempt + 1);
            }}
            onSubmit={save}
            onClose={close}
          />
        </Dialog>
      )}

      {dialog?.mode === 'details' && (
        <Dialog title={i18n.t('academics:classInformation')} closeLabel={i18n.t('academics:closeClassInformation')} returnFocusRef={returnFocus} fallbackFocusRef={heading} onClose={close}>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Detail label={i18n.t('ui:className')}><bdi>{dialog.row.name}</bdi></Detail>
            <Detail label={i18n.t('academics:course')}><bdi>{dialog.row.course?.title ?? i18n.t('academics:unavailableCourse')}</bdi></Detail>
            <Detail label={i18n.t('ui:teacher')}><bdi>{teacherLabel(dialog.row)}</bdi></Detail>
            <Detail label={i18n.t('ui:capacity')}>{numberLabel(dialog.row.capacity)} {i18n.t('academics:students')}</Detail>
            {dateFields.map(({ name, label }) => (
              <Detail key={name} label={label}><ClassDate row={dialog.row} name={name} /></Detail>
            ))}
            <Detail label={i18n.t('academics:tuitionFee')}><Tuition row={dialog.row} /></Detail>
            <Detail label={i18n.t('ui:term')}>{dialog.row.term ? termLabel(dialog.row.term) : '—'}</Detail>
          </dl>
          <div className="mt-6 flex justify-end"><Button onClick={close}>{i18n.t('ui:close')}</Button></div>
        </Dialog>
      )}

      {dialog?.mode === 'delete' && (
        <Dialog
          title={i18n.t('academics:deleteClass')}
          closeLabel={i18n.t('academics:closeClassDeletion')}
          busyMessage={busy ? i18n.t('academics:archivingClass') : undefined}
          returnFocusRef={returnFocus}
          fallbackFocusRef={heading}
          onClose={close}
        >
          <div className="space-y-2 rounded-control border border-warning-border bg-warning-bg px-3 py-2 text-warning-fg [overflow-wrap:anywhere]">
            <p>{i18n.t('academics:archiveClassWarning', { name: isolateText(dialog.row.name) })}</p>
            <p>{i18n.t('academics:activeEnrollmentsCount', { count: dialog.row.registrations_count })}</p>
            <p>{i18n.t('academics:theOutstandingBalanceForThisClassWillBe')}</p>
            <p>{i18n.t('academics:theClassWillBeArchivedAndHistoricalRecords')}</p>
          </div>
          {operationError && <p role="alert" className="mt-3 text-danger-fg [overflow-wrap:anywhere]">{operationError}</p>}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button data-dialog-initial-focus disabled={busy} onClick={close}>{i18n.t('ui:cancel')}</Button>
            <Button variant="destructive" disabled={busy} onClick={() => void archive()}>
              {busy ? i18n.t('academics:deleting2') : i18n.t('academics:confirmClassDeletionAndCancelEnrollments')}
            </Button>
          </div>
        </Dialog>
      )}
    </AppShell>
  );
}
