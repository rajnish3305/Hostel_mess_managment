import { useCallback, useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { mealsApi, messesApi, studentsApi } from '../services/api';
import {
  getCurrentMonthRange,
  getErrorMessage,
  getTodayISO,
} from '../utils/formatters';

function StudentMealsView() {
  const { fromDate, toDate } = getCurrentMonthRange();
  const [records, setRecords] = useState([]);
  const [totals, setTotals] = useState({ present: 0, absent: 0, opted_out: 0 });
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: '', message: '' });

  const [serviceDate, setServiceDate] = useState(getTodayISO());
  const [mealType, setMealType] = useState('lunch');
  const [action, setAction] = useState('opt_out');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadMyMeals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mealsApi.my({ fromDate, toDate });
      setRecords(res.data.data?.records || []);
      setTotals(res.data.data?.totals || { present: 0, absent: 0, opted_out: 0 });
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadMyMeals();
  }, [loadMyMeals]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlert({ type: '', message: '' });
    try {
      await mealsApi.optOut({ serviceDate, mealType, action, notes: notes.trim() });
      setNotes('');
      setAlert({
        type: 'success',
        message: action === 'opt_out' ? 'Meal opt-out saved.' : 'Opt-out cancelled.',
      });
      loadMyMeals();
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title="My Daily Meals" subtitle="Manage meal opt-outs and view attendance" />
      <AlertBanner type={alert.type} message={alert.message} onClose={() => setAlert({ type: '', message: '' })} />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Present (This Month)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{totals.present}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Opted Out</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{totals.opted_out}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Absent</p>
          <p className="mt-1 text-2xl font-bold text-slate-700">{totals.absent}</p>
        </div>
      </div>

      <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-slate-900">Meal Opt-Out / Opt-In</h2>
        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input type="date" required value={serviceDate} min={getTodayISO()} onChange={(e) => setServiceDate(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <select value={mealType} onChange={(e) => setMealType(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <option value="breakfast">Breakfast</option>
            <option value="lunch">Lunch</option>
            <option value="snacks">Snacks</option>
            <option value="dinner">Dinner</option>
          </select>
          <select value={action} onChange={(e) => setAction(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <option value="opt_out">Opt Out</option>
            <option value="opt_in">Cancel Opt-Out</option>
          </select>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Reason (optional)" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit
          </button>
        </form>
      </section>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
            Loading meal history...
          </div>
        ) : records.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">No meal records for this month.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Meal</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((r) => (
                  <tr key={r._id}>
                    <td className="px-5 py-3 font-mono text-xs">{r.serviceDate}</td>
                    <td className="px-5 py-3 capitalize">{r.mealType}</td>
                    <td className="px-5 py-3 capitalize font-medium">{r.status.replace('_', ' ')}</td>
                    <td className="px-5 py-3 text-xs text-slate-500">{r.source.replace('_', ' ')}</td>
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

function StaffMealsView({ user }) {
  const canSelectMess = user?.role === 'central_admin' || user?.role === 'hostel_admin';
  const [messes, setMesses] = useState([]);
  const [messId, setMessId] = useState(user?.messId?._id || '');
  const [serviceDate, setServiceDate] = useState(getTodayISO());
  const [mealType, setMealType] = useState('lunch');

  const [students, setStudents] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState({ type: '', message: '' });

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

  const loadRoster = useCallback(async () => {
    const activeMessId = canSelectMess ? messId : user?.messId?._id;
    if (!activeMessId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [studRes, attRes] = await Promise.all([
        studentsApi.list({ messId: activeMessId, status: 'active', limit: 100 }),
        mealsApi.listAttendance({ messId: activeMessId, serviceDate, mealType, limit: 200 }),
      ]);
      const studList = studRes.data.data || [];
      const existingMap = new Map(
        (attRes.data.data || []).map((rec) => [String(rec.studentId?._id || rec.studentId), rec.status])
      );
      const nextStatuses = {};
      for (const s of studList) {
        nextStatuses[s._id] = existingMap.get(String(s._id)) || 'present';
      }
      setStudents(studList);
      setStatuses(nextStatuses);
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [canSelectMess, messId, user?.messId?._id, serviceDate, mealType]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  const markAllPresent = () => {
    const next = {};
    for (const s of students) next[s._id] = 'present';
    setStatuses(next);
  };

  const handleSave = async () => {
    const activeMessId = canSelectMess ? messId : user?.messId?._id;
    if (!activeMessId || !students.length) return;
    setSaving(true);
    setAlert({ type: '', message: '' });
    try {
      const entries = students.map((s) => ({
        studentId: s._id,
        status: statuses[s._id] || 'present',
      }));
      await mealsApi.bulkAttendance({ messId: activeMessId, serviceDate, mealType, entries });
      setAlert({ type: 'success', message: `Saved ${entries.length} attendance entries.` });
      loadRoster();
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Daily Meals & Attendance"
        subtitle="Record bulk attendance per mess, date, and meal slot"
        actions={
          <>
            <button
              type="button"
              onClick={markAllPresent}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Mark All Present
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !students.length}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Save Attendance
            </button>
          </>
        }
      />

      <AlertBanner type={alert.type} message={alert.message} onClose={() => setAlert({ type: '', message: '' })} />

      <div className="mb-4 flex flex-wrap gap-2">
        {canSelectMess && (
          <select value={messId} onChange={(e) => setMessId(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
            {messes.map((m) => (
              <option key={m._id} value={m._id}>{m.name} ({m.code})</option>
            ))}
          </select>
        )}
        <input type="date" value={serviceDate} onChange={(e) => setServiceDate(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
        <select value={mealType} onChange={(e) => setMealType(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="breakfast">Breakfast</option>
          <option value="lunch">Lunch</option>
          <option value="snacks">Snacks</option>
          <option value="dinner">Dinner</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
            Loading roster...
          </div>
        ) : students.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            No active students in this mess yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Roll No</th>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Room</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono text-xs font-semibold">{s.rollNumber}</td>
                    <td className="px-5 py-3 font-medium text-slate-900">{s.userId?.fullName}</td>
                    <td className="px-5 py-3 text-slate-600">{s.roomNumber}</td>
                    <td className="px-5 py-3">
                      <select
                        value={statuses[s._id] || 'present'}
                        onChange={(e) =>
                          setStatuses((prev) => ({ ...prev, [s._id]: e.target.value }))
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                      >
                        <option value="present">Present</option>
                        <option value="absent">Absent</option>
                        <option value="opted_out">Opted Out</option>
                      </select>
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

export default function MealsPage() {
  const { user } = useAuth();
  return user?.role === 'student' ? (
    <StudentMealsView />
  ) : (
    <StaffMealsView user={user} />
  );
}
