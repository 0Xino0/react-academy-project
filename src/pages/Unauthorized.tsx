import i18n from '../i18n/index.ts';
import { useEffect, useRef } from 'react';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Button from '../components/ui/Button';
import LanguageSwitch from '../components/LanguageSwitch';

export default function Unauthorized() {
  const navigate = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-8 font-academy text-body text-ink sm:px-6">
      <section
        aria-labelledby="denied-heading"
        className="w-full max-w-md rounded-panel border border-divider bg-surface p-5 sm:p-8"
      >
        <div className="mb-4 flex justify-end"><LanguageSwitch /></div>
        <span
          aria-hidden="true"
          className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-control bg-danger-bg text-danger-fg"
        >
          <ShieldAlert className="h-5 w-5" />
        </span>
        <h1
          ref={heading}
          id="denied-heading"
          tabIndex={-1}
          aria-describedby="denied-description"
          className="text-auth-title focus:outline-none sm:text-auth-title-wide"
        >
          {i18n.t('auth:accessDenied')}
        </h1>
        <p id="denied-description" className="mt-2 text-ink-secondary">
          {i18n.t('auth:yourAccountDoesNotHavePermissionToView')}
        </p>

        <Button variant="primary" className="mt-6 w-full sm:w-auto" onClick={() => navigate(-1)}>
          <ArrowLeft aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
          {i18n.t('auth:goBack2')}
        </Button>
      </section>
    </main>
  );
}
