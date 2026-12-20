import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CreditCard,
  Loader2,
  Receipt,
  TrendingUp,
  Users,
  Wallet,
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
  financeApi,
  hostelsApi,
  inventoryApi,
} from '../../services/api';
import {
  formatCurrencyFromPaise,
  getCurrentMonthRange,
  getErrorMessage,
} from '../../utils/formatters';

export default function AdminDashboard() {
  const { user } = useAuth();
  const isCentral = user?.role === 'central_admin';
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hostels, setHostels] = useState([]);
  const [report, setReport] = useState(null);
  const [expenseSummary, setExpenseSummary] = useState(null);
  const [lowStockCount, setLowStockCount] = useState(0);

  const { billingMonth, fromDate, toDate } = getCurrentMonthRange();

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [hostelRes, reportRes, expenseRes, invRes] = await Promise.all([
          hostelsApi.list(),
          financeApi.summary({ fromDate, toDate }),
          expensesApi.summary({ fromDate, toDate }),
          inventoryApi.list({ lowStockOnly: 'true' }),
        ]);
        if (!active) return;
        setHostels(hostelRes.data.data || []);
        setReport(reportRes.data.data || null);
        setExpenseSummary(expenseRes.data.data || null);
        setLowStockCount(invRes.data.count || 0);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Failed to load dashboard data'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [fromDate, toDate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
        Loading live hostel metrics...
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

  const consolidated = report?.consolidated || {};
  const byHostel = report?.byHostel || [];

  const hostelChartData = byHostel.map((row) => ({
    name: row.hostelCode,
    Billed: Number((row.totalBilledPaise / 100).toFixed(2)),
    Collected: Number((row.totalCollectedPaise / 100).toFixed(2)),
    Expenses: Number((row.totalExpensesPaise / 100).toFixed(2)),
  }));

  const categoryChartData = (expenseSummary?.byCategory || []).map((row) => ({
    category: row.category.replace('_', ' '),
    Amount: Number((row.totalPaise / 100).toFixed(2)),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isCentral ? 'Central Admin Overview' : `${user?.hostelId?.name || 'Hostel'} Overview`}
          </h1>
          <p className="text-sm text-slate-500">
            Live financial &amp; operational metrics for {billingMonth}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label={isCentral ? 'Active Hostels' : 'Hostel Capacity'}
          value={isCentral ? hostels.length : hostels[0]?.capacity ?? 0}
          sublabel={isCentral ? `${hostels.filter((h) => h.isActive).length} active` : hostels[0]?.mess?.name || 'Assigned Mess'}
          icon={Building2}
          tone="indigo"
        />
        <StatCard
          label="Active Students"
          value={consolidated.activeStudentCount || 0}
          sublabel="Enrolled & active"
          icon={Users}
          tone="indigo"
        />
        <StatCard
          label="Collected (Month)"
          value={formatCurrencyFromPaise(consolidated.totalCollectedPaise)}
          sublabel={`Billed: ${formatCurrencyFromPaise(consolidated.totalBilledPaise)}`}
          icon={Wallet}
          tone="emerald"
        />
        <StatCard
          label="Expenses (Month)"
          value={formatCurrencyFromPaise(consolidated.totalExpensesPaise)}
          sublabel={`Net cashflow: ${formatCurrencyFromPaise(consolidated.netCashflowPaise)}`}
          icon={Receipt}
          tone="amber"
        />
        <StatCard
          label="Outstanding Dues"
          value={formatCurrencyFromPaise(consolidated.outstandingDuesPaise)}
          sublabel={`Advance credits: ${formatCurrencyFromPaise(consolidated.advanceCreditsPaise)}`}
          icon={CreditCard}
          tone="rose"
        />
        <StatCard
          label="Low-Stock Alerts"
          value={lowStockCount}
          sublabel="Items at or below threshold"
          icon={AlertTriangle}
          tone={lowStockCount > 0 ? 'rose' : 'emerald'}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-brand-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Billed vs Collected vs Expenses (INR)
            </h2>
          </div>
          <div className="h-72 w-full">
            {hostelChartData.length === 0 ? (
              <p className="flex h-full items-center justify-center text-sm text-slate-400">
                No hostel financial data yet for {billingMonth}.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hostelChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Billed" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Collected" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Expenses" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <Receipt className="h-5 w-5 text-amber-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Expense Breakdown by Category (INR)
            </h2>
          </div>
          <div className="h-72 w-full">
            {categoryChartData.length === 0 ? (
              <p className="flex h-full items-center justify-center text-sm text-slate-400">
                No expenses recorded yet for {billingMonth}.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 12 }} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={90}
                    tick={{ fontSize: 12 }}
                  />
                  <Tooltip />
                  <Bar dataKey="Amount" fill="#f59e0b" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Hostel Financial Summary ({billingMonth})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Hostel</th>
                <th className="px-5 py-3">Students</th>
                <th className="px-5 py-3">Billed</th>
                <th className="px-5 py-3">Collected</th>
                <th className="px-5 py-3">Expenses</th>
                <th className="px-5 py-3">Net Cashflow</th>
                <th className="px-5 py-3">Dues</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {byHostel.map((row) => (
                <tr key={row.hostelId} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-5 py-3 font-medium text-slate-900">
                    {row.hostelName}{' '}
                    <span className="text-xs text-slate-400">({row.hostelCode})</span>
                  </td>
                  <td className="px-5 py-3 text-slate-600">
                    {row.activeStudentCount}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-slate-700">
                    {formatCurrencyFromPaise(row.totalBilledPaise, row.currency)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-emerald-700">
                    {formatCurrencyFromPaise(row.totalCollectedPaise, row.currency)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-amber-700">
                    {formatCurrencyFromPaise(row.totalExpensesPaise, row.currency)}
                  </td>
                  <td
                    className={`whitespace-nowrap px-5 py-3 font-medium ${
                      row.netCashflowPaise >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {formatCurrencyFromPaise(row.netCashflowPaise, row.currency)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 font-medium text-rose-700">
                    {formatCurrencyFromPaise(row.outstandingDuesPaise, row.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
