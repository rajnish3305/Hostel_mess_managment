import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  CheckCircle2,
  ChefHat,
  Coffee,
  Loader2,
  Moon,
  Search,
  Sun,
  UserCheck,
  UserMinus,
  UserX,
  Users,
  XCircle,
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

const PLANNER_MEALS = [
  {
    key: 'breakfast',
    label: 'Breakfast',
    icon: Coffee,
    pillBg: 'bg-amber-50 border-amber-200/80 text-amber-800',
    switchOn: 'bg-amber-500',
    cardGradient: 'from-amber-400 to-orange-500',
  },
  {
    key: 'lunch',
    label: 'Lunch',
    icon: Sun,
    pillBg: 'bg-emerald-50 border-emerald-200/80 text-emerald-800',
    switchOn: 'bg-emerald-500',
    cardGradient: 'from-emerald-400 to-green-600',
  },
  {
    key: 'dinner',
    label: 'Dinner',
    icon: Moon,
    pillBg: 'bg-purple-50 border-purple-200/80 text-purple-800',
    switchOn: 'bg-purple-500',
    cardGradient: 'from-purple-500 to-violet-600',
  },
];

const formatReadableDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return {
    shortDay: dt.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
    fullDay: dt.toLocaleDateString('en-US', { weekday: 'long' }),
    dayNum: String(d).padStart(2, '0'),
    fullLabel: dt.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }),
    monthLabel: dt.toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    }),
    isFriday: dt.getDay() === 5,
  };
};

function ToggleSwitch({ checked, onChange, disabled, activeColor }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-indigo-400 disabled:cursor-not-allowed disabled:opacity-60 ${
        checked ? activeColor : 'bg-slate-300'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

function StudentMealsView({ user }) {
  const { billingMonth, fromDate, toDate } = getCurrentMonthRange();
  const todayISO = getTodayISO();
  const todayMeta = formatReadableDate(todayISO);

  const [records, setRecords] = useState([]);
  const [tab, setTab] = useState('upcoming');
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [alert, setAlert] = useState({ type: '', message: '' });

  const loadMyMeals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mealsApi.my({ fromDate, toDate });
      setRecords(res.data.data?.records || []);
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadMyMeals();
  }, [loadMyMeals]);

  const recordMap = useMemo(() => {
    const map = {};
    for (const r of records) {
      map[`${r.serviceDate}:${r.mealType}`] = r;
    }
    return map;
  }, [records]);

  const allDates = useMemo(() => {
    const [y, m] = billingMonth.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const list = [];
    for (let d = 1; d <= daysInMonth; d++) {
      list.push(`${billingMonth}-${String(d).padStart(2, '0')}`);
    }
    return list;
  }, [billingMonth]);

  const upcomingDates = useMemo(
    () => allDates.filter((iso) => iso >= todayISO),
    [allDates, todayISO]
  );
  const pastDates = useMemo(
    () => allDates.filter((iso) => iso < todayISO).reverse(),
    [allDates, todayISO]
  );

  // Live meal counts across the current month (default ON unless opted_out / absent)
  const stats = useMemo(() => {
    const totalPerMeal = allDates.length;
    const byMeal = { breakfast: 0, lunch: 0, dinner: 0 };
    for (const iso of allDates) {
      for (const m of PLANNER_MEALS) {
        const rec = recordMap[`${iso}:${m.key}`];
        const isOn = !rec || rec.status === 'present';
        if (isOn) byMeal[m.key] += 1;
      }
    }
    const mealsOn = byMeal.breakfast + byMeal.lunch + byMeal.dinner;
    const totalSlots = totalPerMeal * PLANNER_MEALS.length;
    return { totalPerMeal, totalSlots, mealsOn, byMeal };
  }, [allDates, recordMap]);

  const handleToggle = async (serviceDate, mealType, currentlyOn) => {
    const key = `${serviceDate}:${mealType}`;
    setBusyKey(key);
    setAlert({ type: '', message: '' });
    try {
      await mealsApi.optOut({
        serviceDate,
        mealType,
        action: currentlyOn ? 'opt_out' : 'opt_in',
      });
      await loadMyMeals();
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setBusyKey('');
    }
  };

  const activeList = tab === 'upcoming' ? upcomingDates : pastDates;
  const pct = (val, total) => (total > 0 ? Math.round((val / total) * 100) : 0);

  return (
    <div className="space-y-5">
      <AlertBanner
        type={alert.type}
        message={alert.message}
        onClose={() => setAlert({ type: '', message: '' })}
      />

      {/* Top Meal Planner Gradient Banner + 4 Stat Cards */}
      <section className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 via-white to-purple-50/60 p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-2xl font-extrabold text-transparent sm:text-3xl">
              Meal Planner
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-indigo-100 px-3 py-0.5 text-xs font-semibold text-indigo-700">
                {todayMeta.monthLabel}
              </span>
              <span className="rounded-full bg-purple-100 px-3 py-0.5 text-xs font-semibold text-purple-700">
                {user?.messId?.name || 'Assigned Mess'}
              </span>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <span className="inline-block rounded-full bg-sky-100 px-3 py-0.5 text-xs font-semibold text-sky-700">
              Today
            </span>
            <p className="mt-1 text-sm font-semibold text-slate-700">
              {todayMeta.fullLabel} ({todayMeta.fullDay})
            </p>
          </div>
        </div>

        {/* 4 Vibrant Gradient Meal Stat Cards */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 p-4 text-white shadow-md shadow-indigo-200">
            <div>
              <p className="text-xs font-medium text-blue-100">Meals On</p>
              <p className="mt-1 text-xl font-extrabold">
                {stats.mealsOn}{' '}
                <span className="text-sm font-normal text-blue-200">
                  / {stats.totalSlots}
                </span>
              </p>
            </div>
            <span className="rounded-xl bg-white/20 px-2.5 py-1 text-xs font-bold backdrop-blur">
              {pct(stats.mealsOn, stats.totalSlots)}%
            </span>
          </div>

          {PLANNER_MEALS.map(({ key, label, icon: Icon, cardGradient }) => {
            const onCount = stats.byMeal[key];
            return (
              <div
                key={key}
                className={`flex items-center justify-between rounded-2xl bg-gradient-to-r ${cardGradient} p-4 text-white shadow-md`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-white/90">{label}</p>
                    <p className="mt-0.5 text-xl font-extrabold">
                      {onCount}{' '}
                      <span className="text-sm font-normal text-white/80">
                        / {stats.totalPerMeal}
                      </span>
                    </p>
                  </div>
                </div>
                <span className="rounded-xl bg-white/20 px-2.5 py-1 text-xs font-bold backdrop-blur">
                  {pct(onCount, stats.totalPerMeal)}%
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Daily Meal Schedule List */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">Daily Meal Schedule</h2>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> Active
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-rose-700">
              <XCircle className="h-3.5 w-3.5" /> Inactive
            </span>
          </div>
        </div>

        {/* Upcoming / Past Tabs */}
        <div className="flex items-center gap-5 border-b border-slate-100 px-5">
          <button
            type="button"
            onClick={() => setTab('upcoming')}
            className={`inline-flex items-center gap-1.5 border-b-2 py-3 text-sm font-semibold transition ${
              tab === 'upcoming'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <CalendarDays className="h-4 w-4" />
            Upcoming ({upcomingDates.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('past')}
            className={`inline-flex items-center gap-1.5 border-b-2 py-3 text-sm font-semibold transition ${
              tab === 'past'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Past ({pastDates.length})
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
            Loading meal schedule...
          </div>
        ) : activeList.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            No dates in this view.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {activeList.map((iso) => {
              const meta = formatReadableDate(iso);
              const isToday = iso === todayISO;
              const isPast = iso < todayISO;

              return (
                <li
                  key={iso}
                  className={`flex flex-col gap-3 px-4 py-3.5 transition sm:px-6 lg:flex-row lg:items-center lg:justify-between ${
                    isToday
                      ? 'bg-sky-50/40'
                      : meta.isFriday
                      ? 'bg-amber-50/40'
                      : 'hover:bg-slate-50/70'
                  }`}
                >
                  {/* Date Badge & Label */}
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-full border text-center ${
                        isToday
                          ? 'border-sky-300 bg-sky-100 text-sky-800'
                          : meta.isFriday
                          ? 'border-amber-300 bg-amber-100 text-amber-800'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="text-[9px] font-bold leading-none">
                        {meta.shortDay}
                      </span>
                      <span className="mt-0.5 text-sm font-extrabold leading-none">
                        {meta.dayNum}
                      </span>
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {meta.fullLabel}
                        </span>
                        {isToday && (
                          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                            Today
                          </span>
                        )}
                        {meta.isFriday && !isToday && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            Friday
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">{meta.fullDay}</p>
                    </div>
                  </div>

                  {/* 3 Color-Coded Meal Toggle Pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    {PLANNER_MEALS.map(({ key, label, icon: Icon, pillBg, switchOn }) => {
                      const rec = recordMap[`${iso}:${key}`];
                      const isPresentLocked =
                        rec?.source === 'staff' && rec?.status === 'present';
                      const isChecked = !rec || rec.status === 'present';
                      const isBusy = busyKey === `${iso}:${key}`;

                      return (
                        <div
                          key={key}
                          className={`inline-flex items-center gap-2.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                            isChecked
                              ? pillBg
                              : 'border-slate-200 bg-slate-100/80 text-slate-500'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{label}</span>
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin text-slate-500" />
                          ) : (
                            <ToggleSwitch
                              checked={isChecked}
                              activeColor={switchOn}
                              disabled={isPast || isPresentLocked}
                              onChange={() => handleToggle(iso, key, isChecked)}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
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
    <StudentMealsView user={user} />
  ) : (
    <StaffMealsView user={user} />
  );
}
