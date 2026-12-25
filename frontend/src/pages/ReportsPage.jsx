import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Download, Loader2, Printer, ShieldCheck } from 'lucide-react';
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
import AlertBanner from '../components/AlertBanner';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import { financeApi } from '../services/api';
import {
  formatCurrencyFromPaise,
  getCurrentMonthRange,
  getErrorMessage,
} from '../utils/formatters';

export default function ReportsPage() {
  const { fromDate: defaultFrom, toDate: defaultTo } = getCurrentMonthRange();
  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(defaultTo);
  const [report, setReport] = useState(null);
  const [recon, setRecon] = useState(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [alert, setAlert] = useState({ type: '', message: '' });

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await financeApi.summary({ fromDate, toDate });
      setReport(res.data.data || null);
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const runReconciliation = async () => {
    setChecking(true);
    setAlert({ type: '', message: '' });
    try {
      const res = await financeApi.reconcile();
      const result = res.data.data;
      setRecon(result);
      setAlert({
        type: result.balanced ? 'success' : 'error',
        message: result.balanced
          ? `Ledger reconciled: all ${result.checkedStudents} student balances match immutable ledger sums.`
          : `Detected ${result.mismatchCount} mismatch(es)!`,
      });
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setChecking(false);
    }
  };

  const c = report?.consolidated || {};
  const chartData = (report?.byHostel || []).map((row) => ({
    name: row.hostelCode,
    Billed: Number((row.totalBilledPaise / 100).toFixed(2)),
    Collected: Number((row.totalCollectedPaise / 100).toFixed(2)),
    Expenses: Number((row.totalExpensesPaise / 100).toFixed(2)),
  }));

  const exportCsv = () => {
    const rows = report?.byHostel || [];
    if (!rows.length) return;
    const headers = [
      'Hostel Code',
      'Hostel Name',
      'Active Students',
      'Billed (INR)',
      'Collected (INR)',
      'Expenses (INR)',
      'Operating Surplus (INR)',
      'Net Cashflow (INR)',
      'Outstanding Dues (INR)',
    ];
    const csvLines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          r.hostelCode,
          `"${String(r.hostelName).replace(/"/g, '""')}"`,
          r.activeStudentCount,
          (r.totalBilledPaise / 100).toFixed(2),
          (r.totalCollectedPaise / 100).toFixed(2),
          (r.totalExpensesPaise / 100).toFixed(2),
          (r.netOperatingSurplusPaise / 100).toFixed(2),
          (r.netCashflowPaise / 100).toFixed(2),
          (r.outstandingDuesPaise / 100).toFixed(2),
        ].join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hostel-financial-report-${fromDate}-to-${toDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Reports"
        subtitle="Consolidated & hostel-wise accounting statements"
        actions={
          <>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
            <button
              type="button"
              onClick={exportCsv}
              disabled={!report?.byHostel?.length}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 print:hidden"
            >
              <Download className="h-4 w-4" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 print:hidden"
            >
              <Printer className="h-4 w-4" />
              Print
            </button>
            <button
              type="button"
              onClick={runReconciliation}
              disabled={checking}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60 print:hidden"
            >
              {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              Verify Ledger
            </button>
          </>
        }
      />

      <AlertBanner type={alert.type} message={alert.message} onClose={() => setAlert({ type: '', message: '' })} />

      {loading ? (
        <div className="flex items-center justify-center py-20 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
          Generating report...
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Billed" value={formatCurrencyFromPaise(c.totalBilledPaise)} tone="indigo" />
            <StatCard label="Total Collected" value={formatCurrencyFromPaise(c.totalCollectedPaise)} tone="emerald" />
            <StatCard label="Total Expenses" value={formatCurrencyFromPaise(c.totalExpensesPaise)} tone="amber" />
            <StatCard label="Net Cashflow" value={formatCurrencyFromPaise(c.netCashflowPaise)} tone={c.netCashflowPaise >= 0 ? 'emerald' : 'rose'} />
          </div>

          {recon && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Last check: {recon.checkedStudents} student(s) checked &middot; {recon.mismatchCount} mismatch(es)
            </div>
          )}

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-base font-semibold text-slate-900">Per-Hostel Financial Comparison (INR)</h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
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
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Hostel</th>
                    <th className="px-5 py-3">Billed</th>
                    <th className="px-5 py-3">Collected</th>
                    <th className="px-5 py-3">Expenses</th>
                    <th className="px-5 py-3">Operating Surplus</th>
                    <th className="px-5 py-3">Net Cashflow</th>
                    <th className="px-5 py-3">Dues</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(report?.byHostel || []).map((row) => (
                    <tr key={row.hostelId}>
                      <td className="whitespace-nowrap px-5 py-3 font-medium text-slate-900">
                        {row.hostelName} ({row.hostelCode})
                      </td>
                      <td className="whitespace-nowrap px-5 py-3">{formatCurrencyFromPaise(row.totalBilledPaise, row.currency)}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-emerald-700">{formatCurrencyFromPaise(row.totalCollectedPaise, row.currency)}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-amber-700">{formatCurrencyFromPaise(row.totalExpensesPaise, row.currency)}</td>
                      <td className="whitespace-nowrap px-5 py-3">{formatCurrencyFromPaise(row.netOperatingSurplusPaise, row.currency)}</td>
                      <td className={`whitespace-nowrap px-5 py-3 font-semibold ${row.netCashflowPaise >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {formatCurrencyFromPaise(row.netCashflowPaise, row.currency)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 font-semibold text-rose-700">
                        {formatCurrencyFromPaise(row.outstandingDuesPaise, row.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
