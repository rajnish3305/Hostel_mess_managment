import mongoose from 'mongoose';
import { MealAttendance, Mess, Payment } from '../models/index.js';

/**
 * Computes a student's live Annual Hostel Mess Plan breakdown strictly from MongoDB records.
 * Default plan: ₹25,000/year = ₹125/day × 200 days (configured per Mess).
 */
export const computeAnnualPlanSummary = async (student) => {
  const mess = await Mess.findById(student.messId)
    .select('name code defaultDailyMealRatePaise annualDays defaultAnnualFeePaise')
    .lean();

  const dailyRatePaise = mess?.defaultDailyMealRatePaise ?? 12500;
  const totalPlanDays = mess?.annualDays ?? 200;
  const annualFeePaise =
    mess?.defaultAnnualFeePaise > 0
      ? mess.defaultAnnualFeePaise
      : dailyRatePaise * totalPlanDays;

  const [paymentAgg, attendedDaysAgg] = await Promise.all([
    Payment.aggregate([
      {
        $match: {
          studentId: new mongoose.Types.ObjectId(student._id),
          status: 'completed',
        },
      },
      {
        $group: {
          _id: null,
          totalPaidPaise: { $sum: '$amountPaise' },
          paymentCount: { $sum: 1 },
        },
      },
    ]),
    MealAttendance.aggregate([
      {
        $match: {
          studentId: new mongoose.Types.ObjectId(student._id),
          status: 'present',
        },
      },
      { $group: { _id: '$serviceDate' } },
      { $count: 'daysAttended' },
    ]),
  ]);

  const totalPaidPaise = paymentAgg[0]?.totalPaidPaise || 0;
  const paymentCount = paymentAgg[0]?.paymentCount || 0;
  const daysAttended = attendedDaysAgg[0]?.daysAttended || 0;

  const remainingPayablePaise = Math.max(0, annualFeePaise - totalPaidPaise);
  const daysCovered =
    dailyRatePaise > 0 ? Math.floor(totalPaidPaise / dailyRatePaise) : 0;
  const daysRemainingToPay = Math.max(0, totalPlanDays - daysCovered);
  const consumedAmountPaise = daysAttended * dailyRatePaise;
  const remainingAfterUsagePaise = totalPaidPaise - consumedAmountPaise;
  const planDaysLeftAfterUsage = Math.max(0, totalPlanDays - daysAttended);
  const paymentProgressPercent =
    annualFeePaise > 0
      ? Math.min(100, Number(((totalPaidPaise / annualFeePaise) * 100).toFixed(1)))
      : 0;

  return {
    messName: mess?.name || '',
    messCode: mess?.code || '',
    annualFeePaise,
    dailyRatePaise,
    totalPlanDays,
    totalPaidPaise,
    paymentCount,
    remainingPayablePaise,
    daysCovered,
    daysRemainingToPay,
    daysAttended,
    consumedAmountPaise,
    remainingAfterUsagePaise,
    planDaysLeftAfterUsage,
    paymentProgressPercent,
  };
};
