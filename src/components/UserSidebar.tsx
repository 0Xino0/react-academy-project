import i18n from '../i18n/index.ts';
import { Home, BookOpen, GraduationCap, DollarSign } from 'lucide-react';
import { NavLink, useMatch, useNavigate } from 'react-router-dom';
import { useSession } from '../hooks/useSession';

const links = [
  { to: '/main-panel', get label() { return i18n.t('ui:home'); }, icon: Home },
  { to: '/classes', get label() { return i18n.t('ui:classes'); }, icon: BookOpen },
  { to: '/grades', get label() { return i18n.t('ui:grades'); }, icon: GraduationCap },
];
const paymentLink = { to: '/payment', get label() { return i18n.t('ui:payment'); }, icon: DollarSign };

interface Props {
  responsive?: boolean;
  onNavigate?: () => void;
}

export default function UserSidebar({ responsive, onNavigate }: Props = {}) {
  const navigate = useNavigate();
  const recordingGrades = useMatch('/grades/record/:class_id');
  const user = useSession()?.user;
  const isStudent = user?.role === 'student';
  const visibleLinks = isStudent ? [...links, paymentLink] : links;

  if (responsive) {
    return (
      <nav aria-label={isStudent ? i18n.t('ui:studentNavigation') : i18n.t('ui:teacherNavigation')} className="space-y-1">
        {visibleLinks.map(({ to, label, icon: Icon }) => {
          const currentSection = to === '/grades' && !!recordingGrades;

          return (
            <NavLink
              key={to}
              to={to}
              end={!currentSection}
              aria-current={currentSection ? 'location' : 'page'}
              onClick={onNavigate}
              className="academy-focus flex min-h-control items-center gap-3 rounded-e-control border-s-[3px] border-transparent px-3 py-2 text-label text-ink-secondary hover:bg-surface-hover aria-[current]:border-primary aria-[current]:bg-selected aria-[current]:font-semibold aria-[current]:text-on-selected"
            >
              <Icon size={18} aria-hidden="true" className="shrink-0" />
              {label}
            </NavLink>
          );
        })}
      </nav>
    );
  }

  return (
    <div className="w-64 min-h-[calc(100vh-64px)] bg-white shadow-sm p-4">
      <div className="mb-6">
        <h2 className="text-sm font-medium text-gray-500">{i18n.t('ui:menu')}</h2>
      </div>
      <nav className="space-y-1">
        {visibleLinks.map(({ to, label, icon: Icon }) => (
          <button
            key={to}
            onClick={() => navigate(to)}
            className="w-full flex items-center px-3 py-2.5 text-sm font-medium text-gray-600 rounded-lg hover:bg-gray-50"
          >
            <Icon className="w-5 h-5 me-3" />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
