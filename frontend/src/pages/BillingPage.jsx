import { useCallback, useEffect, useState } from 'react';
import { Ban, Loader2, Sparkles } from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import AnnualPlanCard from '../components/AnnualPlanCard';
import Modal from '../components/Modal';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { billingApi, financeApi, messesApi } from '../services/api';
import {
  formatCurrencyFromPaise,
  getCurrentMonthRange,
  getErrorMessage,
} from '../utils/formatters';

function StudentBillsView() {
  const [data, setData] = useState({ currentBalancePaise: 0, annualPlanSummary: null, bills: [] });
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: '', message: '' });

  useEffect(() => {
    billingApi
      .my()
      .then((res) => setData(res.data.data || { currentBalancePaise: 0, annualPlanSummary: null, bills: [] }))
      .catch((err) => setAlert({ type: 'error', message: getErrorMessage(err) }))
      .finally(() => setLoading(false));
  }, []);

  const isAdvance = data.currentBalancePaise < 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Bills & Dues"
        subtitle={`${isAdvance ? 'Advance credit' : 'Current outstanding balance'}: ${formatCurrencyFromPaise(Math.abs(data.currentBalancePaise))}`}
      />
      <AlertBanner type={alert.type} message={alert.message} onClose={() => setAlert({ type: '', message: '' })} />
      {data.annualPlanSummary && <AnnualPlanCard summary={data.annualPlanSummary} />}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
            Loading bills...
          </div>
        ) : !data.bills.length ? (
          <p className="py-12 text-center text-sm text-slate-500">No bills issued yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Bill No</th>
                  <th className="px-5 py-3">Month</th>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-5 py-3">Total</th>
                  <th className="px-5 py-3">Paid</th>
                  <th className="px-5 py-3">Due Date</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.bills.map((b) => (
                  <tr key={b._id}>
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-semibold">{b.billNumber}</td>
                    <td className="whitespace-nowrap px-5 py-3">{b.billingMonth}</td>
                    <td className="px-5 py-3 text-slate-600">{b.description}</td>
                    <td className="whitespace-nowrap px-5 py-3 font-semibold">{formatCurrencyFromPaise(b.totalAmountPaise)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-emerald-700">{formatCurrencyFromPaise(b.paidAmountPaise)}</td>
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs">{b.dueDate}</td>
                    <td className="whitespace-nowrap px-5 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${b.status === 'paid' ? 'bg-emerald-50 text-emerald-700' : b.status === 'voided' ? 'bg-slate-100 text-slate-500' : 'bg-amber-50 text-amber-700'}`}>
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function AdminBillingView() {
  const { billingMonth: defaultMonth, toDate: defaultDue } = getCurrentMonthRange();
  const [tab, setTab] = useState('bills');
  const [messes, setMesses] = useState([]);
  const [bills, setBills] = useState([]);
  const [dues, setDues] = useState({ totalOutstandingPaise: 0, students: [] });
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: '', message: '' });

  const [genOpen, setGenOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [genForm, setGenForm] = useState({
    messId: '',
    billingMonth: defaultMonth,
    billingMode: 'annual_plan',
    dueDate: defaultDue,
  });

  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [messRes, billRes, duesRes] = await Promise.all([
        messesApi.list(),
        billingApi.list({ limit: 100 }),
        financeApi.dues(),
      ]);
      const mList = messRes.data.data || [];
      setMesses(mList);
      setGenForm((prev) => (prev.messId || !mList.length ? prev : { ...prev, messId: mList[0]._id }));
      setBills(billRes.data.data || []);
      setDues(duesRes.data.data || { totalOutstandingPaise: 0, students: [] });
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlert({ type: '', message: '' });
    try {
      const res = await billingApi.generateMonthly(genForm);
      setGenOpen(false);
      setAlert({ type: 'success', message: res.data.message || 'Monthly bills generated.' });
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
      await billingApi.void(voidTarget._id, voidReason.trim());
      setVoidTarget(null);
      setVoidReason('');
      setAlert({ type: 'success', message: 'Bill voided and credited back to ledger.' });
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
        title="Billing & Outstanding Dues"
        subtitle={`Total outstanding dues: ${formatCurrencyFromPaise(dues.totalOutstandingPaise)} across ${dues.students.length} student(s)`}
        actions={
          <button
            type="button"
            onClick={() => setGenOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
          >
            <Sparkles className="h-4 w-4" />
            Generate Monthly Bills
          </button>
        }
      />

      <AlertBanner type={alert.type} message={alert.message} onClose={() => setAlert({ type: '', message: '' })} />

      <div className="mb-4 flex gap-2">
        <button type="button" onClick={() => setTab('bills')} className={`rounded-xl px-3.5 py-1.5 text-sm font-medium ${tab === 'bills' ? 'bg-brand-600 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>
          All Bills ({bills.length})
        </button>
        <button type="button" onClick={() => setTab('dues')} className={`rounded-xl px-3.5 py-1.5 text-sm font-medium ${tab === 'dues' ? 'bg-brand-600 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>
          Outstanding Dues ({dues.students.length})
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
            Loading billing data...
          </div>
        ) : tab === 'bills' ? (
          bills.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">No bills generated yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Bill No</th>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-5 py-3">Month</th>
                    <th className="px-5 py-3">Total</th>
                    <th className="px-5 py-3">Paid</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bills.map((b) => (
                    <tr key={b._id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-semibold">{b.billNumber}</td>
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">{b.userId?.fullName}</p>
                        <p className="text-xs text-slate-500">{b.studentId?.rollNumber} &middot; {b.messId?.code}</p>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3">{b.billingMonth}</td>
                      <td className="whitespace-nowrap px-5 py-3 font-semibold">{formatCurrencyFromPaise(b.totalAmountPaise)}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-emerald-700">{formatCurrencyFromPaise(b.paidAmountPaise)}</td>
                      <td className="whitespace-nowrap px-5 py-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${b.status === 'paid' ? 'bg-emerald-50 text-emerald-700' : b.status === 'voided' ? 'bg-slate-100 text-slate-500 line-through' : 'bg-amber-50 text-amber-700'}`}>
                          {b.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        {b.status === 'unpaid' && b.paidAmountPaise === 0 && (
                          <button type="button" onClick={() => setVoidTarget(b)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50">
                            <Ban className="h-3.5 w-3.5" />
                            Void
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : dues.students.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">No students have outstanding dues.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Roll No</th>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Hostel / Mess</th>
                  <th className="px-5 py-3 text-right">Due Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dues.students.map((s) => (
                  <tr key={s._id}>
                    <td className="px-5 py-3 font-mono text-xs font-semibold">{s.rollNumber}</td>
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{s.userId?.fullName}</p>
                      <p className="text-xs text-slate-500">{s.userId?.email}</p>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{s.hostelId?.code} / {s.messId?.code}</td>
                    <td className="px-5 py-3 text-right font-semibold text-rose-700">
                      {formatCurrencyFromPaise(s.currentBalancePaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={genOpen} title="Generate Monthly Bills" onClose={() => setGenOpen(false)}>
        <form onSubmit={handleGenerate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Mess</label>
            <select required value={genForm.messId} onChange={(e) => setGenForm({ ...genForm, messId: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {messes.map((m) => (
                <option key={m._id} value={m._id}>{m.name} ({m.code})</option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Billing Month</label>
              <input type="month" required value={genForm.billingMonth} onChange={(e) => setGenForm({ ...genForm, billingMonth: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Due Date</label>
              <input type="date" required value={genForm.dueDate} onChange={(e) => setGenForm({ ...genForm, dueDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Billing Mode</label>
            <select value={genForm.billingMode} onChange={(e) => setGenForm({ ...genForm, billingMode: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="annual_plan">Annual Plan (₹25,000 — ₹125/day × 200 days)</option>
              <option value="monthly_fixed">Monthly Fixed Fee</option>
              <option value="meal_based">Meal-Based (from Attendance)</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setGenOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Generate
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(voidTarget)} title={`Void Bill — ${voidTarget?.billNumber || ''}`} onClose={() => setVoidTarget(null)}>
        <form onSubmit={handleVoid} className="space-y-4">
          <input required minLength={3} value={voidReason} onChange={(e) => setVoidReason(e.target.value)} placeholder="Mandatory reason for voiding" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setVoidTarget(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60">Confirm Void</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function BillingPage() {
  const { user } = useAuth();
  return user?.role === 'student' ? <StudentBillsView /> : <AdminBillingView />;
}
