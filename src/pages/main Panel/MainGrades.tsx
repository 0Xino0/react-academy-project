import i18n from '../../i18n/index.ts';
import { useSession } from '../../hooks/useSession';
import TeacherGrades from '../../components/TeacherGrades';
import StudentGrades from '../../components/StudentGrades';
import AppShell from '../../components/AppShell';
import UserSidebar from '../../components/UserSidebar';

export default function MainGrades() {
  const user = useSession()?.user;

  return (
    <AppShell navigation={onNavigate => <UserSidebar responsive onNavigate={onNavigate} />}>
      <div className="space-y-5">
        <h1 className="text-page-title lg:text-page-title-wide">{i18n.t('ui:grades')}</h1>
        {user?.role === 'teacher' && <TeacherGrades key={user.id} />}
        {user?.role === 'student' && <StudentGrades key={user.id} />}
      </div>
    </AppShell>
  );
}
