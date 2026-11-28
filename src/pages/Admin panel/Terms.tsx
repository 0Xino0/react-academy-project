import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import AdminSidebar from '../../components/AdminSidebar';
import AppShell from '../../components/AppShell';
import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
import { getTerms, createTerm, updateTerm, deleteTerm } from '../../services/api';
import { academicErrorMessage } from '../../services/academics';
import type { Term, TermFormData } from '../../types/Terms';

type TermsList =
  | { phase: 'loading' }
  | { phase: 'error'; message: string }
  | { phase: 'ready'; terms: Term[] };

type TermDialog = { mode: 'create' } | { mode: 'edit' | 'delete'; term: Term };
type RowAction = 'edit' | 'delete';
type DateField = 'start_date' | 'end_date';

const initialForm: TermFormData = {
  year: 0,
  season: '',
  start_date: '',
  end_date: '',
  is_active: true,
};

const seasons = ['Spring', 'Summer', 'Fall', 'Winter'];
const controlClass = 'academy-focus min-h-control w-full min-w-0 rounded-control border border-control-border bg-surface px-3 py-2 text-body text-ink disabled:bg-disabled-surface disabled:text-ink-muted';
const dates: { field: DateField; label: string }[] = [
  { field: 'start_date', label: 'Start date' },
  { field: 'end_date', label: 'End date' },
];

function termName(term: Term) {
  return [term.season.charAt(0).toUpperCase() + term.season.slice(1), term.year].join(' ');
}

function TermStatus({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex rounded-badge border px-2 py-0.5 text-meta ${active
      ? 'border-success-border bg-success-bg text-success-fg'
      : 'border-divider bg-surface-subtle text-ink-secondary'}`}>
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}

function TermDate({ term, field }: { term: Term; field: DateField }) {
  const display = term.display?.[field];
  if (!display || display === '—') return <span>—</span>;

  return <time lang="fa" dir="ltr" dateTime={term[field]} className="whitespace-nowrap tabular-nums">{display}</time>;
}

function TermActions({ term, disabled, onOpen }: {
  term: Term;
  disabled: boolean;
  onOpen(action: RowAction, term: Term, trigger: HTMLButtonElement): void;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      <Button variant="quiet" aria-label={'Edit term ' + termName(term)} disabled={disabled} onClick={event => onOpen('edit', term, event.currentTarget)}>
        <Pencil size={16} aria-hidden="true" />
        <span className="md:sr-only">Edit</span>
      </Button>
      <Button variant="quiet" aria-label={'Delete term ' + termName(term)} disabled={disabled} onClick={event => onOpen('delete', term, event.currentTarget)}>
        <Trash2 size={16} aria-hidden="true" />
        <span className="md:sr-only">Delete</span>
      </Button>
    </div>
  );
}

export default function Terms() {
  const [list, setList] = useState<TermsList>({ phase: 'loading' });
  const [dialog, setDialog] = useState<TermDialog | null>(null);
  const [form, setForm] = useState<TermFormData>(initialForm);
  const [busy, setBusy] = useState(false);
  const [operationError, setOperationError] = useState<string | null>(null);
  const requestVersion = useRef(0);
  const submitting = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const returnFocusRef = useRef<HTMLButtonElement | null>(null);

  const reload = useCallback(async (showLoading = true) => {
    const version = ++requestVersion.current;
    if (showLoading) setList({ phase: 'loading' });

    try {
      const { terms } = await getTerms();
      if (version === requestVersion.current) setList({ phase: 'ready', terms });
    } catch (error) {
      if (version === requestVersion.current) {
        setList({ phase: 'error', message: academicErrorMessage(error, 'Could not load terms.') });
      }
    }
  }, []);

  useEffect(() => {
    void reload();
    return () => { requestVersion.current += 1; };
  }, [reload]);

  const openCreate = (trigger: HTMLButtonElement) => {
    returnFocusRef.current = trigger;
    setForm(initialForm);
    setOperationError(null);
    setDialog({ mode: 'create' });
  };

  const openRowAction = (action: RowAction, term: Term, trigger: HTMLButtonElement) => {
    returnFocusRef.current = trigger;
    setOperationError(null);
    if (action === 'edit') {
      setForm({
        year: term.year,
        season: term.season,
        start_date: term.start_date,
        end_date: term.end_date,
        is_active: term.is_active,
      });
    }
    setDialog({ mode: action, term });
  };

  const closeDialog = () => {
    if (!submitting.current) setDialog(null);
  };

  const updateField = <Field extends keyof TermFormData>(field: Field, value: TermFormData[Field]) => {
    setForm(current => ({ ...current, [field]: value }));
  };

  const performOperation = async () => {
    if (!dialog || submitting.current) return;

    submitting.current = true;
    setBusy(true);
    setOperationError(null);
    const fallback = dialog.mode === 'delete' ? 'Could not delete the term.'
      : dialog.mode === 'edit' ? 'Could not update the term.' : 'Could not create the term.';
    try {
      const response = dialog.mode === 'delete' ? await deleteTerm(dialog.term.id)
        : dialog.mode === 'edit' ? await updateTerm(dialog.term.id, form)
          : await createTerm(form);
      if (!response.status) throw new Error(response.message || fallback);

      await reload(false);
      setDialog(null);
    } catch (error) {
      setOperationError(academicErrorMessage(error, fallback));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  const submitEditor = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void performOperation();
  };

  return (
    <AppShell navigation={onNavigate => <AdminSidebar responsive onNavigate={onNavigate} />}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 ref={headingRef} id="terms-heading" tabIndex={-1} className="text-page-title lg:text-page-title-wide">Terms</h1>
        <Button variant="primary" disabled={busy} onClick={event => openCreate(event.currentTarget)}>
          <Plus size={20} aria-hidden="true" />
          Add term
        </Button>
      </div>

      {list.phase === 'loading' ? (
        <div className="rounded-panel border border-divider bg-surface p-4 sm:p-6">
          <p role="status" className="text-ink-secondary">Loading terms…</p>
        </div>
      ) : list.phase === 'error' ? (
        <div className="space-y-3 rounded-panel border border-danger-border bg-danger-bg p-4 text-danger-fg sm:p-6">
          <p role="alert" className="[overflow-wrap:anywhere]">{list.message}</p>
          <Button onClick={() => {
            headingRef.current?.focus();
            void reload();
          }}>Retry</Button>
        </div>
      ) : list.terms.length === 0 ? (
        <div className="rounded-panel border border-divider bg-surface p-4 sm:p-6">
          <h2 className="text-section-title">No terms found</h2>
          <p className="mt-2 text-ink-secondary">Add a term to get started.</p>
        </div>
      ) : (
        <div className="rounded-panel border border-divider bg-surface">
          <ul aria-label="Terms" className="divide-y divide-divider md:hidden">
            {list.terms.map(term => (
              <li key={term.id} className="space-y-3 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-section-title [overflow-wrap:anywhere]"><bdi>{termName(term)}</bdi></h2>
                  <TermStatus active={term.is_active} />
                </div>
                <dl className="grid grid-cols-2 gap-3">
                  {dates.map(({ field, label }) => (
                    <div key={field}>
                      <dt className="text-label text-ink-secondary">{label}</dt>
                      <dd><TermDate term={term} field={field} /></dd>
                    </div>
                  ))}
                </dl>
                <TermActions term={term} disabled={busy} onOpen={openRowAction} />
              </li>
            ))}
          </ul>
          <table aria-labelledby="terms-heading" className="hidden w-full table-fixed border-collapse md:table">
            <colgroup>
              <col />
              <col className="w-[20%]" />
              <col className="w-[20%]" />
              <col className="w-[16%]" />
              <col className="w-[7.5rem]" />
            </colgroup>
            <thead className="border-b border-divider bg-surface-subtle text-ink-secondary">
              <tr>
                <th scope="col" className="rounded-ss-panel px-4 py-3 text-start text-label font-semibold">Term</th>
                {dates.map(({ field, label }) => (
                  <th key={field} scope="col" className="px-3 py-3 text-start text-label font-semibold">{label}</th>
                ))}
                <th scope="col" className="px-3 py-3 text-start text-label font-semibold">Status</th>
                <th scope="col" className="rounded-se-panel px-3 py-3 text-start text-label font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-divider">
              {list.terms.map(term => (
                <tr key={term.id}>
                  <th scope="row" className="px-4 py-2 text-start text-label font-semibold"><bdi className="[overflow-wrap:anywhere]">{termName(term)}</bdi></th>
                  {dates.map(({ field }) => (
                    <td key={field} className="px-3 py-2 text-label text-ink-secondary"><TermDate term={term} field={field} /></td>
                  ))}
                  <td className="px-3 py-2"><TermStatus active={term.is_active} /></td>
                  <td className="px-3 py-2"><TermActions term={term} disabled={busy} onOpen={openRowAction} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dialog?.mode === 'delete' && (
        <Dialog
          title="Delete term"
          closeLabel="Close term deletion"
          busyMessage={busy ? 'Deleting term…' : undefined}
          returnFocusRef={returnFocusRef}
          fallbackFocusRef={headingRef}
          onClose={closeDialog}
        >
          <p lang="fa" dir="rtl" className="mb-4 rounded-control border border-warning-border bg-warning-bg px-3 py-2 text-warning-fg">
            حذف منطقی ترم «<bdi lang="en">{dialog.term.year} - {dialog.term.season}</bdi>» تمام کلاس‌ها و برنامه‌های وابسته را غیرفعال و ثبت‌نام‌های فعال آن‌ها را لغو می‌کند. مانده همان کلاس‌ها بخشوده می‌شود؛ اصل مبالغ، پرداخت‌ها و نمره‌ها در سوابق باقی می‌مانند.
          </p>
          {operationError && <p role="alert" className="mb-4 text-danger-fg [overflow-wrap:anywhere]">{operationError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button data-dialog-initial-focus disabled={busy} onClick={closeDialog}>Cancel</Button>
            <Button variant="destructive" disabled={busy} onClick={() => void performOperation()}>
              {busy ? 'Deleting…' : 'Delete term'}
            </Button>
          </div>
        </Dialog>
      )}

      {dialog && dialog.mode !== 'delete' && (
        <Dialog
          title={dialog.mode === 'create' ? 'Add new term' : <>Edit term — <bdi>{termName(dialog.term)}</bdi></>}
          closeLabel="Close term editor"
          busyMessage={busy ? 'Saving term…' : undefined}
          returnFocusRef={returnFocusRef}
          fallbackFocusRef={headingRef}
          onClose={closeDialog}
        >
          <form onSubmit={submitEditor} className="space-y-4">
            {operationError && <p role="alert" className="text-danger-fg [overflow-wrap:anywhere]">{operationError}</p>}
            <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
              <label className="min-w-0 space-y-1">
                <span className="block text-label">Year</span>
                <input
                  type="number"
                  inputMode="numeric"
                  name="year"
                  required
                  data-dialog-initial-focus
                  placeholder="e.g. 1405"
                  className={controlClass}
                  value={form.year || ''}
                  onChange={event => updateField('year', Number.parseInt(event.target.value, 10) || 0)}
                />
              </label>
              <label className="min-w-0 space-y-1">
                <span className="block text-label">Season</span>
                <select name="season" required className={controlClass} value={form.season} onChange={event => updateField('season', event.target.value)}>
                  <option value="">Select a season</option>
                  {seasons.map(season => <option key={season} value={season.toLowerCase()}>{season}</option>)}
                </select>
              </label>
              {dates.map(({ field, label }) => (
                <label key={field} className="min-w-0 space-y-1">
                  <span className="block text-label">{label}</span>
                  <input type="date" name={field} required className={controlClass} value={form[field]} onChange={event => updateField(field, event.target.value)} />
                </label>
              ))}
              <label className="min-w-0 space-y-1">
                <span className="block text-label">Status</span>
                <select name="is_active" required className={controlClass} value={form.is_active ? 'active' : 'inactive'} onChange={event => updateField('is_active', event.target.value === 'active')}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </label>
            </fieldset>
            <div className="flex flex-wrap justify-end gap-2">
              <Button disabled={busy} onClick={closeDialog}>Cancel</Button>
              <Button type="submit" variant="primary" disabled={busy}>
                {busy ? 'Saving…' : dialog.mode === 'create' ? 'Add term' : 'Update term'}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </AppShell>
  );
}
