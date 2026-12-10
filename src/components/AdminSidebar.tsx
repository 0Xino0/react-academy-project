import { Users, CalendarDays, BookOpen, MessageSquare, Users2, Calendar, GraduationCap, DollarSign, Home } from 'lucide-react';
import { NavLink, useMatch, useNavigate } from 'react-router-dom';

const links = [
  { to: '/admin/registration-policy', label: 'Enrollment policy', icon: BookOpen },
  { to: '/admin-dashboard', label: 'Home', icon: Home },
  { to: '/admin/teachers', label: 'Teachers', icon: Users },
  { to: '/admin/terms', label: 'Terms', icon: CalendarDays },
  { to: '/admin/courses', label: 'Courses', icon: BookOpen },
  { to: '/admin/classes', label: 'Classes', icon: MessageSquare },
  { to: '/admin/students', label: 'Students', icon: Users2 },
  { to: '/admin/schedule', label: 'Schedule', icon: Calendar },
  { to: '/admin/grades', label: 'Grades', icon: GraduationCap },
  { to: '/admin/financial', label: 'Financial', icon: DollarSign },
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
      <nav aria-label="Manager navigation" className="space-y-1">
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
        <h2 className="text-sm font-medium text-gray-500">Menu</h2>
      </div>
      <nav className="space-y-1">
        {links.map(({ to, label, icon: Icon }) => (
          <button key={to} onClick={() => navigate(to)} className="w-full flex items-center px-3 py-2.5 text-sm font-medium text-gray-600 rounded-lg hover:bg-gray-50">
            <Icon className="w-5 h-5 mr-3" />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
