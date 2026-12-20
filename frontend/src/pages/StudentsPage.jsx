import { useCallback, useEffect, useState } from 'react';
import { ArrowRightLeft, Loader2, Plus, Search } from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import Modal from '../components/Modal';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { hostelsApi, studentsApi } from '../services/api';
import { formatCurrencyFromPaise, getErrorMessage } from '../utils/formatters';

export default function StudentsPage() {
  const { user } = useAuth();
  const isCentral = user?.role === 'central_admin';
  const canManage = isCentral || user?.role === 'hostel_admin';

  const [students, setStudents] = useState([]);
  const [hostels, setHostels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: '', message: '' });

  const [search, setSearch] = useState('');
  const [hostelFilter, setHostelFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const [enrollOpen, setEnrollOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [enrollForm, setEnrollForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    rollNumber: '',
    hostelId: '',
    messId: '',
    roomNumber: '',
    department: '',
    yearOfStudy: 1,
    dietaryPreference: 'veg',
  });

  const [transferTarget, setTransferTarget] = useState(null);
  const [transferForm, setTransferForm] = useState({
    targetHostelId: '',
    targetMessId: '',
    targetRoomNumber: '',
    reason: '',
  });

  const loadHostels = useCallback(async () => {
    try {
      const res = await hostelsApi.list();
      const hList = res.data.data || [];
      setHostels(hList);
      setEnrollForm((prev) => {
        if (prev.hostelId || !hList.length) return prev;
        return {
          ...prev,
          hostelId: hList[0]._id,
          messId: hList[0].mess?._id || '',
        };
      });
    } catch {
      // Mess manager cannot list hostels; harmlessly ignored.
    }
  }, []);

  const loadStudents = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const res = await studentsApi.list({
          page,
          limit: 25,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(hostelFilter ? { hostelId: hostelFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        });
        setStudents(res.data.data || []);
        setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
      } catch (err) {
        setAlert({ type: 'error', message: getErrorMessage(err, 'Failed to load students') });
      } finally {
        setLoading(false);
      }
    },
    [search, hostelFilter, statusFilter]
  );

  useEffect(() => {
    if (canManage) loadHostels();
  }, [canManage, loadHostels]);

  useEffect(() => {
    const timer = setTimeout(() => loadStudents(1), 200);
    return () => clearTimeout(timer);
  }, [loadStudents]);

  const handleEnroll = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlert({ type: '', message: '' });
    try {
      await studentsApi.create({
        ...enrollForm,
        rollNumber: enrollForm.rollNumber.trim().toUpperCase(),
        yearOfStudy: Number(enrollForm.yearOfStudy),
      });
      setEnrollOpen(false);
      setEnrollForm((prev) => ({
        ...prev,
        fullName: '',
        email: '',
        password: '',
        phone: '',
        rollNumber: '',
        roomNumber: '',
        department: '',
      }));
      setAlert({ type: 'success', message: 'Student enrolled successfully.' });
      loadStudents(1);
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const openTransfer = (student) => {
    const otherHostel = hostels.find((h) => h._id !== student.hostelId?._id) || hostels[0];
    setTransferTarget(student);
    setTransferForm({
      targetHostelId: otherHostel?._id || '',
      targetMessId: otherHostel?.mess?._id || '',
      targetRoomNumber: '',
      reason: '',
    });
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    if (!transferTarget) return;
    setSaving(true);
    setAlert({ type: '', message: '' });
    try {
      await studentsApi.transfer(transferTarget._id, transferForm);
      setTransferTarget(null);
      setAlert({ type: 'success', message: 'Student transferred successfully.' });
      loadStudents(pagination.page);
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const selectedEnrollHostel = hostels.find((h) => h._id === enrollForm.hostelId);
  const selectedTransferHostel = hostels.find((h) => h._id === transferForm.targetHostelId);

  return (
    <div>
      <PageHeader
        title="Students"
        subtitle={`${pagination.total} student record(s) in current scope`}
        actions={
          canManage && (
            <button
              type="button"
              onClick={() => setEnrollOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" />
              Enroll Student
            </button>
          )
        }
      />

      <AlertBanner
        type={alert.type}
        message={alert.message}
        onClose={() => setAlert({ type: '', message: '' })}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, roll no, room..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
          />
        </div>
        {isCentral && (
          <select
            value={hostelFilter}
            onChange={(e) => setHostelFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Hostels</option>
            {hostels.map((h) => (
              <option key={h._id} value={h._id}>
                {h.name} ({h.code})
              </option>
            ))}
          </select>
        )}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="graduated">Graduated</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
            Loading students...
          </div>
        ) : students.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            No students matched your filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Roll No</th>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Hostel / Mess</th>
                  <th className="px-5 py-3">Room</th>
                  <th className="px-5 py-3">Balance</th>
                  <th className="px-5 py-3">Status</th>
                  {isCentral && <th className="px-5 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-semibold text-slate-900">
                      {s.rollNumber}
                    </td>
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{s.userId?.fullName}</p>
                      <p className="text-xs text-slate-500">{s.userId?.email}</p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                      {s.hostelId?.code} / {s.messId?.code}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                      {s.roomNumber}
                    </td>
                    <td
                      className={`whitespace-nowrap px-5 py-3 font-medium ${
                        s.currentBalancePaise > 0
                          ? 'text-rose-700'
                          : s.currentBalancePaise < 0
                          ? 'text-emerald-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {formatCurrencyFromPaise(s.currentBalancePaise)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          s.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    {isCentral && (
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openTransfer(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <ArrowRightLeft className="h-3.5 w-3.5" />
                          Transfer
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={enrollOpen} title="Enroll New Student" onClose={() => setEnrollOpen(false)} maxWidth="max-w-xl">
        <form onSubmit={handleEnroll} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Full Name</label>
              <input required value={enrollForm.fullName} onChange={(e) => setEnrollForm({ ...enrollForm, fullName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Roll Number</label>
              <input required value={enrollForm.rollNumber} onChange={(e) => setEnrollForm({ ...enrollForm, rollNumber: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Email</label>
              <input type="email" required value={enrollForm.email} onChange={(e) => setEnrollForm({ ...enrollForm, email: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Password (min 8)</label>
              <input type="password" minLength={8} required value={enrollForm.password} onChange={(e) => setEnrollForm({ ...enrollForm, password: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Hostel</label>
              <select
                required
                value={enrollForm.hostelId}
                onChange={(e) => {
                  const h = hostels.find((item) => item._id === e.target.value);
                  setEnrollForm({ ...enrollForm, hostelId: e.target.value, messId: h?.mess?._id || '' });
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {hostels.map((h) => (
                  <option key={h._id} value={h._id}>{h.name} ({h.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Mess</label>
              <select required value={enrollForm.messId} onChange={(e) => setEnrollForm({ ...enrollForm, messId: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {selectedEnrollHostel?.mess && (
                  <option value={selectedEnrollHostel.mess._id}>
                    {selectedEnrollHostel.mess.name} ({selectedEnrollHostel.mess.code})
                  </option>
                )}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Room Number</label>
              <input required value={enrollForm.roomNumber} onChange={(e) => setEnrollForm({ ...enrollForm, roomNumber: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Dietary Preference</label>
              <select value={enrollForm.dietaryPreference} onChange={(e) => setEnrollForm({ ...enrollForm, dietaryPreference: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="veg">Veg</option>
                <option value="non_veg">Non-Veg</option>
                <option value="jain">Jain</option>
                <option value="vegan">Vegan</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Department</label>
              <input value={enrollForm.department} onChange={(e) => setEnrollForm({ ...enrollForm, department: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Year</label>
              <input type="number" min="1" max="6" value={enrollForm.yearOfStudy} onChange={(e) => setEnrollForm({ ...enrollForm, yearOfStudy: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEnrollOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Enroll
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(transferTarget)} title={`Transfer Student — ${transferTarget?.rollNumber || ''}`} onClose={() => setTransferTarget(null)}>
        <form onSubmit={handleTransfer} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Target Hostel</label>
            <select
              required
              value={transferForm.targetHostelId}
              onChange={(e) => {
                const h = hostels.find((item) => item._id === e.target.value);
                setTransferForm({ ...transferForm, targetHostelId: e.target.value, targetMessId: h?.mess?._id || '' });
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {hostels.map((h) => (
                <option key={h._id} value={h._id}>{h.name} ({h.code})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Target Mess</label>
            <select required value={transferForm.targetMessId} onChange={(e) => setTransferForm({ ...transferForm, targetMessId: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {selectedTransferHostel?.mess && (
                <option value={selectedTransferHostel.mess._id}>
                  {selectedTransferHostel.mess.name} ({selectedTransferHostel.mess.code})
                </option>
              )}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Target Room Number</label>
            <input required value={transferForm.targetRoomNumber} onChange={(e) => setTransferForm({ ...transferForm, targetRoomNumber: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Reason</label>
            <input required minLength={3} value={transferForm.reason} onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })} placeholder="Approved inter-hostel transfer" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTransferTarget(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm Transfer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
