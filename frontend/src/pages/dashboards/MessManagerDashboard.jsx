import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  Receipt,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import StatCard from '../../components/StatCard';
import { useAuth } from '../../context/AuthContext';
import {
  expensesApi,
  inventoryApi,
  mealsApi,
  studentsApi,
} from '../../services/api';
import {
  formatCurrencyFromPaise,
  getCurrentMonthRange,
  getErrorMessage,
  getTodayISO,
} from '../../utils/formatters';

export default function MessManagerDashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [studentCount, setStudentCount] = useState(0);
  const [mealSummary, setMealSummary] = useState(null);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [expenseTotalPaise, setExpenseTotalPaise] = useState(0);

  const today = getTodayISO();
  const { billingMonth, fromDate, toDate } = getCurrentMonthRange();

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [studRes, mealRes, invRes, expRes] = await Promise.all([
          studentsApi.list({ status: 'active', limit: 1 }),
          mealsApi.summary({ fromDate: today, toDate: today }),
          inventoryApi.list({ lowStockOnly: 'true' }),
          expensesApi.summary({ fromDate, toDate }),
        ]);
        if (!active) return;
        setStudentCount(studRes.data.pagination?.total || 0);
        setMealSummary(mealRes.data.data || null);
        setLowStockItems(invRes.data.data || []);
        setExpenseTotalPaise(expRes.data.data?.recordedTotalPaise || 0);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Failed to load mess dashboard'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [today, fromDate, toDate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
        Loading mess operations...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  const mealChartData = (mealSummary?.breakdown || []).map((row) => ({
    meal: row.mealType,
    Present: row.present,
    Absent: row.absent,
    OptedOut: row.opted_out,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {user?.messId?.name || 'Mess'} Operations
        </h1>
        <p className="text-sm text-slate-500">
          Live snapshot for {today} &amp; monthly spend ({billingMonth})
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active Diners"
          value={studentCount}
          icon={Users}
          tone="indigo"
        />
        <StatCard
          label="Today's Present"
          value={mealSummary?.totals?.present || 0}
          sublabel={`Opted out: ${mealSummary?.totals?.opted_out || 0}`}
          icon={UtensilsCrossed}
          tone="emerald"
        />
        <StatCard
          label="Low-Stock Items"
          value={lowStockItems.length}
          icon={AlertTriangle}
          tone={lowStockItems.length > 0 ? 'rose' : 'emerald'}
        />
        <StatCard
          label="Expenses (Month)"
          value={formatCurrencyFromPaise(expenseTotalPaise)}
          icon={Receipt}
          tone="amber"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Today&apos;s Meal Attendance ({today})
          </h2>
          <div className="h-64 w-full">
            {mealChartData.length === 0 ? (
              <p className="flex h-full items-center justify-center text-sm text-slate-400">
                No meal attendance logged yet today.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mealChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="meal" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Present" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Absent" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="OptedOut" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Low-Stock Inventory Alerts
          </h2>
          {lowStockItems.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">
              All inventory items are adequately stocked.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {lowStockItems.slice(0, 8).map((item) => (
                <li
                  key={item._id}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <p className="font-medium text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500 capitalize">
                      {item.category.replace('_', ' ')}
                    </p>
                  </div>
                  <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
                    {item.quantity} / {item.lowStockThreshold} {item.unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
