import { useEffect, useRef, useState, type RefObject } from 'react';
import Button from './ui/Button';
import Dialog from './ui/Dialog';
import { getPayment } from '../services/api';
import { enrollmentError } from '../services/registrations';
import type { ApiPayment } from '../types/Payments';
import { useSession } from '../hooks/useSession';

interface Props {
  paymentId: number;
  returnFocusRef?: RefObject<HTMLElement>;
  fallbackFocusRef?: RefObject<HTMLElement>;
  onClose: () => void;
}

export default function PaymentDetailsDialog({ paymentId, returnFocusRef, fallbackFocusRef, onClose }: Props) {
  const userId = useSession()?.user.id;
  const [origin] = useState(() => ({ current: document.activeElement instanceof HTMLElement ? document.activeElement : null }));
  const [fallback] = useState(() => ({ current: document.querySelector<HTMLElement>('main button') }));
  const closeButton = useRef<HTMLButtonElement>(null);
  const [payment, setPayment] = useState<ApiPayment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setPayment(null); setError(null);
    getPayment(paymentId).then(response => { if (active) setPayment(response.data); })
      .catch(error => { if (active) setError(enrollmentError(error, 'Could not load the payment record.')); });
    return () => { active = false; };
  }, [paymentId, userId, revision]);
  const registration = payment?.debt.registration;
  return (
    <Dialog title={`Payment record #${paymentId}`} closeLabel="Close payment details"
      returnFocusRef={returnFocusRef ?? origin} fallbackFocusRef={fallbackFocusRef ?? fallback} onClose={onClose}>
      <div className="space-y-4 [overflow-wrap:anywhere]">
        {error && (
          <div className="space-y-3 rounded-control border border-danger-border bg-danger-bg p-3 text-danger-fg">
            <p role="alert">{error}</p>
            <Button onClick={() => { closeButton.current?.focus(); setRevision(value => value + 1); }}>Reload record</Button>
          </div>
        )}
        {!payment && !error && <p role="status" className="text-ink-secondary">Loading payment details…</p>}
        {payment && registration && <>
          <div>
            <p className="text-label font-semibold"><bdi>{registration.student.user.first_name} {registration.student.user.last_name}</bdi></p>
            <p className="text-ink-secondary"><bdi>{registration.class.name}</bdi> · {registration.class.term.season} {registration.class.term.year}</p>
          </div>
          <dl className="grid grid-cols-2 gap-3 rounded-control border border-divider bg-surface-subtle p-3">{[
            ['Invoice', String(payment.debt.id)], ['Recorded amount', payment.amount], ['Payment date', payment.display?.paid_at ?? '—'],
            ['Record created', payment.display?.created_at ?? '—'], ['Original tuition', payment.debt.total_amount],
            ['Paid to date', payment.debt.paid_amount], ['Waived', payment.debt.waived_amount], ['Remaining now', payment.debt.remaining_amount],
          ].map(([label, value]) => (
            <div key={label}><dt className="text-meta text-ink-secondary">{label}</dt><dd className="text-label tabular-nums"><bdi dir="ltr">{value}</bdi></dd></div>
          ))}</dl>
          <div className="space-y-1 text-label text-ink-secondary">
            <p>Enrollment: {registration.cancelled_at ? 'Cancelled (history retained)' : 'Active'} {registration.cancelled_at && <bdi dir="ltr">{registration.display?.cancelled_at}</bdi>}</p>
            {registration.student.deleted_at && <p>Student profile is deactivated. Financial history is retained.</p>}
            <p>This is an academy payment record. Invoice balances reflect their current state.</p>
          </div>
        </>}
        <div className="flex justify-end"><Button ref={closeButton} onClick={onClose}>Close</Button></div>
      </div>
    </Dialog>
  );
}
