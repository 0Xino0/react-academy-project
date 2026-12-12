import i18n from '../../i18n/index.ts';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import AdminSidebar from '../../components/AdminSidebar';
import AppShell from '../../components/AppShell';
import Button from '../../components/ui/Button';
import { getCancellationPolicy, updateCancellationPolicy } from '../../services/api';
import { enrollmentError } from '../../services/registrations';

type LoadState =
  | { phase: 'loading' }
  | { phase: 'error'; detail: string }
  | { phase: 'ready'; requiresSettlement: boolean };

type SaveState =
  | { phase: 'idle' | 'saving' | 'success' }
  | { phase: 'error'; detail: string };

const options = [
  {
    value: true,
    get label() { return i18n.t('enrollment:cancelAfterFullSettlement'); },
    get description() { return i18n.t('enrollment:theBalanceForThatEnrollmentMustBeSettled'); },
  },
  {
    value: false,
    get label() { return i18n.t('enrollment:cancelAndWaiveTheOutstandingBalance'); },
    get description() { return i18n.t('enrollment:cancellationIsAllowedWithoutSettlementTheOutstandingBalance'); },
  },
];

function PolicyError({ message, detail }: { message: string; detail: string }) {
  return (
    <p role="alert" className="rounded-control border border-danger-border bg-danger-bg px-3 py-2 text-danger-fg">
      {message}
      {typeof detail === 'string' && detail && (
        <span dir="auto" className="mt-1 block text-label [overflow-wrap:anywhere]">{detail}</span>
      )}
    </p>
  );
}

export default function RegistrationPolicy() {
  const [load, setLoad] = useState<LoadState>({ phase: 'loading' });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [save, setSave] = useState<SaveState>({ phase: 'idle' });
  const submitting = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const saving = save.phase === 'saving';

  useEffect(() => {
    let active = true;
    getCancellationPolicy()
      .then(({ policy }) => {
        if (active) setLoad({ phase: 'ready', requiresSettlement: policy.cancellation_requires_settlement });
      })
      .catch(error => {
        if (active) setLoad({ phase: 'error', detail: enrollmentError(error, '') });
      });

    return () => { active = false; };
  }, [loadAttempt]);

  useEffect(() => {
    if ((save.phase === 'success' || save.phase === 'error') && document.activeElement === document.body) {
      saveButton.current?.focus();
    }
  }, [save.phase]);

  const retryLoad = () => {
    heading.current?.focus();
    setLoad({ phase: 'loading' });
    setLoadAttempt(current => current + 1);
  };

  const selectPolicy = (requiresSettlement: boolean) => {
    if (submitting.current) return;
    setLoad({ phase: 'ready', requiresSettlement });
    setSave({ phase: 'idle' });
  };

  const savePolicy = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (load.phase !== 'ready' || submitting.current) return;

    submitting.current = true;
    setSave({ phase: 'saving' });
    try {
      const { policy } = await updateCancellationPolicy({
        cancellation_requires_settlement: load.requiresSettlement,
      });
      setLoad({ phase: 'ready', requiresSettlement: policy.cancellation_requires_settlement });
      setSave({ phase: 'success' });
    } catch (error) {
      setSave({ phase: 'error', detail: enrollmentError(error, '') });
    } finally {
      submitting.current = false;
    }
  };

  return (
    <AppShell navigation={onNavigate => <AdminSidebar responsive onNavigate={onNavigate} />}>
      <section aria-labelledby="cancellation-policy-heading" className="max-w-3xl space-y-6">
        <header>
          <h1
            id="cancellation-policy-heading"
            ref={heading}
            tabIndex={-1}
            className="text-page-title focus:outline-none lg:text-page-title-wide"
          >
            {i18n.t('enrollment:enrollmentCancellationPolicy')}
          </h1>
          <div className="mt-3 space-y-2 text-ink-secondary">
            <p>{i18n.t('enrollment:studentsWithOutstandingDebtFromAPreviousEnrollment')}</p>
            <p>{i18n.t('enrollment:cancellationAffectsOnlyThatClassEnrollmentPaymentAnd')}</p>
          </div>
        </header>

        {load.phase === 'loading' && (
          <p role="status" className="rounded-panel border border-divider bg-surface p-4 text-ink-secondary">
            {i18n.t('enrollment:loadingTheCancellationPolicy')}
          </p>
        )}

        {load.phase === 'error' && (
          <div className="space-y-3">
            <PolicyError message={i18n.t('enrollment:couldNotLoadTheCancellationPolicy')} detail={load.detail} />
            <Button onClick={retryLoad}>{i18n.t('enrollment:retryRequest')}</Button>
          </div>
        )}

        {load.phase === 'ready' && (
          <div className="space-y-3 rounded-panel border border-divider bg-surface p-4 sm:p-6">
            <form onSubmit={savePolicy} aria-busy={saving} className="space-y-4">
              <fieldset disabled={saving} aria-describedby="cancellation-policy-notes" className="min-w-0">
                <legend className="mb-3 text-section-title">{i18n.t('enrollment:cancellationRequirement')}</legend>
                <div className="space-y-2">
                  {options.map(({ value, label, description }) => {
                    const selected = load.requiresSettlement === value;

                    return (
                      <label
                        key={String(value)}
                        className={`flex min-h-control items-start gap-3 rounded-control border p-3 ${saving ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-surface-hover'} ${selected ? 'border-primary bg-selected text-on-selected' : 'border-control-border'}`}
                      >
                        <input
                          type="radio"
                          name="cancellation"
                          value={String(value)}
                          checked={selected}
                          onChange={() => selectPolicy(value)}
                          className="academy-focus mt-1 h-4 w-4 shrink-0 accent-primary"
                        />
                        <span className="min-w-0">
                          <span className="block text-label font-semibold">{label}</span>
                          <span className="mt-1 block text-label text-ink-secondary">{description}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <p id="cancellation-policy-notes" className="text-label text-ink-secondary">
                {i18n.t('enrollment:withAWaiverTheOriginalTuitionAndPrevious')}
              </p>

              <Button ref={saveButton} type="submit" variant="primary" disabled={saving} className="w-full sm:w-auto">
                {saving ? i18n.t('enrollment:savingChanges') : i18n.t('enrollment:saveAcademyPolicy')}
              </Button>
            </form>

            {save.phase === 'error' && (
              <PolicyError message={i18n.t('enrollment:thePolicySaveCouldNotBeConfirmedTry')} detail={save.detail} />
            )}
            <p
              role="status"
              className={save.phase === 'success'
                ? 'rounded-control border border-success-border bg-success-bg px-3 py-2 text-success-fg'
                : 'sr-only'}
            >
              {saving && i18n.t('enrollment:savingTheCancellationPolicy')}
              {save.phase === 'success' && i18n.t('enrollment:enrollmentCancellationPolicySaved')}
            </p>
          </div>
        )}
      </section>
    </AppShell>
  );
}
