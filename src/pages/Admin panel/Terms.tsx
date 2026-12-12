import { dateLabel, isolateText, seasonLabel, termLabel } from '../../i18n/presentation';
import i18n from '../../i18n/index.ts';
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
  { field: 'start_date', get label() { return i18n.t('academics:startDate'); } },
  { field: 'end_date', get label() { return i18n.t('academics:endDate'); } },
];

function TermStatus({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex rounded-badge border px-2 py-0.5 text-meta ${active
      ? 'border-success-border bg-success-bg text-success-fg'
      : 'border-divider bg-surface-subtle text-ink-secondary'}`}>
      {active ? i18n.t('ui:active') : i18n.t('academics:inactive')}
    </span>
  );
}

function TermDate({ term, field }: { term: Term; field: DateField }) {
  const display = dateLabel(term[field]);
  if (!display || display === '—') return <span>—</span>;

  return <time dir="ltr" dateTime={term[field]} className="whitespace-nowrap tabular-nums">{display}</time>;
}

function TermActions({ term, disabled, onOpen }: {
  term: Term;
  disabled: boolean;
  onOpen(action: RowAction, term: Term, trigger: HTMLButtonElement): void;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      <Button variant="quiet" aria-label={i18n.t('academics:editNamedTerm', { name: termLabel(term) })} disabled={disabled} onClick={event => onOpen('edit', term, event.currentTarget)}>
        <Pencil size={16} aria-hidden="true" />
        <span className="md:sr-only">{i18n.t('ui:edit')}</span>
      </Button>
      <Button variant="quiet" aria-label={i18n.t('academics:deleteNamedTerm', { name: termLabel(term) })} disabled={disabled} onClick={event => onOpen('delete', term, event.currentTarget)}>
        <Trash2 size={16} aria-hidden="true" />
        <span className="md:sr-only">{i18n.t('ui:delete')}</span>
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
        setList({ phase: 'error', message: academicErrorMessage(error, i18n.t('ui:couldNotLoadTerms')) });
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
    const fallback = dialog.mode === 'delete' ? i18n.t('academics:couldNotDeleteTheTerm')
      : dialog.mode === 'edit' ? i18n.t('academics:couldNotUpdateTheTerm') : i18n.t('academics:couldNotCreateTheTerm');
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
        <h1 ref={headingRef} id="terms-heading" tabIndex={-1} className="text-page-title lg:text-page-title-wide">{i18n.t('ui:terms')}</h1>
        <Button variant="primary" disabled={busy} onClick={event => openCreate(event.currentTarget)}>
          <Plus size={20} aria-hidden="true" />
          {i18n.t('academics:addTerm')}
        </Button>
      </div>

      {list.phase === 'loading' ? (
        <div className="rounded-panel border border-divider bg-surface p-4 sm:p-6">
          <p role="status" className="text-ink-secondary">{i18n.t('ui:loadingTermsShort')}</p>
        </div>
      ) : list.phase === 'error' ? (
        <div className="space-y-3 rounded-panel border border-danger-border bg-danger-bg p-4 text-danger-fg sm:p-6">
          <p role="alert" className="[overflow-wrap:anywhere]">{list.message}</p>
          <Button onClick={() => {
            headingRef.current?.focus();
            void reload();
          }}>{i18n.t('ui:retry')}</Button>
        </div>
      ) : list.terms.length === 0 ? (
        <div className="rounded-panel border border-divider bg-surface p-4 sm:p-6">
          <h2 className="text-section-title">{i18n.t('academics:noTermsFound')}</h2>
          <p className="mt-2 text-ink-secondary">{i18n.t('academics:addATermToGetStarted')}</p>
        </div>
      ) : (
        <div className="rounded-panel border border-divider bg-surface">
          <ul aria-label={i18n.t('ui:terms')} className="divide-y divide-divider md:hidden">
            {list.terms.map(term => (
              <li key={term.id} className="space-y-3 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-section-title [overflow-wrap:anywhere]"><bdi>{termLabel(term)}</bdi></h2>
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
                <th scope="col" className="rounded-ss-panel px-4 py-3 text-start text-label font-semibold">{i18n.t('ui:term')}</th>
                {dates.map(({ field, label }) => (
                  <th key={field} scope="col" className="px-3 py-3 text-start text-label font-semibold">{label}</th>
                ))}
                <th scope="col" className="px-3 py-3 text-start text-label font-semibold">{i18n.t('academics:status')}</th>
                <th scope="col" className="rounded-se-panel px-3 py-3 text-start text-label font-semibold">{i18n.t('ui:actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-divider">
              {list.terms.map(term => (
                <tr key={term.id}>
                  <th scope="row" className="px-4 py-2 text-start text-label font-semibold"><bdi className="[overflow-wrap:anywhere]">{termLabel(term)}</bdi></th>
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
          title={i18n.t('academics:deleteTerm')}
          closeLabel={i18n.t('academics:closeTermDeletion')}
          busyMessage={busy ? i18n.t('academics:deletingTerm') : undefined}
          returnFocusRef={returnFocusRef}
          fallbackFocusRef={headingRef}
          onClose={closeDialog}
        >
          <p className="mb-4 rounded-control border border-warning-border bg-warning-bg px-3 py-2 text-warning-fg">
            {i18n.t('academics:archiveTermWarning', { name: isolateText(termLabel(dialog.term)) })}
          </p>
          {operationError && <p role="alert" className="mb-4 text-danger-fg [overflow-wrap:anywhere]">{operationError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button data-dialog-initial-focus disabled={busy} onClick={closeDialog}>{i18n.t('ui:cancel')}</Button>
            <Button variant="destructive" disabled={busy} onClick={() => void performOperation()}>
              {busy ? 'Deleting…' : i18n.t('academics:deleteTerm')}
            </Button>
          </div>
        </Dialog>
      )}

      {dialog && dialog.mode !== 'delete' && (
        <Dialog
          title={dialog.mode === 'create' ? i18n.t('academics:addNewTerm') : <>{i18n.t('academics:editTerm2')} <bdi>{termLabel(dialog.term)}</bdi></>}
          closeLabel={i18n.t('academics:closeTermEditor')}
          busyMessage={busy ? i18n.t('academics:savingTerm') : undefined}
          returnFocusRef={returnFocusRef}
          fallbackFocusRef={headingRef}
          onClose={closeDialog}
        >
          <form onSubmit={submitEditor} className="space-y-4">
            {operationError && <p role="alert" className="text-danger-fg [overflow-wrap:anywhere]">{operationError}</p>}
            <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
              <label className="min-w-0 space-y-1">
                <span className="block text-label">{i18n.t('academics:year')}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  name="year"
                  required
                  data-dialog-initial-focus
                  placeholder={i18n.t('academics:eG1405')}
                  className={controlClass}
                  value={form.year || ''}
                  onChange={event => updateField('year', Number.parseInt(event.target.value, 10) || 0)}
                />
              </label>
              <label className="min-w-0 space-y-1">
                <span className="block text-label">{i18n.t('academics:season')}</span>
                <select name="season" required className={controlClass} value={form.season} onChange={event => updateField('season', event.target.value)}>
                  <option value="">{i18n.t('academics:selectASeason')}</option>
                  {seasons.map(season => <option key={season} value={season.toLowerCase()}>{seasonLabel(season)}</option>)}
                </select>
              </label>
              {dates.map(({ field, label }) => (
                <label key={field} className="min-w-0 space-y-1">
                  <span className="block text-label">{label}</span>
                  <input type="date" name={field} required className={controlClass} value={form[field]} onChange={event => updateField(field, event.target.value)} />
                </label>
              ))}
              <label className="min-w-0 space-y-1">
                <span className="block text-label">{i18n.t('academics:status')}</span>
                <select name="is_active" required className={controlClass} value={form.is_active ? 'active' : 'inactive'} onChange={event => updateField('is_active', event.target.value === 'active')}>
                  <option value="active">{i18n.t('ui:active')}</option>
                  <option value="inactive">{i18n.t('academics:inactive')}</option>
                </select>
              </label>
            </fieldset>
            <div className="flex flex-wrap justify-end gap-2">
              <Button disabled={busy} onClick={closeDialog}>{i18n.t('ui:cancel')}</Button>
              <Button type="submit" variant="primary" disabled={busy}>
                {busy ? i18n.t('academics:saving') : dialog.mode === 'create' ? i18n.t('academics:addTerm') : i18n.t('academics:updateTerm')}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </AppShell>
  );
}
