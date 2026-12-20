import { useCallback, useEffect, useState } from 'react';
import { Edit3, Loader2, Trash2 } from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import Modal from '../components/Modal';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { menusApi, messesApi } from '../services/api';
import { getErrorMessage } from '../utils/formatters';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const MEALS = ['breakfast', 'lunch', 'snacks', 'dinner'];

export default function MenusPage() {
  const { user } = useAuth();
  const isStudent = user?.role === 'student';
  const canEdit = !isStudent;
  const canSelectMess = user?.role === 'central_admin' || user?.role === 'hostel_admin';

  const [messes, setMesses] = useState([]);
  const [selectedMessId, setSelectedMessId] = useState(user?.messId?._id || '');
  const [byDay, setByDay] = useState({});
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: '', message: '' });

  const [editSlot, setEditSlot] = useState(null);
  const [itemsText, setItemsText] = useState('');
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
      setAlert({ type: 'error', message: getErrorMessage(err, 'Failed to load weekly menu') });
    } finally {
      setLoading(false);
    }
  }, [canSelectMess, selectedMessId]);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  const openEditor = (dayOfWeek, mealType, existing) => {
    setEditSlot({ dayOfWeek, mealType, existing });
    setItemsText(existing?.items?.join(', ') || '');
    setNotes(existing?.notes || '');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editSlot) return;
    const items = itemsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!items.length) {
      setAlert({ type: 'error', message: 'Enter at least one dish separated by commas.' });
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
        dietaryTags: ['veg'],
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

  return (
    <div>
      <PageHeader
        title="Weekly Menu"
        subtitle={
          isStudent
            ? `${user?.messId?.name || 'Your Mess'} schedule`
            : 'Click any slot to update dishes and meal notes'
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
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-[780px] w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="w-28 px-4 py-3">Day</th>
                {MEALS.map((m) => (
                  <th key={m} className="px-4 py-3">
                    {m}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {DAYS.map((day) => (
                <tr key={day} className="align-top">
                  <td className="px-4 py-3 font-semibold capitalize text-slate-900">
                    {day}
                  </td>
                  {MEALS.map((mealType) => {
                    const slot = byDay?.[day]?.[mealType];
                    return (
                      <td key={mealType} className="px-4 py-3">
                        <div className="group rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
                          <p className="text-xs leading-relaxed text-slate-700">
                            {slot?.items?.length ? (
                              slot.items.join(', ')
                            ) : (
                              <span className="italic text-slate-400">Unscheduled</span>
                            )}
                          </p>
                          {slot?.notes && (
                            <p className="mt-1 text-[11px] text-slate-500">{slot.notes}</p>
                          )}
                          {canEdit && (
                            <div className="mt-2 flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditor(day, mealType, slot)}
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
              ))}
            </tbody>
          </table>
        </div>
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
            <button type="button" onClick={() => setEditSlot(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Slot
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
