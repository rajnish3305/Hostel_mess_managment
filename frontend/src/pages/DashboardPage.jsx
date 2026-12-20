import { useAuth } from '../context/AuthContext';
import AdminDashboard from './dashboards/AdminDashboard';
import MessManagerDashboard from './dashboards/MessManagerDashboard';
import StudentDashboard from './dashboards/StudentDashboard';

export default function DashboardPage() {
  const { user } = useAuth();

  if (user?.role === 'central_admin' || user?.role === 'hostel_admin') {
    return <AdminDashboard />;
  }
  if (user?.role === 'mess_manager') {
    return <MessManagerDashboard />;
  }
  return <StudentDashboard />;
}
