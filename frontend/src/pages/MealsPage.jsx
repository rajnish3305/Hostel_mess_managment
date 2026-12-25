import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChefHat,
  Loader2,
  Search,
  UserCheck,
  UserMinus,
  UserX,
  Users,
} from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { mealsApi, messesApi, studentsApi } from '../services/api';
import {
  getCurrentMonthRange,
  getErrorMessage,
  getTodayISO,
} from '../utils/formatters';

const STATUS_BADGE = {
  present: 'bg-emerald-50 text-emerald-700',
  absent: 'bg-rose-50 text-rose-700',
  opted_out: 'bg-amber-50 text-amber-700',
};

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function MonthlyCalendarHeatmap({ records }) {
  const todayISO = getTodayISO();
  const { billingMonth } = getCurrentMonthRange();
  const [yearStr, monthStr] = billingMonth.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const firstDayOfWeek = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const dayMap = useMemo(() => {
    const map = {};
    for (const r of records) {
      if (!map[r.serviceDate]) {
        map[r.serviceDate] = { present: 0, absent: 0, opted_out: 0 };
      }
      if (map[r.serviceDate][r.status] !== undefined) {
        map[r.serviceDate][r.status] += 1;
      }
    }
    return map;
  }, [records]);

  const cells = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push(<div key={`empty-${i}`} className="h-12 sm:h-14" />);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${billingMonth}-${String(day).padStart(2, '0')}`;
    const info = dayMap[iso];
    const isToday = iso === todayISO;

    let bg = 'bg-slate-50 text-slate-500 border-slate-100';
    if (info) {
      if (info.present > 0) {
        bg = 'bg-emerald-50 text-emerald-800 border-emerald-200';
      } else if (info.opted_out > 0) {
        bg = 'bg-amber-50 text-amber-800 border-amber-200';
      } else if (info.absent > 0) {
        bg = 'bg-rose-50 text-rose-700 border-rose-200';
      }
    }

    cells.push(
      <div
        key={iso}
        title={
          info
            ? `${iso}: ${info.present} present, ${info.opted_out} opted out, ${info.absent} absent`
            : `${iso}: no logs`
        }
        className={`flex h-12 flex-col items-center justify-center rounded-xl border text-xs font-semibold transition sm:h-14 ${bg} ${
          isToday ? 'ring-2 ring-brand-500 ring-offset-1' : ''
        }`}
      >
        <span>{day}</span>
        {info && (
          <div className="mt-1 flex items-center gap-0.5">
            {info.present > 0 && (
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            )}
            {info.opted_out > 0 && (
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            )}
            {info.absent > 0 && (
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">
          Monthly Meal Calendar ({billingMonth})
        </h2>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Present
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Opted Out
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Absent
          </span>
        </div>
      </div>

      <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {WEEKDAY_HEADERS.map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5">{cells}</div>
    </section>
  );
}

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
      <PageHeader
        title="My Daily Meals"
        subtitle="Track your monthly calendar, meal attendance, and upcoming opt-outs"
      />
      <AlertBanner
        type={alert.type}
        message={alert.message}
        onClose={() => setAlert({ type: '', message: '' })}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Present (This Month)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{totals.present}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Opted Out</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{totals.opted_out}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Absent</p>
          <p className="mt-1 text-2xl font-bold text-rose-700">{totals.absent}</p>
        </div>
      </div>

      {!loading && <MonthlyCalendarHeatmap records={records} />}

      <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-slate-900">
          Meal Opt-Out / Opt-In
        </h2>
        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="date"
            required
            value={serviceDate}
            min={getTodayISO()}
            onChange={(e) => setServiceDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={mealType}
            onChange={(e) => setMealType(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="breakfast">Breakfast</option>
            <option value="lunch">Lunch</option>
            <option value="snacks">Snacks</option>
            <option value="dinner">Dinner</option>
          </select>
          <select
            value={action}
            onChange={(e) => setAction(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="opt_out">Opt Out</option>
            <option value="opt_in">Cancel Opt-Out</option>
          </select>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Reason (optional)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
          >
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
          <p className="py-12 text-center text-sm text-slate-500">
            No meal records for this month.
          </p>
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
                    <td className="px-5 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          STATUS_BADGE[r.status] || 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {r.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs capitalize text-slate-500">
                      {r.source.replace(/_/g, ' ')}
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

const PILL_OPTIONS = [
  {
    value: 'present',
    short: 'P',
    label: 'Present',
    active: 'bg-emerald-600 text-white border-emerald-600 shadow-sm',
    idle: 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700',
  },
  {
    value: 'absent',
    short: 'A',
    label: 'Absent',
    active: 'bg-rose-600 text-white border-rose-600 shadow-sm',
    idle: 'bg-white text-slate-600 border-slate-200 hover:bg-rose-50 hover:text-rose-700',
  },
  {
    value: 'opted_out',
    short: 'O',
    label: 'Opted Out',
    active: 'bg-amber-500 text-white border-amber-500 shadow-sm',
    idle: 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50 hover:text-amber-700',
  },
];

function StaffMealsView({ user }) {
  const canSelectMess = user?.role === 'central_admin' || user?.role === 'hostel_admin';
  const [messes, setMesses] = useState([]);
  const [messId, setMessId] = useState(user?.messId?._id || '');
  const [serviceDate, setServiceDate] = useState(getTodayISO());
  const [mealType, setMealType] = useState('lunch');

  const [students, setStudents] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [initialStatuses, setInitialStatuses] = useState({});
  const [existingSources, setExistingSources] = useState({});
  const [search, setSearch] = useState('');
  const [filterChip, setFilterChip] = useState('all');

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
        studentsApi.list({ messId: activeMessId, status: 'active', limit: 200 }),
        mealsApi.listAttendance({ messId: activeMessId, serviceDate, mealType, limit: 200 }),
      ]);
      const studList = studRes.data.data || [];
      const existingMap = new Map();
      const sourceMap = {};
      for (const rec of attRes.data.data || []) {
        const sid = String(rec.studentId?._id || rec.studentId);
        existingMap.set(sid, rec.status);
        sourceMap[sid] = rec.source;
      }
      const nextStatuses = {};
      for (const s of studList) {
        nextStatuses[s._id] = existingMap.get(String(s._id)) || 'present';
      }
      setStudents(studList);
      setStatuses(nextStatuses);
      setInitialStatuses(nextStatuses);
      setExistingSources(sourceMap);
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [canSelectMess, messId, user?.messId?._id, serviceDate, mealType]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let opted_out = 0;
    let unsaved = 0;
    for (const s of students) {
      const st = statuses[s._id] || 'present';
      if (st === 'present') present += 1;
      else if (st === 'absent') absent += 1;
      else if (st === 'opted_out') opted_out += 1;
      if (st !== initialStatuses[s._id]) unsaved += 1;
    }
    return {
      total: students.length,
      present,
      absent,
      opted_out,
      cookTarget: students.length - opted_out,
      unsaved,
    };
  }, [students, statuses, initialStatuses]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const st = statuses[s._id] || 'present';
      if (filterChip === 'unmarked' && existingSources[s._id]) return false;
      if (
        ['present', 'absent', 'opted_out'].includes(filterChip) &&
        st !== filterChip
      ) {
        return false;
      }
      if (!q) return true;
      return (
        s.rollNumber?.toLowerCase().includes(q) ||
        s.roomNumber?.toLowerCase().includes(q) ||
        s.userId?.fullName?.toLowerCase().includes(q)
      );
    });
  }, [students, statuses, existingSources, search, filterChip]);

  const markAllPresentRespectingOptOut = () => {
    const next = { ...statuses };
    for (const s of students) {
      if (
        existingSources[s._id] === 'student_self_service' &&
        initialStatuses[s._id] === 'opted_out'
      ) {
        next[s._id] = 'opted_out';
      } else {
        next[s._id] = 'present';
      }
    }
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
      setAlert({
        type: 'success',
        message: `Saved ${entries.length} attendance entries (${counts.cookTarget} cook target).`,
      });
      loadRoster();
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const chips = [
    { key: 'all', label: `All (${counts.total})` },
    { key: 'present', label: `Present (${counts.present})` },
    { key: 'opted_out', label: `Opted Out (${counts.opted_out})` },
    { key: 'absent', label: `Absent (${counts.absent})` },
    {
      key: 'unmarked',
      label: `Unmarked (${students.filter((s) => !existingSources[s._id]).length})`,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Daily Meals & Attendance"
        subtitle="Tap P / A / O for fast dining-hall check-in"
        actions={
          <>
            <button
              type="button"
              onClick={markAllPresentRespectingOptOut}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Mark All Present
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !students.length}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              Save Attendance{counts.unsaved > 0 ? ` (${counts.unsaved})` : ''}
            </button>
          </>
        }
      />

      <AlertBanner
        type={alert.type}
        message={alert.message}
        onClose={() => setAlert({ type: '', message: '' })}
      />

      {/* Filter selectors */}
      <div className="mb-4 flex flex-wrap gap-2">
        {canSelectMess && (
          <select
            value={messId}
            onChange={(e) => setMessId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {messes.map((m) => (
              <option key={m._id} value={m._id}>
                {m.name} ({m.code})
              </option>
            ))}
          </select>
        )}
        <input
          type="date"
          value={serviceDate}
          onChange={(e) => setServiceDate(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <select
          value={mealType}
          onChange={(e) => setMealType(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="breakfast">Breakfast</option>
          <option value="lunch">Lunch</option>
          <option value="snacks">Snacks</option>
          <option value="dinner">Dinner</option>
        </select>
      </div>

      {/* Sticky Live Headcount Bar */}
      <div className="sticky top-14 z-20 mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur sm:grid-cols-5">
        <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
          <Users className="h-4 w-4 text-slate-500" />
          <div>
            <p className="text-[10px] font-semibold uppercase text-slate-500">Total</p>
            <p className="text-sm font-bold text-slate-900">{counts.total}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2">
          <UserCheck className="h-4 w-4 text-emerald-600" />
          <div>
            <p className="text-[10px] font-semibold uppercase text-emerald-700">Present</p>
            <p className="text-sm font-bold text-emerald-800">{counts.present}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2">
          <UserMinus className="h-4 w-4 text-amber-600" />
          <div>
            <p className="text-[10px] font-semibold uppercase text-amber-700">Opted Out</p>
            <p className="text-sm font-bold text-amber-800">{counts.opted_out}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2">
          <UserX className="h-4 w-4 text-rose-600" />
          <div>
            <p className="text-[10px] font-semibold uppercase text-rose-700">Absent</p>
            <p className="text-sm font-bold text-rose-800">{counts.absent}</p>
          </div>
        </div>
        <div className="col-span-2 flex items-center gap-2 rounded-xl bg-brand-600 px-3 py-2 text-white sm:col-span-1">
          <ChefHat className="h-4 w-4" />
          <div>
            <p className="text-[10px] font-semibold uppercase text-indigo-100">
              Cook Target
            </p>
            <p className="text-sm font-bold">{counts.cookTarget}</p>
          </div>
        </div>
      </div>

      {/* Instant Search & Filter Chips */}
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search roll no, name, room..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setFilterChip(c.key)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                filterChip === c.key
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Roster with P / A / O segmented pills */}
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
        ) : filteredStudents.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            No students match the current filter.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filteredStudents.map((s) => {
              const current = statuses[s._id] || 'present';
              const isSelfOptOut =
                existingSources[s._id] === 'student_self_service' &&
                initialStatuses[s._id] === 'opted_out';
              const isDirty = current !== initialStatuses[s._id];

              return (
                <li
                  key={s._id}
                  className={`flex flex-col gap-3 px-4 py-3 transition sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                    isDirty ? 'bg-indigo-50/40' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {s.rollNumber}
                      </span>
                      <span className="truncate font-medium text-slate-900">
                        {s.userId?.fullName}
                      </span>
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                        Room {s.roomNumber}
                      </span>
                      {isSelfOptOut && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Self Opt-Out
                        </span>
                      )}
                      {isDirty && (
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                          Unsaved
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className="inline-flex shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-1"
                    role="group"
                    aria-label={`Attendance for ${s.rollNumber}`}
                  >
                    {PILL_OPTIONS.map((opt) => {
                      const active = current === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setStatuses((prev) => ({
                              ...prev,
                              [s._id]: opt.value,
                            }))
                          }
                          title={opt.label}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition sm:px-3.5 ${
                            active ? opt.active : opt.idle
                          }`}
                        >
                          <span className="sm:hidden">{opt.short}</span>
                          <span className="hidden sm:inline">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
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
