import { CalendarCheck, IndianRupee, Wallet } from 'lucide-react';
import { formatCurrencyFromPaise } from '../utils/formatters';

export default function AnnualPlanCard({ summary }) {
  if (!summary) return null;

  const {
    annualFeePaise = 2500000,
    dailyRatePaise = 12500,
    totalPlanDays = 200,
    totalPaidPaise = 0,
    remainingPayablePaise = 0,
    daysCovered = 0,
    daysRemainingToPay = 0,
    daysAttended = 0,
    consumedAmountPaise = 0,
    remainingAfterUsagePaise = 0,
    paymentProgressPercent = 0,
  } = summary;

  const safeTotal = Math.max(1, totalPlanDays);
  const consumedPct = Math.min(100, (Math.min(daysAttended, daysCovered) / safeTotal) * 100);
  const prepaidLeftDays = Math.max(0, daysCovered - daysAttended);
  const prepaidLeftPct = Math.min(100 - consumedPct, (prepaidLeftDays / safeTotal) * 100);

  return (
    <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-white p-5 shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
            Annual Hostel Mess Plan
          </p>
          <h2 className="mt-0.5 text-xl font-bold text-slate-900">
            {formatCurrencyFromPaise(annualFeePaise)}
          </h2>
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-semibold">
            <span className="rounded-full bg-white px-2.5 py-0.5 text-slate-700 ring-1 ring-slate-200">
              {formatCurrencyFromPaise(dailyRatePaise)} / day
            </span>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-slate-700 ring-1 ring-slate-200">
              {totalPlanDays} days total
            </span>
          </div>
        </div>
        <span className="inline-flex items-center self-start rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white">
          {paymentProgressPercent}% Paid
        </span>
      </div>

      {/* 3-Zone Segmented 200-Day Progress Bar */}
      <div className="mt-4">
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full bg-emerald-600 transition-all"
            style={{ width: `${consumedPct}%` }}
            title={`Attended & paid: ${Math.min(daysAttended, daysCovered)} days`}
          />
          <div
            className="h-full bg-emerald-300 transition-all"
            style={{ width: `${prepaidLeftPct}%` }}
            title={`Prepaid days remaining: ${prepaidLeftDays} days`}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            Attended ({daysAttended}d)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
            Prepaid Left ({prepaidLeftDays}d)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            Unpaid ({daysRemainingToPay}d)
          </span>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-100 bg-white p-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Wallet className="h-3.5 w-3.5 text-emerald-600" />
            Paid So Far
          </div>
          <p className="mt-1 text-lg font-bold text-emerald-700">
            {formatCurrencyFromPaise(totalPaidPaise)}
          </p>
          <p className="text-xs text-slate-500">{daysCovered} day(s) covered</p>
        </div>

        <div className="rounded-xl border border-slate-100 bg-white p-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <IndianRupee className="h-3.5 w-3.5 text-rose-600" />
            Remaining Payable
          </div>
          <p className="mt-1 text-lg font-bold text-rose-700">
            {formatCurrencyFromPaise(remainingPayablePaise)}
          </p>
          <p className="text-xs text-slate-500">
            {daysRemainingToPay} day(s) remaining
          </p>
        </div>

        <div className="rounded-xl border border-slate-100 bg-white p-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <CalendarCheck className="h-3.5 w-3.5 text-brand-600" />
            Days Attended
          </div>
          <p className="mt-1 text-lg font-bold text-slate-900">
            {daysAttended} / {totalPlanDays}
          </p>
          <p className="text-xs text-slate-500">
            Used: {formatCurrencyFromPaise(consumedAmountPaise)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-100 bg-white p-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Wallet className="h-3.5 w-3.5 text-indigo-600" />
            Balance After Usage
          </div>
          <p
            className={`mt-1 text-lg font-bold ${
              remainingAfterUsagePaise >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatCurrencyFromPaise(remainingAfterUsagePaise)}
          </p>
          <p className="text-xs text-slate-500">Paid minus consumed days</p>
        </div>
      </div>
    </section>
  );
}
