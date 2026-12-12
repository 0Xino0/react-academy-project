import i18n from '../i18n/index.ts';
import { ArrowRight, CalendarDays, Users, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import AdminSidebar from '../components/AdminSidebar';
import AppShell from '../components/AppShell';

const shortcuts = [
  { to: '/admin/schedule', get label() { return i18n.t('ui:classSchedule'); }, icon: CalendarDays },
  { to: '/admin/financial', get label() { return i18n.t('ui:financialAffairs'); }, icon: Wallet },
  { to: '/admin/classes', get label() { return i18n.t('ui:classes'); }, icon: Users },
];

export default function AdminDashboard() {
  return (
    <AppShell navigation={onNavigate => <AdminSidebar responsive onNavigate={onNavigate} />}>
      <h1 className="text-page-title lg:text-page-title-wide">{i18n.t('ui:dashboard')}</h1>

      <section aria-labelledby="dashboard-shortcuts" className="mt-6">
        <h2 id="dashboard-shortcuts" className="text-section-title">{i18n.t('ui:frequentlyUsed')}</h2>
        <ul className="mt-3 grid gap-3 md:grid-cols-3 lg:gap-4">
          {shortcuts.map(({ to, label, icon: Icon }) => (
            <li key={to} className="min-w-0">
              <Link
                to={to}
                className="academy-focus group flex h-full items-center gap-3 rounded-panel border border-divider bg-surface p-3 text-ink transition-colors duration-surface ease-academy hover:border-primary hover:bg-surface-hover active:bg-selected motion-reduce:transition-none lg:p-4"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-surface-subtle text-primary"
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1 break-words text-label font-semibold">{label}</span>
                <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-secondary group-hover:text-primary rtl:rotate-180" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </AppShell>
  );
}
