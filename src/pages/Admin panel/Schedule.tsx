import { isolateText, termLabel, timeLabel, weekdayLabel } from '../../i18n/presentation';
import i18n from '../../i18n/index.ts';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import AdminSidebar from '../../components/AdminSidebar';
import AppShell from '../../components/AppShell';
import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
import { getTerms, getSchedules, getClassesByTermId, createSchedule, updateSchedule, deleteSchedule } from '../../services/api';
import { timeForInput } from '../../services/calendar';
import { scheduleErrorMessage } from '../../services/schedules';
import type { ApiSchedule, ApiScheduleFormData } from '../../types/Schedule';
import type { Term } from '../../types/Terms';
import type { Class } from '../../types/classes';

type Load<T> = { phase: 'loading' } | { phase: 'error'; message: string } | { phase: 'ready'; data: T };
type TermLoad<T> = { termId: number; result: Load<T> };
type RowAction = 'edit' | 'delete';
type ScheduleDialog = { mode: 'create' } | { mode: RowAction; row: ApiSchedule };
type TimeField = 'start_time' | 'end_time';

const defaultDraft: ApiScheduleFormData = { day_of_week: 'monday', start_time: '00:00', end_time: '00:00' };
const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const timeFields: { name: TimeField; label: string }[] = [
  { name: 'start_time', get label() { return i18n.t('scheduling:startTime'); } },
  { name: 'end_time', get label() { return i18n.t('scheduling:endTime'); } },
];
const controlClass = 'academy-focus block min-h-control w-full min-w-0 rounded-control border border-control-border bg-surface px-3 py-2 text-body text-ink disabled:bg-disabled-surface disabled:text-ink-muted';

function ScheduleDay({ row }: { row: ApiSchedule }) {
  return <span>{weekdayLabel(row.day_of_week)}</span>;
}

function ScheduleTime({ row, name }: { row: ApiSchedule; name: TimeField }) {
  const display = timeLabel(row[name]);
  if (!display || display === '—') return <span>—</span>;

  return <time dir="ltr" dateTime={timeForInput(row[name])} className="whitespace-nowrap tabular-nums">{display}</time>;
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
  row: ApiSchedule;
  onOpen(mode: RowAction, row: ApiSchedule, trigger: HTMLButtonElement): void;
};

function RowActions({ row, onOpen }: RowProps) {
  const slot = i18n.t('scheduling:scheduleSlot', {
    name: isolateText(row.class.name), day: weekdayLabel(row.day_of_week), time: isolateText(timeLabel(row.start_time)),
  });

  return (
    <div className="flex flex-wrap gap-1">
      <Button variant="quiet" title={i18n.t('scheduling:editSchedule')} aria-label={i18n.t('scheduling:editNamedSchedule', { name: slot })} onClick={event => onOpen('edit', row, event.currentTarget)}>
        <Pencil size={16} aria-hidden="true" />
        <span className="md:sr-only">{i18n.t('ui:edit')}</span>
      </Button>
      <Button variant="quiet" title={i18n.t('scheduling:deleteSchedule')} aria-label={i18n.t('scheduling:deleteNamedSchedule', { name: slot })} onClick={event => onOpen('delete', row, event.currentTarget)}>
        <Trash2 size={16} aria-hidden="true" />
        <span className="md:sr-only">{i18n.t('ui:delete')}</span>
      </Button>
    </div>
  );
}

function ScheduleRows({ rows, onOpen }: { rows: ApiSchedule[]; onOpen: RowProps['onOpen'] }) {
  const headers = [i18n.t('ui:className'), i18n.t('scheduling:dayOfWeek'), i18n.t('scheduling:startTime'), i18n.t('scheduling:endTime'), i18n.t('ui:actions')];

  return (
    <div className="rounded-panel border border-divider bg-surface">
      <ul aria-label={i18n.t('ui:schedule')} className="divide-y divide-divider md:hidden">
        {rows.map(row => (
          <li key={row.id} className="min-w-0 space-y-3 px-4 py-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="text-section-title [overflow-wrap:anywhere]"><bdi>{row.class.name}</bdi></h2>
              <span className="rounded-badge bg-surface-subtle px-2 py-1 text-label text-ink-secondary"><ScheduleDay row={row} /></span>
            </div>
            <dl className="grid grid-cols-2 gap-3">
              {timeFields.map(({ name, label }) => (
                <div key={name}>
                  <dt className="text-label text-ink-secondary">{label}</dt>
                  <dd className="mt-1"><ScheduleTime row={row} name={name} /></dd>
                </div>
              ))}
            </dl>
            <RowActions row={row} onOpen={onOpen} />
          </li>
        ))}
      </ul>

      <table aria-labelledby="schedule-heading" className="hidden w-full table-fixed border-collapse md:table">
        <colgroup>
          <col />
          <col className="w-[17%]" />
          <col className="w-[16%]" />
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
              <th scope="row" className="px-3 py-3 text-start text-label font-semibold"><bdi className="[overflow-wrap:anywhere]">{row.class.name}</bdi></th>
              <td className="px-3 py-3 text-ink-secondary"><ScheduleDay row={row} /></td>
              {timeFields.map(({ name }) => (
                <td key={name} className="px-3 py-3 text-ink-secondary"><ScheduleTime row={row} name={name} /></td>
              ))}
              <td className="px-3 py-3"><RowActions row={row} onOpen={onOpen} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ScheduleEditor({ terms, termId, classId, classes, draft, editing, busy, error, onTerm, onClass, onField, onRetry, onClose, onSubmit }: {
  terms: Term[];
  termId: number | null;
  classId: string;
  classes: Load<Class[]>;
  draft: ApiScheduleFormData;
  editing: ApiSchedule | null;
  busy: boolean;
  error: string | null;
  onTerm(value: string): void;
  onClass(value: string): void;
  onField(name: keyof ApiScheduleFormData, value: string): void;
  onRetry(): void;
  onClose(): void;
  onSubmit(event: FormEvent<HTMLFormElement>): void;
}) {
  const termControl = useRef<HTMLSelectElement>(null);
  const creating = !editing;
  const choices = classes.phase === 'ready' ? classes.data : [];
  const canChooseClass = creating && termId !== null && choices.length > 0;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <p role="alert" className="rounded-control border border-danger-border bg-danger-bg px-3 py-2 text-danger-fg [overflow-wrap:anywhere]">{error}</p>}
      <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <label className="min-w-0 space-y-1">
          <span className="block text-label">{i18n.t('ui:term')}</span>
          <select ref={termControl} name="term_id" className={controlClass} required disabled={!creating} data-dialog-initial-focus={creating ? true : undefined} value={termId ?? ''} onChange={event => onTerm(event.target.value)}>
            <option value="">{i18n.t('ui:selectATerm')}</option>
            {terms.map(term => <option key={term.id} value={term.id}>{termLabel(term)}</option>)}
          </select>
        </label>

        <label className="min-w-0 space-y-1">
          <span className="block text-label">{i18n.t('ui:class')}</span>
          <select name="class_id" className={controlClass} required disabled={!canChooseClass} value={classId} onChange={event => onClass(event.target.value)}>
            {editing ? <option value={editing.class_id}>{editing.class.name}</option> : (
              <>
                <option value="">{i18n.t('ui:selectAClass')}</option>
                {choices.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
              </>
            )}
          </select>
        </label>

        {creating && termId !== null && classes.phase === 'loading' && (
          <p role="status" className="text-label text-ink-secondary sm:col-span-2">{i18n.t('ui:loadingClassesShort')}</p>
        )}
        {creating && termId !== null && classes.phase === 'error' && (
          <div className="sm:col-span-2">
            <Notice error onRetry={() => {
              termControl.current?.focus();
              onRetry();
            }}>{classes.message}</Notice>
          </div>
        )}
        {creating && termId !== null && classes.phase === 'ready' && choices.length === 0 && (
          <p role="status" className="text-label text-ink-secondary sm:col-span-2">{i18n.t('ui:noClassesFoundForThisTerm')}</p>
        )}

        <label className="min-w-0 space-y-1 sm:col-span-2">
          <span className="block text-label">{i18n.t('scheduling:dayOfWeek')}</span>
          <select name="day_of_week" className={controlClass} data-dialog-initial-focus={editing ? true : undefined} value={draft.day_of_week} onChange={event => onField('day_of_week', event.target.value)}>
            {days.map(day => <option key={day} value={day}>{weekdayLabel(day)}</option>)}
          </select>
        </label>

        {timeFields.map(({ name, label }) => (
          <label key={name} className="min-w-0 space-y-1">
            <span className="block text-label">{label}</span>
            <input name={name} type="time" step="1" required className={controlClass} value={draft[name]} onChange={event => onField(name, event.target.value)} />
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap justify-end gap-2">
        <Button disabled={busy} onClick={onClose}>{i18n.t('ui:cancel')}</Button>
        <Button type="submit" variant="primary" disabled={busy || (creating && (!canChooseClass || !classId))}>
          {busy ? i18n.t('scheduling:savingSchedule') : editing ? i18n.t('scheduling:updateSchedule') : i18n.t('scheduling:createSchedule')}
        </Button>
      </div>
    </form>
  );
}

export default function Schedule() {
  const [terms, setTerms] = useState<Load<Term[]>>({ phase: 'loading' });
  const [termId, setTermId] = useState<number | null>(null);
  const [scheduleList, setScheduleList] = useState<TermLoad<ApiSchedule[]> | null>(null);
  const [classList, setClassList] = useState<TermLoad<Class[]> | null>(null);
  const [classId, setClassId] = useState('');
  const [dialog, setDialog] = useState<ScheduleDialog | null>(null);
  const [draft, setDraft] = useState<ApiScheduleFormData>(defaultDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const termRequest = useRef(0);
  const scheduleRequest = useRef(0);
  const classRequest = useRef(0);
  const submitting = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  const editor = dialog?.mode === 'create' || dialog?.mode === 'edit' ? dialog : null;
  const termOptions = terms.phase === 'ready' ? terms.data : [];
  const visibleSchedules: Load<ApiSchedule[]> = scheduleList && scheduleList.termId === termId ? scheduleList.result : { phase: 'loading' };
  const visibleClasses: Load<Class[]> = classList && classList.termId === termId ? classList.result : { phase: 'loading' };

  const loadTerms = useCallback(async () => {
    const request = ++termRequest.current;
    setTerms({ phase: 'loading' });
    try {
      const { terms } = await getTerms();
      if (request !== termRequest.current) return;
      setTerms({ phase: 'ready', data: terms });
      setTermId(terms[0]?.id ?? null);
    } catch (error) {
      if (request === termRequest.current) setTerms({ phase: 'error', message: scheduleErrorMessage(error, i18n.t('ui:couldNotLoadTerms')) });
    }
  }, []);

  const loadSchedules = useCallback(async (selected: number, showLoading = true) => {
    const request = ++scheduleRequest.current;
    if (showLoading) setScheduleList({ termId: selected, result: { phase: 'loading' } });
    try {
      const { schedules } = await getSchedules(selected);
      if (request === scheduleRequest.current) setScheduleList({ termId: selected, result: { phase: 'ready', data: schedules } });
    } catch (error) {
      if (request === scheduleRequest.current) {
        setScheduleList({ termId: selected, result: { phase: 'error', message: scheduleErrorMessage(error, i18n.t('scheduling:couldNotLoadSchedules')) } });
      }
    }
  }, []);

  const loadClasses = useCallback(async (selected: number) => {
    const request = ++classRequest.current;
    setClassList({ termId: selected, result: { phase: 'loading' } });
    try {
      const { classes } = await getClassesByTermId(selected);
      if (request === classRequest.current) setClassList({ termId: selected, result: { phase: 'ready', data: classes } });
    } catch (error) {
      if (request === classRequest.current) {
        setClassList({ termId: selected, result: { phase: 'error', message: scheduleErrorMessage(error, i18n.t('ui:couldNotLoadClasses')) } });
      }
    }
  }, []);

  useEffect(() => {
    void loadTerms();
    return () => { termRequest.current += 1; };
  }, [loadTerms]);

  useEffect(() => {
    if (termId !== null) {
      void loadSchedules(termId);
      void loadClasses(termId);
    }
    return () => {
      scheduleRequest.current += 1;
      classRequest.current += 1;
    };
  }, [termId, loadSchedules, loadClasses]);

  function selectTerm(value: string) {
    setTermId(value ? Number(value) : null);
    setClassId('');
  }

  function openCreate(trigger: HTMLButtonElement) {
    returnFocus.current = trigger;
    setError(null);
    setDraft(defaultDraft);
    setClassId('');
    setDialog({ mode: 'create' });
  }

  function openRow(mode: RowAction, row: ApiSchedule, trigger: HTMLButtonElement) {
    returnFocus.current = trigger;
    setError(null);
    if (mode === 'edit') {
      setClassId(String(row.class_id));
      setDraft({
        day_of_week: row.day_of_week.toLowerCase(),
        start_time: timeForInput(row.start_time),
        end_time: timeForInput(row.end_time),
      });
    }
    setDialog({ mode, row });
  }

  function close() {
    if (!submitting.current) setDialog(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || submitting.current) return;
    if (editor.mode === 'create' && (termId === null || !classId || visibleClasses.phase !== 'ready')) return;

    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      if (editor.mode === 'edit') {
        await updateSchedule(editor.row, draft);
        toast.success(i18n.t('scheduling:scheduleUpdated'));
        await loadSchedules(editor.row.class.term_id, false);
      } else if (termId !== null) {
        await createSchedule(termId, Number(classId), draft);
        toast.success(i18n.t('scheduling:scheduleCreated'));
        await loadSchedules(termId, false);
      }
      setDialog(null);
    } catch (error) {
      setError(scheduleErrorMessage(error, i18n.t('scheduling:couldNotSaveTheSchedule')));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function remove() {
    if (dialog?.mode !== 'delete' || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      await deleteSchedule(dialog.row);
      toast.success(i18n.t('scheduling:scheduleDeleted'));
      await loadSchedules(dialog.row.class.term_id, false);
      setDialog(null);
    } catch (error) {
      setError(scheduleErrorMessage(error, i18n.t('scheduling:couldNotDeleteTheSchedule')));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <AppShell navigation={onNavigate => <AdminSidebar responsive onNavigate={onNavigate} />}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="w-full min-w-0 space-y-3 sm:w-auto">
          <h1 ref={heading} id="schedule-heading" tabIndex={-1} className="text-page-title lg:text-page-title-wide">{i18n.t('ui:schedule')}</h1>
          <label className="block max-w-xs space-y-1">
            <span className="block text-label">{i18n.t('ui:term')}</span>
            <select name="schedule-list-term" className={controlClass} value={termId ?? ''} disabled={terms.phase !== 'ready' || !termOptions.length || !!dialog} onChange={event => selectTerm(event.target.value)}>
              <option value="">{i18n.t('ui:selectATerm')}</option>
              {termOptions.map(term => <option key={term.id} value={term.id}>{termLabel(term)}</option>)}
            </select>
          </label>
        </div>
        <Button variant="primary" disabled={terms.phase !== 'ready' || !termOptions.length || !!dialog} onClick={event => openCreate(event.currentTarget)}>
          <Plus size={20} aria-hidden="true" />
          {i18n.t('scheduling:createSchedule')}
        </Button>
      </div>

      {terms.phase === 'loading' ? <Notice>{i18n.t('ui:loadingTermsShort')}</Notice>
        : terms.phase === 'error' ? (
          <Notice error onRetry={() => {
            heading.current?.focus();
            void loadTerms();
          }}>{terms.message}</Notice>
        ) : termOptions.length === 0 ? <Notice>{i18n.t('ui:noTermsAvailable')}</Notice>
          : termId === null ? <Notice>{i18n.t('scheduling:selectATermToViewItsSchedule')}</Notice>
            : visibleSchedules.phase === 'loading' ? <Notice>{i18n.t('scheduling:loadingSchedules')}</Notice>
              : visibleSchedules.phase === 'error' ? (
                <Notice error onRetry={() => {
                  heading.current?.focus();
                  void loadSchedules(termId);
                }}>{visibleSchedules.message}</Notice>
              ) : visibleSchedules.data.length === 0 ? <Notice>{i18n.t('scheduling:noSchedulesFoundForThisTerm')}</Notice>
                : <ScheduleRows rows={visibleSchedules.data} onOpen={openRow} />}

      {editor && (
        <Dialog
          title={editor.mode === 'edit' ? i18n.t('scheduling:editSchedule') : i18n.t('scheduling:createNewSchedule')}
          closeLabel={i18n.t('scheduling:closeScheduleEditor')}
          busyMessage={busy ? i18n.t('scheduling:savingSchedule') : undefined}
          returnFocusRef={returnFocus}
          fallbackFocusRef={heading}
          onClose={close}
        >
          <ScheduleEditor
            terms={termOptions}
            termId={editor.mode === 'edit' ? editor.row.class.term_id : termId}
            classId={classId}
            classes={visibleClasses}
            draft={draft}
            editing={editor.mode === 'edit' ? editor.row : null}
            busy={busy}
            error={error}
            onTerm={selectTerm}
            onClass={setClassId}
            onField={(name, value) => setDraft(previous => ({ ...previous, [name]: value }))}
            onRetry={() => { if (termId !== null) void loadClasses(termId); }}
            onClose={close}
            onSubmit={save}
          />
        </Dialog>
      )}

      {dialog?.mode === 'delete' && (
        <Dialog
          title={i18n.t('scheduling:deleteSchedule')}
          closeLabel={i18n.t('scheduling:closeScheduleDeletion')}
          busyMessage={busy ? i18n.t('scheduling:deletingSchedule') : undefined}
          returnFocusRef={returnFocus}
          fallbackFocusRef={heading}
          onClose={close}
        >
          <p className="rounded-control border border-warning-border bg-warning-bg px-3 py-2 text-warning-fg [overflow-wrap:anywhere]">
            {i18n.t('scheduling:deleteScheduleWarning', {
              name: isolateText(dialog.row.class.name), day: weekdayLabel(dialog.row.day_of_week),
              time: isolateText(timeLabel(dialog.row.start_time)),
            })}
          </p>
          {error && <p role="alert" className="mt-3 text-danger-fg [overflow-wrap:anywhere]">{error}</p>}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button data-dialog-initial-focus disabled={busy} onClick={close}>{i18n.t('ui:cancel')}</Button>
            <Button variant="destructive" disabled={busy} onClick={() => void remove()}>{busy ? i18n.t('scheduling:deletingSchedule') : i18n.t('scheduling:deleteSchedule')}</Button>
          </div>
        </Dialog>
      )}
    </AppShell>
  );
}
