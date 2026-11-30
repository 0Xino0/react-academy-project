import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import AppShell from '../components/AppShell';
import UserSidebar from '../components/UserSidebar';
import TeacherClasses from '../components/TeacherClasses';
import Button from '../components/ui/Button';
import { useSession } from '../hooks/useSession';
import { getAvailableClasses, enrollInClass } from '../services/api';
import { enrollmentError } from '../services/registrations';
import type { AvailableClass, AvailableClassesResponse } from '../types/Enrollment';

const titleClass = 'text-page-title lg:text-page-title-wide';
const detailsLabel = 'text-meta text-ink-secondary';
const linkClass = 'academy-focus inline-flex min-h-control items-center gap-2 rounded-control text-label underline underline-offset-4';

interface ClassCardProps {
  row: AvailableClass;
  busy: boolean;
  unavailable: boolean;
  error?: string;
  onEnroll(row: AvailableClass): void;
}

function ClassCard({ row, busy, unavailable, error, onEnroll }: ClassCardProps) {
  const titleId = `available-class-${row.id}`;
  const reasonId = `${titleId}-reason`;
  const errorId = `${titleId}-error`;
  const hasDates = row.display?.start_date || row.display?.end_date;

  return (
    <li>
      <article aria-labelledby={titleId} className="flex h-full flex-col rounded-panel border border-divider bg-surface [overflow-wrap:anywhere]">
        <div className="flex-1 px-4 py-4 sm:px-5">
          <p className="text-label text-ink-secondary"><bdi>{row.course_name}</bdi></p>
          <h2 id={titleId} className="mt-1 text-section-title"><bdi>{row.class_name}</bdi></h2>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-divider pt-4">
            <div><dt className={detailsLabel}>Teacher</dt><dd><bdi>{row.teacher_name}</bdi></dd></div>
            <div><dt className={detailsLabel}>Term</dt><dd><bdi>{row.term_season} {row.term_year}</bdi></dd></div>
            <div className="col-span-2 sm:col-span-1">
              <dt className={detailsLabel}>Dates</dt>
              <dd>{hasDates ? <bdi dir="ltr">{row.display?.start_date ?? '—'} – {row.display?.end_date ?? '—'}</bdi> : '—'}</dd>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <dt className={detailsLabel}>Schedule</dt>
              <dd>{row.schedules.length ? row.schedules.map(slot => (
                <div key={slot.id} className="flex flex-wrap gap-x-2">
                  <bdi>{slot.display?.day_of_week ?? '—'}</bdi>
                  <bdi dir="ltr">{slot.display?.start_time ?? '—'} – {slot.display?.end_time ?? '—'}</bdi>
                </div>
              )) : '—'}</dd>
            </div>
            <div><dt className={detailsLabel}>Available seats</dt><dd className="tabular-nums">{row.available_capacity} / {row.capacity}</dd></div>
            <div><dt className={detailsLabel}>Tuition</dt><dd className="tabular-nums"><bdi>{row.tuition_fee}</bdi></dd></div>
          </dl>
        </div>
        <footer className="space-y-2 border-t border-divider px-4 py-3 sm:px-5">
          <Button
            variant="primary"
            className="w-full sm:w-auto aria-disabled:cursor-not-allowed aria-disabled:border-control-border aria-disabled:bg-disabled-surface aria-disabled:text-ink-muted aria-disabled:enabled:hover:border-control-border aria-disabled:enabled:hover:bg-disabled-surface"
            disabled={!row.can_register}
            aria-disabled={row.can_register && unavailable ? true : undefined}
            aria-label={busy ? `Enrolling in ${row.class_name}` : row.is_registered ? `Enrolled in ${row.class_name}` : `Enroll in ${row.class_name}`}
            aria-describedby={error ? errorId : row.registration_block_reason ? reasonId : undefined}
            onClick={() => onEnroll(row)}
          >
            {busy ? 'Enrolling…' : row.is_registered ? 'Enrolled' : 'Enroll'}
          </Button>
          {row.registration_block_reason && <p id={reasonId} className="text-label text-ink-secondary"><bdi>{row.registration_block_reason}</bdi></p>}
          {error && <p id={errorId} role="alert" className="text-label text-danger-fg"><bdi>{error}</bdi></p>}
        </footer>
      </article>
    </li>
  );
}

function StudentHome() {
  const [catalogue, setCatalogue] = useState<AvailableClassesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [registrationError, setRegistrationError] = useState<{ id: number; message: string } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [revision, setRevision] = useState(0);
  const submitting = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    let active = true;
    getAvailableClasses().then(response => {
      if (active) setCatalogue(response);
    }).catch(error => {
      if (active) setLoadError(enrollmentError(error, 'Failed to load available classes.'));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [revision]);

  function refresh() {
    setLoadError(null);
    setLoading(true);
    setRevision(value => value + 1);
  }

  async function enroll(row: AvailableClass) {
    if (!row.can_register || submitting.current || loading || loadError) return;
    submitting.current = true;
    setBusy(row.id);
    setRegistrationError(null);
    try {
      await enrollInClass(row);
      if (mounted.current) toast.success('Enrollment confirmed.');
    } catch (error) {
      if (mounted.current) setRegistrationError({ id: row.id, message: enrollmentError(error, 'Enrollment could not be completed.') });
    } finally {
      if (mounted.current) {
        refresh();
        setBusy(null);
      }
      submitting.current = false;
    }
  }

  const classes = catalogue?.data ?? [];
  const orphanedError = registrationError && !classes.some(row => row.id === registrationError.id);
  const initialLoading = loading && !catalogue;
  const empty = catalogue && !loading && !loadError && !classes.length;
  const loadingMessage = initialLoading ? 'Loading available classes…' : 'Refreshing available classes…';
  const statusMessage = busy !== null ? 'Submitting enrollment…' : loading ? loadingMessage
    : empty ? 'No classes are currently available for enrollment.' : '';

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className={titleClass}>Available classes</h1>
        <Link className={`${linkClass} text-primary hover:text-primary-hover`} to="/classes">My enrolled classes <ArrowRight size={16} aria-hidden="true" /></Link>
      </header>

      {catalogue?.registration_block_reason && (
        <div className="rounded-panel border border-warning-border bg-warning-bg px-4 pb-2 pt-3 text-warning-fg">
          <p className="[overflow-wrap:anywhere]"><bdi>{catalogue.registration_block_reason}</bdi></p>
          <Link className={`${linkClass} text-warning-fg hover:decoration-2`} to="/payment">Review your debt and payments</Link>
        </div>
      )}
      {orphanedError && <p role="alert" className="rounded-panel border border-danger-border bg-danger-bg p-4 text-danger-fg"><bdi>{registrationError.message}</bdi></p>}
      {loadError && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-panel border border-danger-border bg-danger-bg p-4 text-danger-fg">
          <p role="alert" className="min-w-0 flex-1 basis-52 [overflow-wrap:anywhere]"><bdi>{loadError}</bdi></p>
          <Button onClick={refresh}>Try again</Button>
        </div>
      )}
      <p role="status" className={initialLoading || empty
        ? 'rounded-panel border border-divider bg-surface p-5 text-ink-secondary' : 'sr-only'}>
        {statusMessage}
      </p>
      {classes.length > 0 && (
        <ul aria-label="Class catalogue" className="grid gap-4 md:grid-cols-2">
          {classes.map(row => <ClassCard
            key={row.id}
            row={row}
            busy={busy === row.id}
            unavailable={loading || !!loadError || busy !== null}
            error={registrationError?.id === row.id ? registrationError.message : undefined}
            onEnroll={enroll}
          />)}
        </ul>
      )}
    </div>
  );
}

export default function MainPanel() {
  const user = useSession()?.user;

  return (
    <AppShell navigation={onNavigate => <UserSidebar responsive onNavigate={onNavigate} />}>
      {user?.role === 'teacher' ? (
        <div className="space-y-5">
          <h1 className={titleClass}>Teaching home</h1>
          <TeacherClasses />
        </div>
      ) : user?.role === 'student' ? <StudentHome key={user.id} /> : null}
    </AppShell>
  );
}
