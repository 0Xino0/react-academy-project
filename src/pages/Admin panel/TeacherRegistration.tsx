import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft } from 'lucide-react';
import AdminSidebar from '../../components/AdminSidebar';
import AppShell from '../../components/AppShell';
import Button from '../../components/ui/Button';
import { useSession } from '../../hooks/useSession';
import { registerTeacher } from '../../services/api';
import { staleErrorMessage } from '../../services/errorMessage';
import { peopleError } from '../../services/people';
import type { TeacherRegistrationData } from '../../types/teachers';

type Field = keyof TeacherRegistrationData;
type FieldErrors = Partial<Record<Field, string>>;
type Feedback = { fields?: FieldErrors; form?: string };
type ErrorResponse = { errors?: Record<string, unknown> };
type FieldDefinition = {
  name: Field;
  label: string;
  type: 'text' | 'tel' | 'email' | 'password';
  hint?: string;
  pattern?: string;
  maxLength?: number;
};

const initialForm: TeacherRegistrationData = {
  national_id: '',
  first_name: '',
  last_name: '',
  phone: '',
  email: '',
  password: '',
  password_confirmation: '',
};

const fields: readonly FieldDefinition[] = [
  { name: 'national_id', label: 'National ID', type: 'text', hint: 'Enter 10 digits, including any leading zero.', pattern: '[0-9]{10}', maxLength: 10 },
  { name: 'first_name', label: 'First name', type: 'text', maxLength: 255 },
  { name: 'last_name', label: 'Last name', type: 'text', maxLength: 255 },
  { name: 'phone', label: 'Phone number', type: 'tel', hint: 'Start with +989, followed by 9 digits.', pattern: '[+]989[0-9]{9}' },
  { name: 'email', label: 'Email address', type: 'email' },
  { name: 'password', label: 'Password', type: 'password', hint: 'Use at least 8 characters.' },
  { name: 'password_confirmation', label: 'Confirm password', type: 'password' },
];

const phoneError = 'Enter an Iranian mobile number in +989xxxxxxxxx format.';
const nationalIdError = 'National ID must have exactly 10 digits.';
const passwordLengthError = 'Use at least 8 characters.';
const passwordMismatch = 'Passwords do not match.';
const fallbackError = 'The teacher account could not be created. Please try again.';
const inputClasses =
  'academy-focus block min-h-control w-full min-w-0 rounded-control border bg-surface px-3 py-2 text-body text-ink disabled:bg-disabled-surface disabled:text-ink-muted';

function readError(error: unknown): Feedback {
  if (axios.isAxiosError<ErrorResponse>(error) && error.response?.status === 422) {
    const staleMessage = staleErrorMessage(error);
    if (staleMessage) return { form: staleMessage };

    const details = error.response.data?.errors;
    const fieldErrors: FieldErrors = {};
    const generalErrors: string[] = [];

    if (details && typeof details === 'object') {
      for (const [name, value] of Object.entries(details)) {
        const messages = Array.isArray(value) ? value : [value];
        const message = messages
          .filter((entry): entry is string => typeof entry === 'string')
          .map(entry => entry.trim())
          .filter(Boolean)
          .join(' ');
        if (!message) continue;

        const field = fields.find(field => field.name === name);
        if (field) fieldErrors[field.name] = message;
        else generalErrors.push(message);
      }
    }

    if (Object.keys(fieldErrors).length || generalErrors.length) {
      return { fields: fieldErrors, form: generalErrors.join(' ') || undefined };
    }
  }

  const message = peopleError(error, fallbackError);
  return { form: typeof message === 'string' && message.trim() ? message : fallbackError };
}

function nativeError(input: HTMLInputElement, field: FieldDefinition) {
  if (input.validity.valueMissing) return field.label + ' is required.';
  if (input.validity.patternMismatch) return field.name === 'national_id' ? nationalIdError : phoneError;
  if (input.validity.typeMismatch) return 'Enter a valid email address.';
  if (input.validity.tooShort) return passwordLengthError;
  return input.validationMessage;
}

export default function TeacherRegistration() {
  const userId = useSession()?.user.id;
  const version = useRef(0);
  const submitting = useRef(false);
  const formElement = useRef<HTMLFormElement>(null);
  const formError = useRef<HTMLParagraphElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const pendingFocus = useRef<Field | 'form' | 'success' | null>(null);
  const [form, setForm] = useState<TeacherRegistrationData>(initialForm);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>({});
  const [created, setCreated] = useState(false);

  useEffect(() => {
    version.current += 1;
    submitting.current = false;
    pendingFocus.current = null;
    setForm(initialForm);
    setFeedback({});
    setCreated(false);
    setLoading(false);

    return () => { version.current += 1; };
  }, [userId]);

  useEffect(() => {
    const target = pendingFocus.current;
    if (loading || !target) return;

    pendingFocus.current = null;
    if (target === 'form') formError.current?.focus();
    else if (target === 'success') {
      if (document.activeElement === document.body) status.current?.focus();
    } else {
      const field = formElement.current?.elements.namedItem(target);
      if (field instanceof HTMLInputElement) field.focus();
    }
  }, [loading, feedback, created]);

  const showFeedback = (next: Feedback) => {
    pendingFocus.current = fields.find(field => next.fields?.[field.name])?.name ?? 'form';
    setFeedback(next);
  };

  const updateField = (name: Field, value: string) => {
    setForm(previous => ({ ...previous, [name]: value }));
    setCreated(false);
    setFeedback(previous => {
      const clearMismatch = name === 'password' && previous.fields?.password_confirmation === passwordMismatch;
      if (!previous.fields?.[name] && !clearMismatch) return previous;

      const remaining = { ...previous.fields };
      delete remaining[name];
      if (clearMismatch) delete remaining.password_confirmation;
      return { ...previous, fields: remaining };
    });
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current) return;

    setCreated(false);
    const errors: FieldErrors = {};
    if (!/^\d{10}$/.test(form.national_id)) errors.national_id = nationalIdError;
    if (!/^\+989\d{9}$/.test(form.phone)) errors.phone = phoneError;
    if (form.password.length < 8) errors.password = passwordLengthError;
    if (form.password !== form.password_confirmation) errors.password_confirmation = passwordMismatch;
    if (Object.keys(errors).length) {
      showFeedback({ fields: errors });
      return;
    }

    const current = version.current;
    submitting.current = true;
    setLoading(true);
    setFeedback({});

    try {
      await registerTeacher(form);
      if (current !== version.current) return;

      setForm(initialForm);
      setCreated(true);
      pendingFocus.current = 'success';
    } catch (error) {
      if (current === version.current) showFeedback(readError(error));
    } finally {
      if (current === version.current) {
        submitting.current = false;
        setLoading(false);
      }
    }
  };

  return (
    <AppShell navigation={onNavigate => <AdminSidebar responsive onNavigate={onNavigate} />}>
      <section aria-labelledby="teacher-registration-heading" className="max-w-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h1 id="teacher-registration-heading" className="text-page-title lg:text-page-title-wide">Register teacher</h1>
          <Link
            to="/admin/teachers"
            className="academy-focus inline-flex min-h-control items-center gap-2 rounded-control px-2 text-label text-primary hover:bg-surface-hover"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Back to teachers
          </Link>
        </div>

        <p
          role="status"
          ref={status}
          tabIndex={-1}
          className={created
            ? 'academy-focus rounded-control border border-success-border bg-success-bg px-3 py-2 text-success-fg'
            : 'sr-only'}
        >
          {loading ? 'Creating teacher account…' : created ? 'Teacher account created.' : ''}
        </p>

        <form ref={formElement} onSubmit={submit} aria-busy={loading} className="space-y-4 rounded-panel border border-divider bg-surface p-4 sm:p-6">
          {feedback.form && (
            <p ref={formError} role="alert" tabIndex={-1} className="academy-focus rounded-control border border-danger-border bg-danger-bg px-3 py-2 text-danger-fg [overflow-wrap:anywhere]">
              {feedback.form}
            </p>
          )}

          <fieldset disabled={loading} className="grid min-w-0 gap-4 sm:grid-cols-2">
            {fields.map(field => {
              const { name, label, type, hint, pattern, maxLength } = field;
              const error = feedback.fields?.[name];
              const hintId = hint ? 'teacher-' + name + '-hint' : undefined;
              const errorId = error ? 'teacher-' + name + '-error' : undefined;
              const description = [errorId, hintId].filter(Boolean).join(' ') || undefined;

              return (
                <div key={name} className={name === 'national_id' ? 'min-w-0 space-y-1.5 sm:col-span-2' : 'min-w-0 space-y-1.5'}>
                  <label htmlFor={name} className="block text-label">{label}</label>
                  <input
                    id={name}
                    name={name}
                    type={type}
                    required
                    minLength={type === 'password' ? 8 : undefined}
                    maxLength={maxLength}
                    pattern={pattern}
                    inputMode={name === 'national_id' ? 'numeric' : undefined}
                    autoComplete={type === 'password' ? 'new-password' : undefined}
                    value={form[name]}
                    onChange={event => updateField(name, event.target.value)}
                    onInvalid={event => {
                      const message = nativeError(event.currentTarget, field);
                      setCreated(false);
                      setFeedback(previous => ({ fields: { ...previous.fields, [name]: message } }));
                    }}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={description}
                    className={inputClasses + (error ? ' border-danger-border' : ' border-control-border')}
                  />
                  {hint && <p id={hintId} className="text-label text-ink-secondary">{hint}</p>}
                  {error && <p id={errorId} className="text-label text-danger-fg [overflow-wrap:anywhere]">{error}</p>}
                </div>
              );
            })}

            <Button type="submit" variant="primary" disabled={loading} className="w-full sm:col-span-2 sm:w-auto sm:justify-self-start">
              {loading ? 'Creating account…' : 'Create teacher account'}
            </Button>
          </fieldset>
        </form>
      </section>
    </AppShell>
  );
}
