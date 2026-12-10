import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { LogIn } from 'lucide-react';
import Button from '../components/ui/Button';
import LanguageSwitch from '../components/LanguageSwitch';
import { login } from '../services/api';
import { staleErrorMessage } from '../services/errorMessage';
import { sessionStore } from '../services/session';

type LoginField = 'email' | 'password';
type LoginFeedback = Partial<Record<LoginField | 'form', string>>;
type LoginErrorResponse = {
  message?: unknown;
  errors?: Partial<Record<LoginField, unknown>>;
};

const inputClasses =
  'academy-focus block min-h-control w-full rounded-control border bg-surface px-3 py-2 text-body text-ink';

function readFieldError(value: unknown): string | undefined {
  const messages = Array.isArray(value) ? value : [value];
  return messages
    .filter((message): message is string => typeof message === 'string')
    .map(message => message.trim())
    .filter(Boolean)
    .join(' ') || undefined;
}

function readLoginError(error: unknown): LoginFeedback {
  if (!axios.isAxiosError<LoginErrorResponse>(error)) {
    const message = error instanceof Error && error.message
      ? error.message
      : 'Unexpected error. Please try again.';
    return { form: message };
  }

  const staleMessage = staleErrorMessage(error);
  if (staleMessage) return { form: staleMessage };

  if (error.code === 'ERR_NETWORK') {
    return { form: 'Could not reach the server. Check your connection and try again.' };
  }

  const { status, data } = error.response ?? {};
  const message = typeof data?.message === 'string' ? data.message.trim() : '';

  if (status === 422) {
    const email = readFieldError(data?.errors?.email);
    const password = readFieldError(data?.errors?.password);
    return email || password
      ? { email, password }
      : { form: message || 'Check your sign-in details and try again.' };
  }

  if (status === 401) {
    return { form: 'Invalid email or password.' };
  }

  if (status && status >= 500) {
    return { form: 'Server error. Please try again later.' };
  }

  return { form: message || 'Sign-in failed. Please try again.' };
}

export default function Login() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [feedback, setFeedback] = useState<LoginFeedback>({});
  const submitting = useRef(false);
  const emailInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const errorMessage = useRef<HTMLParagraphElement>(null);
  const pendingFocus = useRef<keyof LoginFeedback | null>(null);

  useEffect(() => {
    if (loading || !pendingFocus.current) return;

    const targets = { email: emailInput, password: passwordInput, form: errorMessage };
    targets[pendingFocus.current].current?.focus();
    pendingFocus.current = null;
  }, [feedback, loading]);

  const updateField = (field: LoginField, value: string) => {
    setFormData(current => ({ ...current, [field]: value }));
    setFeedback(current => current[field] ? { ...current, [field]: undefined } : current);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current) return;

    submitting.current = true;
    setLoading(true);
    setFeedback({});

    try {
      const apiResponse = await login(formData);
      const session = sessionStore.saveAuth(apiResponse);
      navigate(session.user.role === 'manager' ? '/admin-dashboard' : '/main-panel', { replace: true });
    } catch (error) {
      const nextFeedback = readLoginError(error);
      if (emailInput.current?.value !== formData.email) delete nextFeedback.email;
      if (passwordInput.current?.value !== formData.password) delete nextFeedback.password;
      if (!nextFeedback.email && !nextFeedback.password && !nextFeedback.form) {
        nextFeedback.form = 'Check your updated sign-in details and try again.';
      }
      pendingFocus.current = nextFeedback.email ? 'email' : nextFeedback.password ? 'password' : 'form';
      setFeedback(nextFeedback);
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-8 font-academy text-body text-ink sm:px-6">
      <section
        aria-labelledby="login-heading"
        className="w-full max-w-md rounded-panel border border-divider bg-surface p-5 sm:p-8"
      >
        <div className="mb-4 flex justify-end"><LanguageSwitch /></div>
        <h1 id="login-heading" className="mb-6 text-auth-title sm:text-auth-title-wide">
          Sign in to your account
        </h1>
        <p className="sr-only" role="status">{loading ? 'Signing in…' : ''}</p>
        <form className="space-y-4" onSubmit={handleSubmit} aria-busy={loading}>
          {feedback.form && (
            <p
              ref={errorMessage}
              role="alert"
              tabIndex={-1}
              className="academy-focus rounded-control border border-danger-border bg-danger-bg px-3 py-2 text-body text-danger-fg [overflow-wrap:anywhere]"
            >
              {feedback.form}
            </p>
          )}
          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-label">Email address</label>
            <input
              ref={emailInput}
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={formData.email}
              onChange={event => updateField('email', event.target.value)}
              aria-invalid={feedback.email ? true : undefined}
              aria-describedby={feedback.email ? 'login-email-error' : undefined}
              className={inputClasses + (feedback.email ? ' border-danger-border' : ' border-control-border')}
            />
            {feedback.email && (
              <p id="login-email-error" className="text-body text-danger-fg [overflow-wrap:anywhere]">
                {feedback.email}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-label">Password</label>
            <input
              ref={passwordInput}
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={formData.password}
              onChange={event => updateField('password', event.target.value)}
              aria-invalid={feedback.password ? true : undefined}
              aria-describedby={feedback.password ? 'login-password-error' : undefined}
              className={inputClasses + (feedback.password ? ' border-danger-border' : ' border-control-border')}
            />
            {feedback.password && (
              <p id="login-password-error" className="text-body text-danger-fg [overflow-wrap:anywhere]">
                {feedback.password}
              </p>
            )}
          </div>
          <Button type="submit" variant="primary" disabled={loading} className="w-full">
            {loading ? 'Signing in…' : (
              <>
                <LogIn aria-hidden="true" className="h-5 w-5" />
                Sign in
              </>
            )}
          </Button>
        </form>
        <Button
          variant="secondary"
          className="mt-3 w-full"
          onClick={() => navigate('/register')}
          disabled={loading}
        >
          Create an account
        </Button>
      </section>
    </main>
  );
}
