import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Coffee,
  Edit3,
  Loader2,
  Moon,
  Sun,
  Trash2,
  Utensils,
} from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import Modal from '../components/Modal';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { mealsApi, menusApi, messesApi } from '../services/api';
import { getErrorMessage, getTodayISO } from '../utils/formatters';

const DAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

const JS_DAY_TO_NAME = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

const MEALS = [
  { key: 'breakfast', label: 'Breakfast', hours: '07:30 – 09:30', icon: Coffee },
  { key: 'lunch', label: 'Lunch', hours: '12:30 – 14:30', icon: Sun },
  { key: 'snacks', label: 'Snacks', hours: '17:00 – 18:00', icon: Utensils },
  { key: 'dinner', label: 'Dinner', hours: '19:30 – 21:30', icon: Moon },
];

const DIET_STYLES = {
  veg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  vegan: 'bg-teal-50 text-teal-700 border-teal-200',
  jain: 'bg-amber-50 text-amber-700 border-amber-200',
  non_veg: 'bg-rose-50 text-rose-700 border-rose-200',
};

const DIET_OPTIONS = ['veg', 'non_veg', 'jain', 'vegan'];

function DietaryBadges({ tags }) {
  if (!tags?.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1">
      {tags.map((tag) => (
        <span
          key={tag}
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${
            DIET_STYLES[tag] || 'bg-slate-100 text-slate-600 border-slate-200'
          }`}
        >
          {tag.replace('_', '-')}
        </span>
      ))}
    </div>
  );
}

export default function MenusPage() {
  const { user } = useAuth();
  const isStudent = user?.role === 'student';
  const canEdit = !isStudent;
  const canSelectMess =
    user?.role === 'central_admin' || user?.role === 'hostel_admin';

  const todayISO = getTodayISO();
  const todayDayName = JS_DAY_TO_NAME[new Date().getDay()];

  const [messes, setMesses] = useState([]);
  const [selectedMessId, setSelectedMessId] = useState(user?.messId?._id || '');
  const [activeMobileDay, setActiveMobileDay] = useState(todayDayName);
  const [byDay, setByDay] = useState({});
  const [todayMealStatus, setTodayMealStatus] = useState({});
  const [togglingMeal, setTogglingMeal] = useState('');
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: '', message: '' });

  const [editSlot, setEditSlot] = useState(null);
  const [itemsText, setItemsText] = useState('');
  const [dietaryTags, setDietaryTags] = useState(['veg']);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!canSelectMess) return;
    messesApi
      .list()
      .then((res) => {
        const list = res.data.data || [];
        setMesses(list);
        if (!selectedMessId && list.length) setSelectedMessId(list[0]._id);
      })
      .catch(() => {});
  }, [canSelectMess, selectedMessId]);

  const loadTodayStudentStatus = useCallback(async () => {
    if (!isStudent) return;
    try {
      const res = await mealsApi.my({ fromDate: todayISO, toDate: todayISO });
      const map = {};
      for (const r of res.data.data?.records || []) {
        map[r.mealType] = r.status;
      }
      setTodayMealStatus(map);
    } catch {
      // Non-fatal
    }
  }, [isStudent, todayISO]);

  const loadMenu = useCallback(async () => {
    if (canSelectMess && !selectedMessId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await menusApi.getWeekly(
        canSelectMess ? { messId: selectedMessId } : undefined
      );
      setByDay(res.data.data?.byDay || {});
    } catch (err) {
      setAlert({
        type: 'error',
        message: getErrorMessage(err, 'Failed to load weekly menu'),
      });
    } finally {
      setLoading(false);
    }
  }, [canSelectMess, selectedMessId]);

  useEffect(() => {
    loadMenu();
    loadTodayStudentStatus();
  }, [loadMenu, loadTodayStudentStatus]);

  const openEditor = (dayOfWeek, mealType, existing) => {
    setEditSlot({ dayOfWeek, mealType, existing });
    setItemsText(existing?.items?.join(', ') || '');
    setDietaryTags(existing?.dietaryTags?.length ? existing.dietaryTags : ['veg']);
    setNotes(existing?.notes || '');
  };

  const toggleDietTag = (tag) => {
    setDietaryTags((prev) => {
      if (prev.includes(tag)) {
        const next = prev.filter((t) => t !== tag);
        return next.length ? next : ['veg'];
      }
      return [...prev, tag];
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editSlot) return;
    const items = itemsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!items.length) {
      setAlert({
        type: 'error',
        message: 'Enter at least one dish separated by commas.',
      });
      return;
    }
    setSaving(true);
    setAlert({ type: '', message: '' });
    try {
      const messId = canSelectMess ? selectedMessId : user?.messId?._id;
      await menusApi.upsertSlot({
        messId,
        dayOfWeek: editSlot.dayOfWeek,
        mealType: editSlot.mealType,
        items,
        dietaryTags,
        notes: notes.trim(),
      });
      setEditSlot(null);
      setAlert({ type: 'success', message: 'Menu slot saved.' });
      loadMenu();
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (menuId) => {
    setAlert({ type: '', message: '' });
    try {
      await menusApi.removeSlot(menuId);
      setAlert({ type: 'success', message: 'Menu slot cleared.' });
      loadMenu();
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    }
  };

  const handleStudentOptToggle = async (mealType) => {
    const current = todayMealStatus[mealType];
    const nextAction = current === 'opted_out' ? 'opt_in' : 'opt_out';
    setTogglingMeal(mealType);
    setAlert({ type: '', message: '' });
    try {
      await mealsApi.optOut({
        serviceDate: todayISO,
        mealType,
        action: nextAction,
      });
      setAlert({
        type: 'success',
        message:
          nextAction === 'opt_out'
            ? `Opted out of today's ${mealType}.`
            : `Cancelled opt-out for today's ${mealType}.`,
      });
      loadTodayStudentStatus();
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setTogglingMeal('');
    }
  };

  const renderStudentOptAction = (day, mealType) => {
    if (!isStudent || day !== todayDayName) return null;
    const status = todayMealStatus[mealType];
    if (status === 'present') {
      return (
        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
          <CheckCircle2 className="h-3 w-3" /> Attended
        </span>
      );
    }
    const isOptedOut = status === 'opted_out';
    const busy = togglingMeal === mealType;
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => handleStudentOptToggle(mealType)}
        className={`mt-2.5 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-60 ${
          isOptedOut
            ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-200'
        }`}
      >
        {busy && <Loader2 className="h-3 w-3 animate-spin" />}
        {isOptedOut ? 'Cancel Opt-Out' : 'Opt Out Today'}
      </button>
    );
  };

  return (
    <div>
      <PageHeader
        title="Weekly Menu"
        subtitle={
          isStudent
            ? `${user?.messId?.name || 'Your Mess'} schedule · Today is ${todayDayName}`
            : 'Manage weekly dishes, dietary tags, and meal notes'
        }
        actions={
          canSelectMess &&
          messes.length > 0 && (
            <select
              value={selectedMessId}
              onChange={(e) => setSelectedMessId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {messes.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name} ({m.code})
                </option>
              ))}
            </select>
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
          Loading menu...
        </div>
      ) : (
        <>
          {/* Mobile Day Pills + Stacked Meal Cards */}
          <div className="lg:hidden">
            <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
              {DAYS.map((day) => {
                const active = activeMobileDay === day;
                const isToday = day === todayDayName;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setActiveMobileDay(day)}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                      active
                        ? 'bg-brand-600 text-white shadow-sm'
                        : isToday
                        ? 'border border-brand-300 bg-indigo-50 text-brand-700'
                        : 'border border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {day.slice(0, 3)}
                    {isToday ? ' • Today' : ''}
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              {MEALS.map(({ key: mealType, label, hours, icon: Icon }) => {
                const slot = byDay?.[activeMobileDay]?.[mealType];
                return (
                  <div
                    key={mealType}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-brand-600">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {label}
                          </p>
                          <p className="flex items-center gap-1 text-[11px] text-slate-400">
                            <Clock className="h-3 w-3" /> {hours}
                          </p>
                        </div>
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              openEditor(activeMobileDay, mealType, slot)
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            {slot ? 'Edit' : 'Add'}
                          </button>
                          {slot && (
                            <button
                              type="button"
                              onClick={() => handleDelete(slot._id)}
                              className="rounded-lg border border-rose-200 p-1 text-rose-600 hover:bg-rose-50"
                              aria-label="Delete slot"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-slate-700">
                      {slot?.items?.length ? (
                        slot.items.join(', ')
                      ) : (
                        <span className="italic text-slate-400">
                          Not scheduled yet
                        </span>
                      )}
                    </p>
                    <DietaryBadges tags={slot?.dietaryTags} />
                    {slot?.notes && (
                      <p className="mt-2 text-xs text-slate-500">{slot.notes}</p>
                    )}
                    {renderStudentOptAction(activeMobileDay, mealType)}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Desktop 7-Day Matrix Grid */}
          <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm lg:block">
            <table className="w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="w-36 px-4 py-3">Day</th>
                  {MEALS.map(({ key, label, hours }) => (
                    <th key={key} className="px-4 py-3">
                      <div>{label}</div>
                      <div className="text-[10px] font-normal text-slate-400">
                        {hours}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {DAYS.map((day) => {
                  const isToday = day === todayDayName;
                  return (
                    <tr
                      key={day}
                      className={`align-top ${
                        isToday ? 'bg-indigo-50/40' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <span className="font-semibold capitalize text-slate-900">
                          {day}
                        </span>
                        {isToday && (
                          <span className="mt-1 block w-fit rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                            Today
                          </span>
                        )}
                      </td>
                      {MEALS.map(({ key: mealType }) => {
                        const slot = byDay?.[day]?.[mealType];
                        return (
                          <td key={mealType} className="px-4 py-3">
                            <div
                              className={`rounded-xl border p-2.5 ${
                                isToday
                                  ? 'border-indigo-200 bg-white shadow-sm'
                                  : 'border-slate-100 bg-slate-50/70'
                              }`}
                            >
                              <p className="text-xs leading-relaxed text-slate-700">
                                {slot?.items?.length ? (
                                  slot.items.join(', ')
                                ) : (
                                  <span className="italic text-slate-400">
                                    Unscheduled
                                  </span>
                                )}
                              </p>
                              <DietaryBadges tags={slot?.dietaryTags} />
                              {slot?.notes && (
                                <p className="mt-1 text-[11px] text-slate-500">
                                  {slot.notes}
                                </p>
                              )}
                              {renderStudentOptAction(day, mealType)}
                              {canEdit && (
                                <div className="mt-2 flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openEditor(day, mealType, slot)
                                    }
                                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                                  >
                                    <Edit3 className="h-3 w-3" />
                                    {slot ? 'Edit' : 'Add'}
                                  </button>
                                  {slot && (
                                    <button
                                      type="button"
                                      onClick={() => handleDelete(slot._id)}
                                      className="inline-flex items-center rounded-md border border-rose-200 bg-white px-1.5 py-0.5 text-[11px] text-rose-600 hover:bg-rose-50"
                                      aria-label="Delete slot"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal
        open={Boolean(editSlot)}
        title={
          editSlot
            ? `Edit ${editSlot.dayOfWeek} — ${editSlot.mealType}`
            : 'Edit Menu Slot'
        }
        onClose={() => setEditSlot(null)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Dishes (comma-separated)
            </label>
            <textarea
              rows={3}
              required
              value={itemsText}
              onChange={(e) => setItemsText(e.target.value)}
              placeholder="Idli, Sambar, Coconut Chutney"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              Dietary Tags
            </label>
            <div className="flex flex-wrap gap-2">
              {DIET_OPTIONS.map((tag) => {
                const selected = dietaryTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleDietTag(tag)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize transition ${
                      selected
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {tag.replace('_', '-')}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Notes (optional)
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Special festival menu, etc."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditSlot(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Slot
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
