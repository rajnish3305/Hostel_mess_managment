import { useCallback, useEffect, useState } from 'react';
import { Ban, Loader2, Plus } from 'lucide-react';
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

const PIE_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#f43f5e', '#06b6d4', '#8b5cf6', '#ec4899', '#64748b'];
import AlertBanner from '../components/AlertBanner';
import Modal from '../components/Modal';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { expensesApi, messesApi } from '../services/api';
import {
  formatCurrencyFromPaise,
  getCurrentMonthRange,
  getErrorMessage,
  getTodayISO,
  rupeesToPaise,
} from '../utils/formatters';

const CATEGORIES = ['groceries', 'vegetables', 'dairy', 'fuel_gas', 'utilities', 'salaries', 'maintenance', 'equipment', 'cleaning', 'other'];
const METHODS = ['cash', 'upi', 'bank_transfer', 'card', 'cheque'];

export default function ExpensesPage() {
  const { user } = useAuth();
  const canVoid = user?.role === 'central_admin' || user?.role === 'hostel_admin';
  const canSelectMess = canVoid;

  const { fromDate: defaultFrom, toDate: defaultTo } = getCurrentMonthRange();
  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(defaultTo);
  const [messes, setMesses] = useState([]);
  const [messId, setMessId] = useState(user?.messId?._id || '');

  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: '', message: '' });

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'groceries',
    amountRs: '',
    expenseDate: getTodayISO(),
    vendor: '',
    invoiceNumber: '',
    paymentMethod: 'bank_transfer',
    notes: '',
  });

  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');

  useEffect(() => {
    if (!canSelectMess) return;
    messesApi
      .list()
      .then((res) => {
        const list = res.data.data || [];
        setMesses(list);
        if (!messId && list.length) setMessId(list[0]._id);
      })
      .catch(() => {});
  }, [canSelectMess, messId]);

  const loadData = useCallback(async () => {
    const activeMessId = canSelectMess ? messId : user?.messId?._id;
    setLoading(true);
    try {
      const params = {
        fromDate,
        toDate,
        ...(activeMessId ? { messId: activeMessId } : {}),
      };
      const [listRes, sumRes] = await Promise.all([
        expensesApi.list({ ...params, limit: 100 }),
        expensesApi.summary(params),
      ]);
      setExpenses(listRes.data.data || []);
      setSummary(sumRes.data.data || null);
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [canSelectMess, messId, user?.messId?._id, fromDate, toDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const activeMessId = canSelectMess ? messId : user?.messId?._id;
    setSaving(true);
    setAlert({ type: '', message: '' });
    try {
      await expensesApi.create({
        messId: activeMessId,
        title: form.title.trim(),
        category: form.category,
        amountPaise: rupeesToPaise(form.amountRs),
        expenseDate: form.expenseDate,
        vendor: form.vendor.trim(),
        invoiceNumber: form.invoiceNumber.trim(),
        paymentMethod: form.paymentMethod,
        notes: form.notes.trim(),
      });
      setCreateOpen(false);
      setForm((prev) => ({ ...prev, title: '', amountRs: '', vendor: '', invoiceNumber: '', notes: '' }));
      setAlert({ type: 'success', message: 'Expense recorded.' });
      loadData();
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleVoid = async (e) => {
    e.preventDefault();
    if (!voidTarget) return;
    setSaving(true);
    setAlert({ type: '', message: '' });
    try {
      await expensesApi.void(voidTarget._id, voidReason.trim());
      setVoidTarget(null);
      setVoidReason('');
      setAlert({ type: 'success', message: 'Expense voided with audit trail.' });
      loadData();
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Mess Expenses"
        subtitle={`Recorded total: ${formatCurrencyFromPaise(summary?.recordedTotalPaise || 0)} (${summary?.recordedCount || 0} entries)`}
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            Record Expense
          </button>
        }
      />

      <AlertBanner type={alert.type} message={alert.message} onClose={() => setAlert({ type: '', message: '' })} />

      <div className="mb-4 flex flex-wrap gap-2">
        {canSelectMess && (
          <select value={messId} onChange={(e) => setMessId(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="">All Scoped Messes</option>
            {messes.map((m) => (
              <option key={m._id} value={m._id}>{m.name} ({m.code})</option>
            ))}
          </select>
        )}
        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
        <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-1">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Spend by Category (INR)
          </h2>
          <div className="h-56 w-full">
            {!summary?.byCategory?.length ? (
              <p className="flex h-full items-center justify-center text-xs text-slate-400">
                No recorded expenses in this range.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={summary.byCategory.map((c) => ({
                      name: c.category.replace('_', ' '),
                      value: Number((c.totalPaise / 100).toFixed(2)),
                    }))}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={2}
                  >
                    {summary.byCategory.map((entry, idx) => (
                      <Cell key={entry.category} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
            Loading expenses...
          </div>
        ) : expenses.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">No expenses found in this range.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Title &amp; Vendor</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Mess</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  {canVoid && <th className="px-5 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenses.map((exp) => (
                  <tr key={exp._id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs">{exp.expenseDate}</td>
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{exp.title}</p>
                      <p className="text-xs text-slate-500">{[exp.vendor, exp.invoiceNumber].filter(Boolean).join(' · ') || '—'}</p>
                    </td>
                    <td className="px-5 py-3 capitalize text-slate-600">{exp.category.replace('_', ' ')}</td>
                    <td className="px-5 py-3 text-slate-600">{exp.messId?.code}</td>
                    <td className="whitespace-nowrap px-5 py-3 font-semibold text-slate-900">
                      {formatCurrencyFromPaise(exp.amountPaise)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${exp.status === 'recorded' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500 line-through'}`}>
                        {exp.status}
                      </span>
                    </td>
                    {canVoid && (
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        {exp.status === 'recorded' && (
                          <button
                            type="button"
                            onClick={() => setVoidTarget(exp)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                          >
                            <Ban className="h-3.5 w-3.5" />
                            Void
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        </div>
      </div>

      <Modal open={createOpen} title="Record Mess Expense" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Amount (INR)</label>
              <input type="number" min="0.01" step="0.01" required value={form.amountRs} onChange={(e) => setForm({ ...form, amountRs: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Date</label>
              <input type="date" required value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Payment Method</label>
              <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {METHODS.map((m) => <option key={m} value={m}>{m.replace('_', ' ')}</option>)}
              </select>
            </div>
            <input placeholder="Vendor (optional)" value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input placeholder="Invoice No (optional)" value={form.invoiceNumber} onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Expense
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(voidTarget)} title={`Void Expense — ${voidTarget?.title || ''}`} onClose={() => setVoidTarget(null)}>
        <form onSubmit={handleVoid} className="space-y-4">
          <p className="text-xs text-slate-500">
            Voiding preserves the record for audit history while excluding {formatCurrencyFromPaise(voidTarget?.amountPaise || 0)} from totals.
          </p>
          <input required minLength={3} value={voidReason} onChange={(e) => setVoidReason(e.target.value)} placeholder="Mandatory reason for voiding" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setVoidTarget(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60">
              Confirm Void
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
