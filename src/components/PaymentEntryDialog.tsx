import { useEffect, useId, useRef, useState, type FormEvent, type RefObject } from 'react';
import toast from 'react-hot-toast';
import Button from './ui/Button';
import Dialog from './ui/Dialog';
import { recordPayment } from '../services/api';
import { enrollmentError } from '../services/registrations';
import type { ApiDebtRecord } from '../types/Debts';
import type { ApiPayment } from '../types/Payments';

interface Props {
  invoice: ApiDebtRecord;
  returnFocusRef?: RefObject<HTMLElement>;
  fallbackFocusRef?: RefObject<HTMLElement>;
  onClose: () => void;
  onRecorded: (payment: ApiPayment) => void;
}

export default function PaymentEntryDialog({ invoice, returnFocusRef, fallbackFocusRef, onClose, onRecorded }: Props) {
  const active = useRef(false);
  const submitting = useRef(false);
  const [origin] = useState(() => ({ current: document.activeElement instanceof HTMLElement ? document.activeElement : null }));
  const [fallback] = useState(() => ({ current: document.querySelector<HTMLElement>('main button') }));
  const fieldId = useId();
  const helpId = useId();
  const errorId = useId();
  const [amount, setAmount] = useState(invoice.remaining_amount);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true); setError(null);
    try {
      const response = await recordPayment(invoice, amount);
      if (!active.current) return;
      toast.success('Payment amount recorded.');
      onRecorded(response.data);
    } catch (error) { if (active.current) setError(enrollmentError(error, 'Payment amount could not be recorded.')); }
    finally {
      submitting.current = false;
      if (active.current) setBusy(false);
    }
  };
  const student = invoice.registration.student.user;
  return (
    <Dialog title={`Record payment — invoice #${invoice.id}`} closeLabel="Close payment form"
      returnFocusRef={returnFocusRef ?? origin} fallbackFocusRef={fallbackFocusRef ?? fallback}
      busyMessage={busy ? 'Recording payment…' : undefined} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 [overflow-wrap:anywhere]">
        <div>
          <p className="text-label font-semibold"><bdi>{student.first_name} {student.last_name}</bdi></p>
          <p className="text-ink-secondary"><bdi>{invoice.registration.class.name}</bdi></p>
        </div>
        <dl className="rounded-control border border-divider bg-surface-subtle p-3">
          <dt className="text-meta text-ink-secondary">Remaining debt</dt>
          <dd className="mt-1 text-section-title tabular-nums"><bdi dir="ltr">{invoice.remaining_amount}</bdi></dd>
        </dl>
        <div className="grid gap-1.5">
          <label htmlFor={fieldId} className="text-label">Amount</label>
          <input id={fieldId} type="number" inputMode="decimal" required min="0.01" step="0.01" max={invoice.remaining_amount}
            aria-describedby={error ? `${helpId} ${errorId}` : helpId} disabled={busy} dir="ltr" value={amount}
            onChange={event => { setAmount(event.target.value); setError(null); }}
            className="academy-focus min-h-control w-full min-w-0 rounded-control border border-control-border bg-surface px-3 py-2 tabular-nums disabled:bg-disabled-surface" />
          <p id={helpId} className="text-label text-ink-secondary">Enter an amount already paid to the academy.</p>
        </div>
        {error && <p id={errorId} role="alert" className="rounded-control border border-danger-border bg-danger-bg p-3 text-danger-fg">{error}</p>}
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button data-dialog-initial-focus disabled={busy} onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy}>{busy ? 'Recording…' : 'Record amount'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
