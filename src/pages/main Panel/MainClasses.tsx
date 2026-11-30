import { useSession } from '../../hooks/useSession';
import AppShell from '../../components/AppShell';
import UserSidebar from '../../components/UserSidebar';
import TeacherClasses from '../../components/TeacherClasses';
import StudentClasses from '../../components/StudentClasses';

export default function MainClasses() {
  const user = useSession()?.user;

  return (
    <AppShell navigation={onNavigate => <UserSidebar responsive onNavigate={onNavigate} />}>
      <div className="space-y-5">
        <h1 className="text-page-title lg:text-page-title-wide">Classes</h1>
        {user?.role === 'teacher' && <TeacherClasses />}
        {user?.role === 'student' && <StudentClasses key={user.id} />}
      </div>
    </AppShell>
  );
}
