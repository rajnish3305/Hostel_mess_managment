import { useCallback, useEffect, useState } from 'react';
import { Loader2, Plus, Power } from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import Modal from '../components/Modal';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { hostelsApi, usersApi } from '../services/api';
import { formatRoleLabel, getErrorMessage } from '../utils/formatters';

export default function StaffPage() {
  const { user } = useAuth();
  const isCentral = user?.role === 'central_admin';

  const [staff, setStaff] = useState([]);
  const [hostels, setHostels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: '', message: '' });
  const [roleFilter, setRoleFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    role: 'mess_manager',
    hostelId: '',
    messId: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [usersRes, hostelsRes] = await Promise.all([
        usersApi.list({
          ...(roleFilter ? { role: roleFilter } : {}),
          limit: 100,
        }),
        hostelsApi.list(),
      ]);
      const hList = hostelsRes.data.data || [];
      setStaff(
        (usersRes.data.data || []).filter((u) => u.role !== 'student')
      );
      setHostels(hList);
      setForm((prev) => {
        if (prev.hostelId || !hList.length) return prev;
        return {
          ...prev,
          hostelId: hList[0]._id,
          messId: hList[0].mess?._id || '',
        };
      });
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err, 'Failed to load staff') });
    } finally {
      setLoading(false);
    }
  }, [roleFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedHostel = hostels.find((h) => h._id === form.hostelId);

  const handleHostelChange = (hostelId) => {
    const h = hostels.find((item) => item._id === hostelId);
    setForm((prev) => ({
      ...prev,
      hostelId,
      messId: h?.mess?._id || '',
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlert({ type: '', message: '' });
    try {
      await usersApi.create({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim(),
        role: form.role,
        hostelId: form.hostelId,
        messId: form.role === 'mess_manager' ? form.messId : null,
      });
      setModalOpen(false);
      setForm((prev) => ({
        ...prev,
        fullName: '',
        email: '',
        password: '',
        phone: '',
      }));
      setAlert({ type: 'success', message: 'Staff account created successfully.' });
      loadData();
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (target) => {
    setAlert({ type: '', message: '' });
    try {
      await usersApi.updateStatus(target._id, !target.isActive);
      setAlert({
        type: 'success',
        message: `${target.fullName} ${!target.isActive ? 'activated' : 'deactivated'}.`,
      });
      loadData();
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    }
  };

  return (
    <div>
      <PageHeader
        title="Staff Accounts"
        subtitle="Manage hostel admins and mess managers with strict hostel scoping"
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            Add Staff
          </button>
        }
      />

      <AlertBanner
        type={alert.type}
        message={alert.message}
        onClose={() => setAlert({ type: '', message: '' })}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Staff Roles</option>
          {isCentral && <option value="central_admin">Central Admin</option>}
          <option value="hostel_admin">Hostel Admin</option>
          <option value="mess_manager">Mess Manager</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
            Loading staff...
          </div>
        ) : staff.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            No staff accounts found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Scope</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staff.map((member) => {
                  const isSelf = member._id === user?._id;
                  const canToggle =
                    !isSelf && (isCentral || member.role === 'mess_manager');
                  return (
                    <tr key={member._id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-5 py-3 font-medium text-slate-900">
                        {member.fullName}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                        {member.email}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3">
                        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">
                          {formatRoleLabel(member.role)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                        {member.role === 'central_admin'
                          ? 'All Hostels'
                          : [member.hostelId?.code, member.messId?.code]
                              .filter(Boolean)
                              .join(' / ')}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            member.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {member.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        {canToggle && (
                          <button
                            type="button"
                            onClick={() => toggleStatus(member)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Power className="h-3.5 w-3.5" />
                            {member.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} title="Create Staff Account" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Full Name</label>
              <input
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Temporary Password (min 8 chars)
            </label>
            <input
              type="password"
              minLength={8}
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Role</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="mess_manager">Mess Manager</option>
                {isCentral && <option value="hostel_admin">Hostel Admin</option>}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Hostel</label>
              <select
                required
                value={form.hostelId}
                onChange={(e) => handleHostelChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {hostels.map((h) => (
                  <option key={h._id} value={h._id}>
                    {h.name} ({h.code})
                  </option>
                ))}
              </select>
            </div>
          </div>
          {form.role === 'mess_manager' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Assigned Mess</label>
              <select
                required
                value={form.messId}
                onChange={(e) => setForm({ ...form, messId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {selectedHostel?.mess ? (
                  <option value={selectedHostel.mess._id}>
                    {selectedHostel.mess.name} ({selectedHostel.mess.code})
                  </option>
                ) : (
                  <option value="">No mess linked</option>
                )}
              </select>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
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
              Create Account
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
