import i18n from '../i18n/index.ts';
import { Users, CalendarDays, BookOpen, MessageSquare, Users2, Calendar, GraduationCap, DollarSign, Home } from 'lucide-react';
import { NavLink, useMatch, useNavigate } from 'react-router-dom';

const links = [
  { to: '/admin/registration-policy', get label() { return i18n.t('ui:enrollmentPolicy'); }, icon: BookOpen },
  { to: '/admin-dashboard', get label() { return i18n.t('ui:home'); }, icon: Home },
  { to: '/admin/teachers', get label() { return i18n.t('ui:teachers'); }, icon: Users },
  { to: '/admin/terms', get label() { return i18n.t('ui:terms'); }, icon: CalendarDays },
  { to: '/admin/courses', get label() { return i18n.t('ui:courses'); }, icon: BookOpen },
  { to: '/admin/classes', get label() { return i18n.t('ui:classes'); }, icon: MessageSquare },
  { to: '/admin/students', get label() { return i18n.t('ui:students2'); }, icon: Users2 },
  { to: '/admin/schedule', get label() { return i18n.t('ui:schedule'); }, icon: Calendar },
  { to: '/admin/grades', get label() { return i18n.t('ui:grades'); }, icon: GraduationCap },
  { to: '/admin/financial', get label() { return i18n.t('ui:financial'); }, icon: DollarSign },
];

interface Props {
  responsive?: boolean;
  onNavigate?: () => void;
}

export default function AdminSidebar({ responsive, onNavigate }: Props = {}) {
  const navigate = useNavigate();
  const registeringTeacher = useMatch('/admin/teachers/new');

  if (responsive) {
    return (
      <nav aria-label={i18n.t('ui:managerNavigation')} className="space-y-1">
        {links.map(({ to, label, icon: Icon }) => {
          const currentSection = to === '/admin/teachers' && !!registeringTeacher;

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
        {links.map(({ to, label, icon: Icon }) => (
          <button key={to} onClick={() => navigate(to)} className="w-full flex items-center px-3 py-2.5 text-sm font-medium text-gray-600 rounded-lg hover:bg-gray-50">
            <Icon className="w-5 h-5 me-3" />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
