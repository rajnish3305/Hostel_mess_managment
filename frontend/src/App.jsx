import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import AppLayout from './components/AppLayout';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';

const LoginPage = lazy(() => import('./pages/LoginPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const HostelsPage = lazy(() => import('./pages/HostelsPage'));
const StaffPage = lazy(() => import('./pages/StaffPage'));
const StudentsPage = lazy(() => import('./pages/StudentsPage'));
const MenusPage = lazy(() => import('./pages/MenusPage'));
const MealsPage = lazy(() => import('./pages/MealsPage'));
const InventoryPage = lazy(() => import('./pages/InventoryPage'));
const ExpensesPage = lazy(() => import('./pages/ExpensesPage'));
const BillingPage = lazy(() => import('./pages/BillingPage'));
const PaymentsPage = lazy(() => import('./pages/PaymentsPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));

function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500">
      <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
      Loading page...
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />

              <Route
                path="/hostels"
                element={
                  <ProtectedRoute allowedRoles={['central_admin', 'hostel_admin']}>
                    <HostelsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/students"
                element={
                  <ProtectedRoute
                    allowedRoles={['central_admin', 'hostel_admin', 'mess_manager']}
                  >
                    <StudentsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/menus" element={<MenusPage />} />
              <Route path="/meals" element={<MealsPage />} />
              <Route
                path="/inventory"
                element={
                  <ProtectedRoute
                    allowedRoles={['central_admin', 'hostel_admin', 'mess_manager']}
                  >
                    <InventoryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expenses"
                element={
                  <ProtectedRoute
                    allowedRoles={['central_admin', 'hostel_admin', 'mess_manager']}
                  >
                    <ExpensesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/billing"
                element={
                  <ProtectedRoute
                    allowedRoles={['central_admin', 'hostel_admin', 'student']}
                  >
                    <BillingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/payments"
                element={
                  <ProtectedRoute
                    allowedRoles={['central_admin', 'hostel_admin', 'student']}
                  >
                    <PaymentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports"
                element={
                  <ProtectedRoute allowedRoles={['central_admin', 'hostel_admin']}>
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/staff"
                element={
                  <ProtectedRoute allowedRoles={['central_admin', 'hostel_admin']}>
                    <StaffPage />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
