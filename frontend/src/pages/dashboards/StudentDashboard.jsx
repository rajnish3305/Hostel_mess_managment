import { useEffect, useState } from 'react';
import {
  Building2,
  CalendarDays,
  CreditCard,
  Home,
  Loader2,
  UtensilsCrossed,
} from 'lucide-react';
import AnnualPlanCard from '../../components/AnnualPlanCard';
import StatCard from '../../components/StatCard';
import { useAuth } from '../../context/AuthContext';
import { billingApi, mealsApi, menusApi } from '../../services/api';
import {
  formatCurrencyFromPaise,
  getCurrentMonthRange,
  getErrorMessage,
} from '../../utils/formatters';

const WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

export default function StudentDashboard() {
  const { user, studentProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [billsData, setBillsData] = useState(null);
  const [mealsData, setMealsData] = useState(null);
  const [todayMenu, setTodayMenu] = useState(null);

  const { fromDate, toDate, billingMonth } = getCurrentMonthRange();
  const todayDay = WEEKDAYS[new Date().getDay()];

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [billsRes, mealsRes, menuRes] = await Promise.all([
          billingApi.my(),
          mealsApi.my({ fromDate, toDate }),
          menusApi.getWeekly({ dayOfWeek: todayDay }),
        ]);
        if (!active) return;
        setBillsData(billsRes.data.data || null);
        setMealsData(mealsRes.data.data || null);
        setTodayMenu(menuRes.data.data?.byDay?.[todayDay] || null);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Failed to load student dashboard'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [fromDate, toDate, todayDay]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
        Loading your portal...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  const balancePaise = billsData?.currentBalancePaise ?? studentProfile?.currentBalancePaise ?? 0;
  const isAdvance = balancePaise < 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Welcome, {user?.fullName}
        </h1>
        <p className="text-sm text-slate-500">
          Roll No: {studentProfile?.rollNumber || '—'} &middot;{' '}
          {user?.hostelId?.name} / {user?.messId?.name}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Hostel & Mess"
          value={user?.hostelId?.code || '—'}
          sublabel={user?.messId?.name || '—'}
          icon={Building2}
          tone="indigo"
        />
        <StatCard
          label="Room Number"
          value={studentProfile?.roomNumber || '—'}
          sublabel={studentProfile?.dietaryPreference || 'veg'}
          icon={Home}
          tone="slate"
        />
        <StatCard
          label={isAdvance ? 'Advance Credit' : 'Outstanding Dues'}
          value={formatCurrencyFromPaise(Math.abs(balancePaise))}
          sublabel={isAdvance ? 'Available credit' : 'Amount payable'}
          icon={CreditCard}
          tone={balancePaise > 0 ? 'rose' : 'emerald'}
        />
        <StatCard
          label="Meals Attended"
          value={mealsData?.totals?.present || 0}
          sublabel={`Opted out: ${mealsData?.totals?.opted_out || 0} (${billingMonth})`}
          icon={UtensilsCrossed}
          tone="emerald"
        />
      </div>

      {billsData?.annualPlanSummary && (
        <AnnualPlanCard summary={billsData.annualPlanSummary} />
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-brand-600" />
            <h2 className="text-base font-semibold capitalize text-slate-900">
              Today&apos;s Menu ({todayDay})
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {['breakfast', 'lunch', 'snacks', 'dinner'].map((mealType) => {
              const slot = todayMenu?.[mealType];
              return (
                <div
                  key={mealType}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-3"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                    {mealType}
                  </p>
                  <p className="mt-1 text-sm text-slate-700">
                    {slot?.items?.length ? slot.items.join(', ') : 'Not scheduled yet'}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Recent Bills
          </h2>
          {!billsData?.bills?.length ? (
            <p className="py-10 text-center text-sm text-slate-400">
              No bills generated yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {billsData.bills.slice(0, 5).map((bill) => (
                <li
                  key={bill._id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">
                      {bill.billNumber}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {bill.billingMonth} &middot; Due {bill.dueDate}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-900">
                      {formatCurrencyFromPaise(bill.totalAmountPaise)}
                    </p>
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                        bill.status === 'paid'
                          ? 'bg-emerald-50 text-emerald-700'
                          : bill.status === 'voided'
                          ? 'bg-slate-100 text-slate-500'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {bill.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
