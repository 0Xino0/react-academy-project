import i18n from '../i18n/index.ts';
import { Menu } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Navbar from './Navbar';
import Button from './ui/Button';
import Dialog from './ui/Dialog';

interface Props {
  navigation(onNavigate?: () => void): ReactNode;
  children: ReactNode;
}

export default function AppShell({ navigation, children }: Props) {
  const [navigationOpen, setNavigationOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!navigationOpen) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const dismissAtDesktop = () => {
      if (desktop.matches) setNavigationOpen(false);
    };
    dismissAtDesktop();
    desktop.addEventListener('change', dismissAtDesktop);
    return () => desktop.removeEventListener('change', dismissAtDesktop);
  }, [navigationOpen]);

  const closeNavigation = () => setNavigationOpen(false);

  return (
    <div className="min-h-screen bg-canvas font-academy text-body text-ink">
      <a href="#main-content" className="academy-focus absolute start-4 top-2 z-10 -translate-y-[200%] rounded-control bg-surface p-3 text-primary underline focus:translate-y-0">
        {i18n.t('ui:skipToContent')}
      </a>
      <Navbar navigationToggle={
        <Button ref={menuButtonRef} aria-haspopup="dialog" aria-expanded={navigationOpen} onClick={() => setNavigationOpen(true)}>
          <Menu size={18} aria-hidden="true" />
          {i18n.t('ui:menu')}
        </Button>
      } />
      <div className="lg:grid lg:min-h-[calc(100dvh_-_4rem)] lg:grid-cols-[var(--width-sidebar)_minmax(0,1fr)]">
        <aside className="hidden border-e border-divider bg-surface-subtle px-3 py-4 lg:block">
          {navigation()}
        </aside>
        <main
          id="main-content"
          ref={mainRef}
          tabIndex={-1}
          className="mx-auto w-full min-w-0 max-w-content px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
        >
          {children}
        </main>
      </div>

      {navigationOpen && (
        <Dialog
          placement="start"
          title={i18n.t('ui:menu')}
          closeLabel={i18n.t('ui:closeNavigation')}
          returnFocusRef={menuButtonRef}
          fallbackFocusRef={mainRef}
          onClose={closeNavigation}
        >
          {navigation(closeNavigation)}
        </Dialog>
      )}
    </div>
  );
}
