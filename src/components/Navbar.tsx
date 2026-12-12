import { roleLabel } from '../i18n/presentation';
import i18n from '../i18n/index.ts';
import { LogOut, User } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import { useSession } from '../hooks/useSession';
import { sessionStore } from '../services/session';
import { logout } from '../services/api';
import { useNavigate } from 'react-router-dom';
import Button from './ui/Button';
import LanguageSwitch from './LanguageSwitch';

export default function Navbar({ navigationToggle }: { navigationToggle?: ReactNode } = {}) {
  const navigate = useNavigate();
  const user = useSession()?.user;
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } catch {
      toast.error(i18n.t('ui:signedOutOnThisDeviceServerSignOut'));
    } finally {
      if (!sessionStore.getSnapshot()) navigate('/login', { replace: true });
      setLoggingOut(false);
    }
  };

  const goHome = () => navigate(user?.role === 'manager' ? '/admin-dashboard' : '/main-panel');
  const logoutButton = (
    <Button onClick={handleLogout} disabled={loggingOut}>
      <LogOut size={18} aria-hidden="true" />
      <span>{i18n.t('ui:logout')}</span>
    </Button>
  );

  if (navigationToggle) {
    return (
      <header className="border-b border-divider bg-surface">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-4 py-2 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,auto)_auto] sm:gap-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,auto)_auto] lg:px-8">
          <div className="lg:hidden">{navigationToggle}</div>
          <button type="button" onClick={goHome} className="academy-focus min-h-control justify-self-start rounded-control text-start font-semibold [overflow-wrap:anywhere] sm:text-section-title">
            {i18n.t('ui:englishAcademy')}
          </button>
          {user && (
            <div className="col-span-3 col-start-1 row-start-2 flex min-w-0 items-start gap-2 text-ink-secondary sm:col-span-1 sm:col-start-3 sm:row-start-1 lg:col-start-2">
              <User size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
              <span className="min-w-0 text-label [overflow-wrap:anywhere]"><bdi>{user.firstName} {user.lastName}</bdi> · <span className="capitalize">{roleLabel(user.role)}</span></span>
            </div>
          )}
          <div className="col-start-3 row-start-1 flex items-center justify-self-end gap-2 sm:col-start-4 lg:col-start-3">
            <LanguageSwitch />
            {user && logoutButton}
          </div>
        </div>
      </header>
    );
  }

  return (
    <nav className="bg-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex justify-between h-16">
          <div className="flex items-center">
            <button
              onClick={goHome}
              className="text-xl font-semibold hover:text-gray-600 transition-colors"
            >
              {i18n.t('ui:englishAcademy')}
            </button>
          </div>
          
          <div className="flex items-center gap-4">
            <LanguageSwitch />
            {user && (
              <>
                <div className="flex items-center gap-2">
                  <User size={20} />
                  <span className="font-medium">{user.firstName} {user.lastName}</span>
                  <span className="text-sm text-gray-500 capitalize">({roleLabel(user.role)})</span>
                </div>
                {logoutButton}
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
