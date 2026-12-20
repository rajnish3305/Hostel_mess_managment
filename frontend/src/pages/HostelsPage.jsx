import { useCallback, useEffect, useState } from 'react';
import { Building2, Edit3, Loader2, Plus, Utensils } from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import Modal from '../components/Modal';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { hostelsApi, messesApi } from '../services/api';
import {
  formatCurrencyFromPaise,
  getErrorMessage,
  paiseToRupeesInput,
  rupeesToPaise,
} from '../utils/formatters';

const EMPTY_HOSTEL_FORM = {
  name: '',
  code: '',
  type: 'boys',
  capacity: 200,
  address: '',
  wardenName: '',
  contactPhone: '',
  messName: '',
  messCode: '',
  messCapacity: 150,
  monthlyFeeRs: '3500',
  dailyMealRateRs: '125',
  annualDays: '200',
};

export default function HostelsPage() {
  const { user } = useAuth();
  const isCentral = user?.role === 'central_admin';

  const [hostels, setHostels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: '', message: '' });

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_HOSTEL_FORM);
  const [saving, setSaving] = useState(false);

  const [editMess, setEditMess] = useState(null);
  const [messForm, setMessForm] = useState({
    capacity: 150,
    monthlyFeeRs: '0',
    dailyMealRateRs: '125',
    annualDays: '200',
  });

  const loadHostels = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hostelsApi.list();
      setHostels(res.data.data || []);
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err, 'Failed to load hostels') });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHostels();
  }, [loadHostels]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlert({ type: '', message: '' });
    try {
      await hostelsApi.create({
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        type: form.type,
        capacity: Number(form.capacity),
        address: form.address.trim(),
        wardenName: form.wardenName.trim(),
        contactPhone: form.contactPhone.trim(),
        mess: {
          name: form.messName.trim(),
          code: form.messCode.trim().toUpperCase(),
          capacity: Number(form.messCapacity),
          defaultMonthlyFeePaise: rupeesToPaise(form.monthlyFeeRs),
          defaultDailyMealRatePaise: rupeesToPaise(form.dailyMealRateRs),
          annualDays: Number(form.annualDays),
          defaultAnnualFeePaise:
            rupeesToPaise(form.dailyMealRateRs) * Number(form.annualDays),
        },
      });
      setCreateOpen(false);
      setForm(EMPTY_HOSTEL_FORM);
      setAlert({ type: 'success', message: 'Hostel and mess created successfully.' });
      loadHostels();
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const openEditMess = (mess) => {
    setEditMess(mess);
    setMessForm({
      capacity: mess.capacity,
      monthlyFeeRs: paiseToRupeesInput(mess.defaultMonthlyFeePaise),
      dailyMealRateRs: paiseToRupeesInput(mess.defaultDailyMealRatePaise),
      annualDays: String(mess.annualDays || 200),
    });
  };

  const handleUpdateMess = async (e) => {
    e.preventDefault();
    if (!editMess) return;
    setSaving(true);
    setAlert({ type: '', message: '' });
    try {
      const dailyPaise = rupeesToPaise(messForm.dailyMealRateRs);
      const days = Number(messForm.annualDays);
      await messesApi.update(editMess._id, {
        capacity: Number(messForm.capacity),
        defaultMonthlyFeePaise: rupeesToPaise(messForm.monthlyFeeRs),
        defaultDailyMealRatePaise: dailyPaise,
        annualDays: days,
        defaultAnnualFeePaise: dailyPaise * days,
      });
      setEditMess(null);
      setAlert({ type: 'success', message: 'Mess configuration updated.' });
      loadHostels();
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Hostels & Messes"
        subtitle={
          isCentral
            ? 'Manage all hostels, linked messes, and fee schedules'
            : 'View your assigned hostel and update mess fee rates'
        }
        actions={
          isCentral && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" />
              Add Hostel &amp; Mess
            </button>
          )
        }
      />

      <AlertBanner
        type={alert.type}
        message={alert.message}
        onClose={() => setAlert({ type: '', message: '' })}
      />

      {loading ? (
        <div className="flex items-center justify-center py-20 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
          Loading hostels...
        </div>
      ) : hostels.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No hostels found.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {hostels.map((h) => (
            <div
              key={h._id}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-brand-600">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {h.name}{' '}
                      <span className="text-xs font-medium text-slate-400">
                        ({h.code})
                      </span>
                    </h2>
                    <p className="text-xs capitalize text-slate-500">
                      {h.type} hostel &middot; Capacity {h.capacity}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    h.isActive
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {h.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Active Students</p>
                  <p className="font-semibold text-slate-900">
                    {h.stats?.activeStudents ?? 0}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Active Staff</p>
                  <p className="font-semibold text-slate-900">
                    {h.stats?.activeStaff ?? 0}
                  </p>
                </div>
              </div>

              {h.mess && (
                <div className="mt-4 flex flex-1 flex-col justify-between rounded-xl border border-slate-100 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                      <Utensils className="h-4 w-4 text-brand-600" />
                      {h.mess.name} ({h.mess.code})
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditMess(h.mess)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit Fees
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <p className="text-slate-500">Annual Plan</p>
                      <p className="font-semibold text-brand-700">
                        {formatCurrencyFromPaise(
                          h.mess.defaultAnnualFeePaise ||
                            h.mess.defaultDailyMealRatePaise * (h.mess.annualDays || 200),
                          h.currency
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Per Day</p>
                      <p className="font-semibold text-slate-900">
                        {formatCurrencyFromPaise(h.mess.defaultDailyMealRatePaise, h.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Plan Days</p>
                      <p className="font-semibold text-slate-900">
                        {h.mess.annualDays || 200} days
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        title="Add New Hostel & Linked Mess"
        onClose={() => setCreateOpen(false)}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Hostel Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Hostel E"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Hostel Code</label>
              <input
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="HE"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="boys">Boys</option>
                <option value="girls">Girls</option>
                <option value="coed">Co-ed</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Capacity</label>
              <input
                type="number"
                min="1"
                required
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <hr className="border-slate-200" />
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Linked Mess Details
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Mess Name</label>
              <input
                required
                value={form.messName}
                onChange={(e) => setForm({ ...form, messName: e.target.value })}
                placeholder="Mess E"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Mess Code</label>
              <input
                required
                value={form.messCode}
                onChange={(e) => setForm({ ...form, messCode: e.target.value })}
                placeholder="ME"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Seating Capacity</label>
              <input
                type="number"
                min="1"
                required
                value={form.messCapacity}
                onChange={(e) => setForm({ ...form, messCapacity: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Monthly Fee (INR)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={form.monthlyFeeRs}
                onChange={(e) => setForm({ ...form, monthlyFeeRs: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Per-Meal Rate (INR)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={form.dailyMealRateRs}
                onChange={(e) => setForm({ ...form, dailyMealRateRs: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Hostel
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(editMess)}
        title={`Update Fees — ${editMess?.name || ''}`}
        onClose={() => setEditMess(null)}
      >
        <form onSubmit={handleUpdateMess} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Seating Capacity</label>
            <input
              type="number"
              min="1"
              required
              value={messForm.capacity}
              onChange={(e) => setMessForm({ ...messForm, capacity: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Default Monthly Fee (INR)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={messForm.monthlyFeeRs}
              onChange={(e) => setMessForm({ ...messForm, monthlyFeeRs: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Default Daily Rate (INR/day)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={messForm.dailyMealRateRs}
              onChange={(e) => setMessForm({ ...messForm, dailyMealRateRs: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Annual Plan Days</label>
            <input
              type="number"
              min="1"
              required
              value={messForm.annualDays}
              onChange={(e) => setMessForm({ ...messForm, annualDays: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <p className="mt-1 text-xs text-slate-500">
              Computed Annual Fee:{' '}
              <strong>
                {formatCurrencyFromPaise(
                  rupeesToPaise(messForm.dailyMealRateRs) * Number(messForm.annualDays || 0)
                )}
              </strong>
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditMess(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Changes
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
