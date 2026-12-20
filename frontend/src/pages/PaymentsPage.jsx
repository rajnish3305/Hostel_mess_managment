import { useCallback, useEffect, useState } from 'react';
import { Loader2, Plus, RotateCcw } from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import AnnualPlanCard from '../components/AnnualPlanCard';
import Modal from '../components/Modal';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { billingApi, financeApi, paymentsApi, studentsApi } from '../services/api';
import {
  formatCurrencyFromPaise,
  getErrorMessage,
  getTodayISO,
  rupeesToPaise,
} from '../utils/formatters';

function StudentPaymentsView() {
  const [payments, setPayments] = useState([]);
  const [annualPlanSummary, setAnnualPlanSummary] = useState(null);
  const [ledger, setLedger] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: '', message: '' });

  useEffect(() => {
    Promise.all([paymentsApi.my(), financeApi.myLedger()])
      .then(([payRes, ledRes]) => {
        setPayments(payRes.data.data || []);
        setAnnualPlanSummary(payRes.data.annualPlanSummary || null);
        setLedger(ledRes.data.data || null);
      })
      .catch((err) => setAlert({ type: 'error', message: getErrorMessage(err) }))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Payments & Ledger"
        subtitle={
          ledger
            ? `Authoritative balance: ${formatCurrencyFromPaise(ledger.authoritativeBalancePaise)} (${ledger.inSync ? 'Reconciled' : 'Out of sync'})`
            : 'View payment receipts and immutable account ledger'
        }
      />
      <AlertBanner type={alert.type} message={alert.message} onClose={() => setAlert({ type: '', message: '' })} />
      {annualPlanSummary && <AnnualPlanCard summary={annualPlanSummary} />}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
          Loading ledger...
        </div>
      ) : (
        <>
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-5 py-3">
              <h2 className="text-sm font-semibold text-slate-900">Payment Receipts</h2>
            </div>
            {!payments.length ? (
              <p className="py-10 text-center text-sm text-slate-500">No payments recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Receipt</th>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Method</th>
                      <th className="px-5 py-3">Amount</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <tr key={p._id}>
                        <td className="px-5 py-3 font-mono text-xs font-semibold">{p.receiptNumber}</td>
                        <td className="px-5 py-3 font-mono text-xs">{p.paymentDate}</td>
                        <td className="px-5 py-3 capitalize">{p.paymentMethod.replace('_', ' ')}</td>
                        <td className="px-5 py-3 font-semibold text-emerald-700">{formatCurrencyFromPaise(p.amountPaise)}</td>
                        <td className="px-5 py-3 capitalize">{p.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-5 py-3">
              <h2 className="text-sm font-semibold text-slate-900">Account Ledger (Immutable)</h2>
            </div>
            {!ledger?.entries?.length ? (
              <p className="py-10 text-center text-sm text-slate-500">No ledger entries yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Description</th>
                      <th className="px-5 py-3 text-right">Debit</th>
                      <th className="px-5 py-3 text-right">Credit</th>
                      <th className="px-5 py-3 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ledger.entries.map((e) => (
                      <tr key={e._id}>
                        <td className="px-5 py-3 font-mono text-xs">{e.entryDate}</td>
                        <td className="px-5 py-3 text-slate-700">{e.description}</td>
                        <td className="px-5 py-3 text-right text-rose-700">
                          {e.direction === 'debit' ? formatCurrencyFromPaise(e.amountPaise) : '—'}
                        </td>
                        <td className="px-5 py-3 text-right text-emerald-700">
                          {e.direction === 'credit' ? formatCurrencyFromPaise(e.amountPaise) : '—'}
                        </td>
                        <td className="px-5 py-3 text-right font-semibold text-slate-900">
                          {formatCurrencyFromPaise(e.balanceAfterPaise)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function AdminPaymentsView() {
  const [payments, setPayments] = useState([]);
  const [students, setStudents] = useState([]);
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: '', message: '' });

  const [recordOpen, setRecordOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    studentId: '',
    billId: '',
    amountRs: '',
    paymentDate: getTodayISO(),
    paymentMethod: 'upi',
    transactionReference: '',
    notes: '',
  });

  const [reverseTarget, setReverseTarget] = useState(null);
  const [reverseReason, setReverseReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [payRes, studRes, billRes] = await Promise.all([
        paymentsApi.list({ limit: 100 }),
        studentsApi.list({ status: 'active', limit: 100 }),
        billingApi.list({ status: 'unpaid', limit: 100 }),
      ]);
      const sList = studRes.data.data || [];
      setPayments(payRes.data.data || []);
      setStudents(sList);
      setBills(billRes.data.data || []);
      setForm((prev) => (prev.studentId || !sList.length ? prev : { ...prev, studentId: sList[0]._id }));
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const studentBills = bills.filter(
    (b) => String(b.studentId?._id || b.studentId) === String(form.studentId)
  );

  const handleRecord = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlert({ type: '', message: '' });
    try {
      await paymentsApi.record({
        studentId: form.studentId,
        billId: form.billId || null,
        amountPaise: rupeesToPaise(form.amountRs),
        paymentDate: form.paymentDate,
        paymentMethod: form.paymentMethod,
        transactionReference: form.transactionReference.trim(),
        notes: form.notes.trim(),
      });
      setRecordOpen(false);
      setForm((prev) => ({ ...prev, billId: '', amountRs: '', transactionReference: '', notes: '' }));
      setAlert({ type: 'success', message: 'Payment recorded and synced to ledger.' });
      loadData();
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleReverse = async (e) => {
    e.preventDefault();
    if (!reverseTarget) return;
    setSaving(true);
    setAlert({ type: '', message: '' });
    try {
      await paymentsApi.reverse(reverseTarget._id, reverseReason.trim());
      setReverseTarget(null);
      setReverseReason('');
      setAlert({ type: 'success', message: 'Payment reversed with ledger debit entry.' });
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
        title="Payments & Ledger"
        subtitle="Record receipts, reverse bounced payments, and maintain immutable balances"
        actions={
          <button
            type="button"
            onClick={() => setRecordOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            Record Payment
          </button>
        }
      />

      <AlertBanner type={alert.type} message={alert.message} onClose={() => setAlert({ type: '', message: '' })} />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
            Loading payments...
          </div>
        ) : payments.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">No payments recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Receipt</th>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Method</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-semibold">{p.receiptNumber}</td>
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{p.userId?.fullName}</p>
                      <p className="text-xs text-slate-500">{p.studentId?.rollNumber}</p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs">{p.paymentDate}</td>
                    <td className="whitespace-nowrap px-5 py-3 capitalize text-slate-600">{p.paymentMethod.replace('_', ' ')}</td>
                    <td className="whitespace-nowrap px-5 py-3 font-semibold text-emerald-700">
                      {formatCurrencyFromPaise(p.amountPaise)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${p.status === 'completed' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700 line-through'}`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      {p.status === 'completed' && (
                        <button type="button" onClick={() => setReverseTarget(p)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50">
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reverse
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={recordOpen} title="Record Student Payment" onClose={() => setRecordOpen(false)}>
        <form onSubmit={handleRecord} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Student</label>
            <select required value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value, billId: '' })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {students.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.rollNumber} — {s.userId?.fullName} ({formatCurrencyFromPaise(s.currentBalancePaise)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Link to Unpaid Bill (optional)</label>
            <select value={form.billId} onChange={(e) => setForm({ ...form, billId: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Advance / On-Account Payment</option>
              {studentBills.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.billNumber} (Remaining: {formatCurrencyFromPaise(b.totalAmountPaise - b.paidAmountPaise)})
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Amount (INR)</label>
              <input type="number" min="0.01" step="0.01" required value={form.amountRs} onChange={(e) => setForm({ ...form, amountRs: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, amountRs: '25000' }))}
                className="mt-1 text-[11px] font-medium text-brand-700 hover:underline"
              >
                Use full annual fee (₹25,000 = ₹125/day × 200 days)
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Date</label>
              <input type="date" required value={form.paymentDate} onChange={(e) => setForm({ ...form, paymentDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Method</label>
              <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Reference / UTR</label>
              <input value={form.transactionReference} onChange={(e) => setForm({ ...form, transactionReference: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRecordOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Payment
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(reverseTarget)} title={`Reverse Payment — ${reverseTarget?.receiptNumber || ''}`} onClose={() => setReverseTarget(null)}>
        <form onSubmit={handleReverse} className="space-y-4">
          <input required minLength={3} value={reverseReason} onChange={(e) => setReverseReason(e.target.value)} placeholder="Mandatory reversal reason" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReverseTarget(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60">Confirm Reversal</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function PaymentsPage() {
  const { user } = useAuth();
  return user?.role === 'student' ? <StudentPaymentsView /> : <AdminPaymentsView />;
}
