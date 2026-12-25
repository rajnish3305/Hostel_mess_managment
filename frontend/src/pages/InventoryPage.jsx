import { useCallback, useEffect, useState } from 'react';
import { ArrowDownUp, Loader2, Plus } from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import Modal from '../components/Modal';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { inventoryApi, messesApi } from '../services/api';
import {
  formatCurrencyFromPaise,
  getErrorMessage,
  getTodayISO,
  rupeesToPaise,
} from '../utils/formatters';

const CATEGORIES = ['grains', 'vegetables', 'dairy', 'spices', 'oil_fats', 'pulses', 'beverages', 'fuel_gas', 'cleaning', 'other'];
const UNITS = ['kg', 'g', 'l', 'ml', 'pcs', 'pack', 'cylinder', 'box'];

export default function InventoryPage() {
  const { user } = useAuth();
  const canSelectMess = user?.role === 'central_admin' || user?.role === 'hostel_admin';

  const [tab, setTab] = useState('items');
  const [messes, setMesses] = useState([]);
  const [messId, setMessId] = useState(user?.messId?._id || '');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [items, setItems] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: '', message: '' });

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [itemForm, setItemForm] = useState({
    name: '',
    sku: '',
    category: 'grains',
    unit: 'kg',
    lowStockThreshold: 10,
    initialQuantity: 0,
    initialTotalCostRs: '0',
  });

  const [moveTarget, setMoveTarget] = useState(null);
  const [moveForm, setMoveForm] = useState({
    movementType: 'stock_in',
    quantity: '',
    movementDate: getTodayISO(),
    totalCostRs: '',
    supplier: '',
    createExpense: false,
    notes: '',
  });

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

  const loadData = useCallback(async () => {
    const activeMessId = canSelectMess ? messId : user?.messId?._id;
    setLoading(true);
    try {
      const [itemRes, moveRes] = await Promise.all([
        inventoryApi.list({
          ...(activeMessId ? { messId: activeMessId } : {}),
          ...(lowStockOnly ? { lowStockOnly: 'true' } : {}),
        }),
        inventoryApi.movements({
          ...(activeMessId ? { messId: activeMessId } : {}),
          limit: 50,
        }),
      ]);
      setItems(itemRes.data.data || []);
      setMovements(moveRes.data.data || []);
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [canSelectMess, messId, user?.messId?._id, lowStockOnly]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateItem = async (e) => {
    e.preventDefault();
    const activeMessId = canSelectMess ? messId : user?.messId?._id;
    setSaving(true);
    setAlert({ type: '', message: '' });
    try {
      await inventoryApi.create({
        messId: activeMessId,
        name: itemForm.name.trim(),
        sku: itemForm.sku.trim(),
        category: itemForm.category,
        unit: itemForm.unit,
        lowStockThreshold: Number(itemForm.lowStockThreshold),
        initialQuantity: Number(itemForm.initialQuantity),
        initialTotalCostPaise: rupeesToPaise(itemForm.initialTotalCostRs),
      });
      setCreateOpen(false);
      setItemForm({
        name: '',
        sku: '',
        category: 'grains',
        unit: 'kg',
        lowStockThreshold: 10,
        initialQuantity: 0,
        initialTotalCostRs: '0',
      });
      setAlert({ type: 'success', message: 'Inventory item added.' });
      loadData();
    } catch (err) {
      setAlert({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (e) => {
    e.preventDefault();
    if (!moveTarget) return;
    setSaving(true);
    setAlert({ type: '', message: '' });
    try {
      await inventoryApi.recordMovement(moveTarget._id, {
        movementType: moveForm.movementType,
        quantity: Number(moveForm.quantity),
        movementDate: moveForm.movementDate,
        totalCostPaise: moveForm.totalCostRs ? rupeesToPaise(moveForm.totalCostRs) : 0,
        supplier: moveForm.supplier.trim(),
        createExpense: moveForm.movementType === 'stock_in' && moveForm.createExpense,
        notes: moveForm.notes.trim(),
      });
      setMoveTarget(null);
      setAlert({ type: 'success', message: 'Stock movement recorded.' });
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
        title="Inventory & Stock Control"
        subtitle="Track mess stock, low-stock alerts, and append-only movements"
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            Add Item
          </button>
        }
      />

      <AlertBanner type={alert.type} message={alert.message} onClose={() => setAlert({ type: '', message: '' })} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('items')}
            className={`rounded-xl px-3.5 py-1.5 text-sm font-medium ${tab === 'items' ? 'bg-brand-600 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}
          >
            Items ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('movements')}
            className={`rounded-xl px-3.5 py-1.5 text-sm font-medium ${tab === 'movements' ? 'bg-brand-600 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}
          >
            Movements ({movements.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canSelectMess && (
            <select value={messId} onChange={(e) => setMessId(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm">
              <option value="">All Scoped Messes</option>
              {messes.map((m) => (
                <option key={m._id} value={m._id}>{m.name} ({m.code})</option>
              ))}
            </select>
          )}
          <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
            <input type="checkbox" checked={lowStockOnly} onChange={(e) => setLowStockOnly(e.target.checked)} />
            Low Stock Only
          </label>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
            Loading inventory...
          </div>
        ) : tab === 'items' ? (
          items.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">No inventory items found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Item</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Mess</th>
                    <th className="px-5 py-3">Stock</th>
                    <th className="px-5 py-3">Last Cost</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <tr key={item._id} className="hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">{item.name}</p>
                        {item.sku && <p className="font-mono text-[11px] text-slate-400">{item.sku}</p>}
                      </td>
                      <td className="px-5 py-3 capitalize text-slate-600">{item.category.replace('_', ' ')}</td>
                      <td className="px-5 py-3 text-slate-600">{item.messId?.code}</td>
                      <td className="whitespace-nowrap px-5 py-3">
                        <div className="min-w-[130px]">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span
                              className={`font-semibold ${
                                item.isLowStock ? 'text-rose-700' : 'text-emerald-700'
                              }`}
                            >
                              {item.quantity} {item.unit}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              min {item.lowStockThreshold}
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full transition-all ${
                                item.isLowStock
                                  ? 'bg-rose-500'
                                  : item.quantity <= item.lowStockThreshold * 1.5
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              }`}
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round(
                                    (item.quantity /
                                      Math.max(item.lowStockThreshold * 2, item.quantity, 1)) *
                                      100
                                  )
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                        {formatCurrencyFromPaise(item.lastUnitCostPaise)}/{item.unit}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setMoveTarget(item);
                              setMoveForm({
                                movementType: 'stock_out',
                                quantity: '',
                                movementDate: getTodayISO(),
                                totalCostRs: '',
                                supplier: '',
                                createExpense: false,
                                notes: 'Daily kitchen usage',
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                          >
                            Use (−)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMoveTarget(item);
                              setMoveForm({
                                movementType: 'stock_in',
                                quantity: '',
                                movementDate: getTodayISO(),
                                totalCostRs: '',
                                supplier: '',
                                createExpense: false,
                                notes: '',
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <ArrowDownUp className="h-3.5 w-3.5" />
                            Stock Move
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : movements.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">No stock movements recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Item</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Delta</th>
                  <th className="px-5 py-3">Balance After</th>
                  <th className="px-5 py-3">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((mv) => (
                  <tr key={mv._id}>
                    <td className="px-5 py-3 font-mono text-xs">{mv.movementDate}</td>
                    <td className="px-5 py-3 font-medium text-slate-900">{mv.itemId?.name}</td>
                    <td className="px-5 py-3 capitalize text-slate-600">{mv.movementType.replace('_', ' ')}</td>
                    <td className={`px-5 py-3 font-semibold ${mv.quantityDelta > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {mv.quantityDelta > 0 ? `+${mv.quantityDelta}` : mv.quantityDelta} {mv.itemId?.unit}
                    </td>
                    <td className="px-5 py-3 text-slate-700">{mv.balanceAfter} {mv.itemId?.unit}</td>
                    <td className="px-5 py-3 text-slate-600">{mv.totalCostPaise > 0 ? formatCurrencyFromPaise(mv.totalCostPaise) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={createOpen} title="Add Inventory Item" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreateItem} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Item Name</label>
              <input required value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">SKU (optional)</label>
              <input value={itemForm.sku} onChange={(e) => setItemForm({ ...itemForm, sku: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Category</label>
              <select value={itemForm.category} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Unit</label>
              <select value={itemForm.unit} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Low Stock Alert Threshold</label>
              <input type="number" min="0" step="0.01" required value={itemForm.lowStockThreshold} onChange={(e) => setItemForm({ ...itemForm, lowStockThreshold: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Opening Qty</label>
              <input type="number" min="0" step="0.01" required value={itemForm.initialQuantity} onChange={(e) => setItemForm({ ...itemForm, initialQuantity: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Item
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(moveTarget)} title={`Stock Movement — ${moveTarget?.name || ''}`} onClose={() => setMoveTarget(null)}>
        <form onSubmit={handleMove} className="space-y-3">
          <p className="text-xs text-slate-500">
            Current stock: <strong>{moveTarget?.quantity} {moveTarget?.unit}</strong>
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Movement Type</label>
              <select value={moveForm.movementType} onChange={(e) => setMoveForm({ ...moveForm, movementType: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="stock_in">Stock In</option>
                <option value="stock_out">Stock Out</option>
                <option value="wastage">Wastage</option>
                <option value="adjustment">Adjustment (+/-)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Quantity ({moveTarget?.unit})</label>
              <input type="number" step="0.01" required value={moveForm.quantity} onChange={(e) => setMoveForm({ ...moveForm, quantity: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Date</label>
              <input type="date" required value={moveForm.movementDate} onChange={(e) => setMoveForm({ ...moveForm, movementDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            {moveForm.movementType === 'stock_in' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Total Cost (INR)</label>
                <input type="number" min="0" step="0.01" value={moveForm.totalCostRs} onChange={(e) => setMoveForm({ ...moveForm, totalCostRs: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            )}
          </div>
          {moveForm.movementType === 'stock_in' && (
            <>
              <input placeholder="Supplier / Vendor (optional)" value={moveForm.supplier} onChange={(e) => setMoveForm({ ...moveForm, supplier: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input type="checkbox" checked={moveForm.createExpense} onChange={(e) => setMoveForm({ ...moveForm, createExpense: e.target.checked })} />
                Also record this purchase as a Mess Expense
              </label>
            </>
          )}
          <input placeholder="Notes (optional)" value={moveForm.notes} onChange={(e) => setMoveForm({ ...moveForm, notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMoveTarget(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Record Movement
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
