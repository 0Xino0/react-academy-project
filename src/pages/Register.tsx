import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../components/ui/Button';
import LanguageSwitch from '../components/LanguageSwitch';
import { register } from '../services/api';
import { staleErrorMessage } from '../services/errorMessage';
import { sessionStore } from '../services/session';
import type { RegisterData } from '../types/auth';

type RegisterField = keyof RegisterData;
type FieldErrors = Partial<Record<RegisterField, string>>;
type RegisterFeedback = { fields?: FieldErrors; form?: string };
type RegisterErrorResponse = { message?: unknown; errors?: Record<string, unknown> };

const fields: ReadonlyArray<{
  name: RegisterField;
  label: string;
  type: 'text' | 'tel' | 'email' | 'password';
  autoComplete?: string;
  hint?: string;
  halfWidth?: boolean;
}> = [
  { name: 'national_id', label: 'National ID', type: 'text' },
  { name: 'first_name', label: 'First name', type: 'text', autoComplete: 'given-name', halfWidth: true },
  { name: 'last_name', label: 'Last name', type: 'text', autoComplete: 'family-name', halfWidth: true },
  { name: 'phone', label: 'Phone number', type: 'tel', autoComplete: 'tel', hint: 'Start with +98.' },
  { name: 'email', label: 'Email address', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password' },
  { name: 'password_confirmation', label: 'Confirm password', type: 'password', autoComplete: 'new-password' },
];

const inputClasses =
  'academy-focus block min-h-control w-full rounded-control border bg-surface px-3 py-2 text-body text-ink';
const passwordMismatch = 'Passwords do not match.';
const registrationFailed = 'Registration failed. Please try again.';

function readRegisterError(error: unknown, submitted: RegisterData, current: FormData): RegisterFeedback {
  if (!axios.isAxiosError<RegisterErrorResponse>(error)) {
    return { form: error instanceof Error && error.message ? error.message : registrationFailed };
  }

  const staleMessage = staleErrorMessage(error);
  if (staleMessage) return { form: staleMessage };

  if (error.code === 'ERR_NETWORK') {
    return { form: 'Could not reach the server. Check your connection and try again.' };
  }

  const { status, data } = error.response ?? {};
  const message = typeof data?.message === 'string' ? data.message.trim() : '';

  if (status === 422) {
    const fieldErrors: FieldErrors = {};
    let hasFieldErrors = false;

    for (const { name } of fields) {
      const value = data?.errors?.[name];
      const messages = Array.isArray(value) ? value : [value];
      const text = messages
        .filter((entry): entry is string => typeof entry === 'string')
        .map(entry => entry.trim())
        .filter(Boolean)
        .join(' ');

      if (text) {
        hasFieldErrors = true;
        if (current.get(name) === submitted[name]) fieldErrors[name] = text;
      }
    }

    if (Object.keys(fieldErrors).length) return { fields: fieldErrors };
    if (hasFieldErrors) return { form: 'Check your updated details and try again.' };
    return { form: message || 'Check your registration details and try again.' };
  }

  if (status && status >= 500) {
    return { form: 'Server error. Please try again later.' };
  }

  return { form: message || registrationFailed };
}

export default function Register() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<RegisterData>({
    national_id: '',
    first_name: '',
    last_name: '',
    phone: '',
    email: '',
    password: '',
    password_confirmation: '',
  });
  const [feedback, setFeedback] = useState<RegisterFeedback>({});
  const form = useRef<HTMLFormElement>(null);
  const errorMessage = useRef<HTMLParagraphElement>(null);
  const submitting = useRef(false);
  const pendingFocus = useRef<RegisterField | 'form' | null>(null);

  useEffect(() => {
    const target = pendingFocus.current;
    if (loading || !target) return;

    if (target === 'form') {
      errorMessage.current?.focus();
    } else {
      const control = form.current?.elements.namedItem(target);
      if (control instanceof HTMLInputElement) control.focus();
    }

    pendingFocus.current = null;
  }, [feedback, loading]);

  const showFeedback = (next: RegisterFeedback) => {
    pendingFocus.current = fields.find(({ name }) => next.fields?.[name])?.name ?? 'form';
    setFeedback(next);
  };

  const updateField = (name: RegisterField, value: string) => {
    setFormData(current => ({ ...current, [name]: value }));
    setFeedback(current => {
      const clearMismatch = name === 'password' && current.fields?.password_confirmation === passwordMismatch;
      if (!current.fields?.[name] && !clearMismatch) return current;

      const remaining = { ...current.fields };
      delete remaining[name];
      if (clearMismatch) delete remaining.password_confirmation;
      return { ...current, fields: remaining };
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current) return;

    const fieldErrors: FieldErrors = {};
    if (!formData.phone.startsWith('+98')) fieldErrors.phone = 'Phone number must start with +98.';
    if (formData.password !== formData.password_confirmation) fieldErrors.password_confirmation = passwordMismatch;
    if (Object.keys(fieldErrors).length) {
      showFeedback({ fields: fieldErrors });
      return;
    }

    const submittedForm = event.currentTarget;
    submitting.current = true;
    setLoading(true);
    setFeedback({});

    try {
      const apiResponse = await register(formData);
      sessionStore.saveAuth(apiResponse);
      toast.success('Registration successful!');
      navigate('/main-panel', { replace: true });
    } catch (error) {
      showFeedback(readRegisterError(error, formData, new FormData(submittedForm)));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-8 font-academy text-body text-ink sm:px-6">
      <section
        aria-labelledby="register-heading"
        className="w-full max-w-lg rounded-panel border border-divider bg-surface p-5 sm:p-8"
      >
        <div className="mb-4 flex justify-end"><LanguageSwitch /></div>
        <h1 id="register-heading" className="mb-6 text-auth-title sm:text-auth-title-wide">
          Create your account
        </h1>
        <p className="sr-only" role="status">{loading ? 'Creating account…' : ''}</p>
        <form ref={form} className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit} aria-busy={loading}>
          {feedback.form && (
            <p
              ref={errorMessage}
              role="alert"
              tabIndex={-1}
              className="academy-focus rounded-control border border-danger-border bg-danger-bg px-3 py-2 text-body text-danger-fg [overflow-wrap:anywhere] sm:col-span-2"
            >
              {feedback.form}
            </p>
          )}
          {fields.map(({ name, label, type, autoComplete, hint, halfWidth }) => {
            const error = feedback.fields?.[name];
            const hintId = hint ? `register-${name}-hint` : undefined;
            const errorId = error ? `register-${name}-error` : undefined;
            const description = [errorId, hintId].filter(Boolean).join(' ') || undefined;

            return (
              <div key={name} className={halfWidth ? 'min-w-0 space-y-1.5' : 'min-w-0 space-y-1.5 sm:col-span-2'}>
                <label htmlFor={name} className="block text-label">{label}</label>
                <input
                  id={name}
                  name={name}
                  type={type}
                  autoComplete={autoComplete}
                  required
                  value={formData[name]}
                  onChange={event => updateField(name, event.target.value)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={description}
                  className={inputClasses + (error ? ' border-danger-border' : ' border-control-border')}
                />
                {hint && <p id={hintId} className="text-label text-ink-secondary">{hint}</p>}
                {error && (
                  <p id={errorId} className="text-body text-danger-fg [overflow-wrap:anywhere]">{error}</p>
                )}
              </div>
            );
          })}
          <Button type="submit" variant="primary" disabled={loading} className="w-full sm:col-span-2">
            {loading ? 'Creating account…' : (
              <>
                <UserPlus aria-hidden="true" className="h-5 w-5" />
                Create account
              </>
            )}
          </Button>
        </form>
        <p className="mt-4 flex flex-wrap items-center gap-x-2 text-label text-ink-secondary">
          Already have an account?
          <Link to="/login" className="academy-focus inline-flex min-h-control min-w-control items-center justify-center rounded-control font-semibold text-primary underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
