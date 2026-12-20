import mongoose from 'mongoose';
import {
  Bill,
  Expense,
  Hostel,
  LedgerEntry,
  Payment,
  StudentProfile,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAuditEvent } from '../utils/audit.js';
import { ROLES } from '../utils/constants.js';
import {
  computeStudentLedgerBalancePaise,
  postLedgerEntryAndSyncBalance,
} from '../utils/ledgerService.js';

const fetchLedgerForStudent = async (student, { fromDate, toDate }) => {
  const filter = { studentId: student._id };
  if (fromDate || toDate) {
    filter.entryDate = {};
    if (fromDate) filter.entryDate.$gte = fromDate;
    if (toDate) filter.entryDate.$lte = toDate;
  }

  const [entries, authoritativeBalancePaise] = await Promise.all([
    LedgerEntry.find(filter)
      .populate('recordedBy', 'fullName role')
      .sort({ createdAt: 1, _id: 1 }),
    computeStudentLedgerBalancePaise(student._id),
  ]);

  return {
    studentId: student._id,
    rollNumber: student.rollNumber,
    cachedBalancePaise: student.currentBalancePaise,
    authoritativeBalancePaise,
    inSync: student.currentBalancePaise === authoritativeBalancePaise,
    entries,
  };
};

export const getMyLedger = asyncHandler(async (req, res) => {
  const student = await StudentProfile.findOne({ userId: req.user._id });
  if (!student) throw new ApiError(404, 'Student profile not found');

  const data = await fetchLedgerForStudent(student, req.query);
  res.status(200).json({ success: true, data });
});

export const getStudentLedger = asyncHandler(async (req, res) => {
  const student = await StudentProfile.findById(req.params.studentId);
  if (!student) throw new ApiError(404, 'Student not found');

  if (req.user.role === ROLES.STUDENT) {
    if (String(student.userId) !== String(req.user._id)) {
      throw new ApiError(403, 'Access denied: you can only view your own ledger');
    }
  } else if (req.user.role === ROLES.HOSTEL_ADMIN) {
    if (String(student.hostelId) !== String(req.user.hostelId)) {
      throw new ApiError(403, 'Access denied: student belongs to another hostel');
    }
  }

  const data = await fetchLedgerForStudent(student, req.query);
  res.status(200).json({ success: true, data });
});

export const createManualAdjustment = asyncHandler(async (req, res) => {
  const { studentId, direction, amountPaise, entryDate, description } = req.body;

  const student = await StudentProfile.findById(studentId);
  if (!student) throw new ApiError(404, 'Student not found');

  if (
    req.user.role === ROLES.HOSTEL_ADMIN &&
    String(student.hostelId) !== String(req.user.hostelId)
  ) {
    throw new ApiError(403, 'Access denied: student belongs to another hostel');
  }

  const entryType = direction === 'debit' ? 'debit_adjustment' : 'credit_adjustment';
  const entry = await postLedgerEntryAndSyncBalance({
    hostelId: student.hostelId,
    messId: student.messId,
    studentId: student._id,
    userId: student.userId,
    entryType,
    direction,
    amountPaise,
    referenceType: 'ManualAdjustment',
    referenceId: null,
    entryDate,
    description,
    recordedBy: req.user._id,
  });

  await logAuditEvent({
    req,
    action: 'LEDGER_ADJUSTMENT_POSTED',
    entityType: 'LedgerEntry',
    entityId: entry._id,
    hostelId: student.hostelId,
    messId: student.messId,
    summary: `Posted ${direction} adjustment (${amountPaise} paise) for ${student.rollNumber}`,
    metadata: { direction, amountPaise, description, balanceAfterPaise: entry.balanceAfterPaise },
  });

  res.status(201).json({
    success: true,
    message: 'Ledger adjustment recorded successfully',
    data: entry,
  });
});

export const getOutstandingDues = asyncHandler(async (req, res) => {
  const { minDuePaise } = req.query;
  const filter = { currentBalancePaise: { $gte: minDuePaise } };

  if (req.user.role === ROLES.CENTRAL_ADMIN) {
    if (req.hostelScope) filter.hostelId = req.hostelScope;
    if (req.messScope) filter.messId = req.messScope;
  } else {
    filter.hostelId = req.user.hostelId;
    if (req.messScope) filter.messId = req.messScope;
  }

  const students = await StudentProfile.find(filter)
    .populate('userId', 'fullName email phone')
    .populate('hostelId', 'name code currency')
    .populate('messId', 'name code')
    .sort({ currentBalancePaise: -1 });

  const totalOutstandingPaise = students.reduce(
    (sum, s) => sum + s.currentBalancePaise,
    0
  );

  res.status(200).json({
    success: true,
    data: {
      studentCount: students.length,
      totalOutstandingPaise,
      students,
    },
  });
});

export const getFinancialSummaryReport = asyncHandler(async (req, res) => {
  const { fromDate, toDate } = req.query;
  const fromMonth = fromDate.slice(0, 7);
  const toMonth = toDate.slice(0, 7);

  const hostelFilter = {};
  if (req.user.role === ROLES.CENTRAL_ADMIN) {
    if (req.hostelScope) hostelFilter._id = req.hostelScope;
  } else {
    hostelFilter._id = req.user.hostelId;
  }

  const hostels = await Hostel.find(hostelFilter).sort({ code: 1 }).lean();
  const hostelIds = hostels.map((h) => new mongoose.Types.ObjectId(h._id));

  const [billedAgg, collectedAgg, expenseAgg, balanceAgg] = await Promise.all([
    Bill.aggregate([
      {
        $match: {
          hostelId: { $in: hostelIds },
          status: { $ne: 'voided' },
          billingMonth: { $gte: fromMonth, $lte: toMonth },
        },
      },
      {
        $group: {
          _id: '$hostelId',
          totalBilledPaise: { $sum: '$totalAmountPaise' },
          billCount: { $sum: 1 },
        },
      },
    ]),
    Payment.aggregate([
      {
        $match: {
          hostelId: { $in: hostelIds },
          status: 'completed',
          paymentDate: { $gte: fromDate, $lte: toDate },
        },
      },
      {
        $group: {
          _id: '$hostelId',
          totalCollectedPaise: { $sum: '$amountPaise' },
          paymentCount: { $sum: 1 },
        },
      },
    ]),
    Expense.aggregate([
      {
        $match: {
          hostelId: { $in: hostelIds },
          status: 'recorded',
          expenseDate: { $gte: fromDate, $lte: toDate },
        },
      },
      {
        $group: {
          _id: '$hostelId',
          totalExpensesPaise: { $sum: '$amountPaise' },
          expenseCount: { $sum: 1 },
        },
      },
    ]),
    StudentProfile.aggregate([
      { $match: { hostelId: { $in: hostelIds } } },
      {
        $group: {
          _id: '$hostelId',
          outstandingDuesPaise: {
            $sum: {
              $cond: [{ $gt: ['$currentBalancePaise', 0] }, '$currentBalancePaise', 0],
            },
          },
          advanceCreditsPaise: {
            $sum: {
              $cond: [
                { $lt: ['$currentBalancePaise', 0] },
                { $abs: '$currentBalancePaise' },
                0,
              ],
            },
          },
          activeStudentCount: {
            $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] },
          },
        },
      },
    ]),
  ]);

  const toMap = (rows) => new Map(rows.map((r) => [String(r._id), r]));
  const billedMap = toMap(billedAgg);
  const collectedMap = toMap(collectedAgg);
  const expenseMap = toMap(expenseAgg);
  const balanceMap = toMap(balanceAgg);

  const byHostel = hostels.map((h) => {
    const id = String(h._id);
    const totalBilledPaise = billedMap.get(id)?.totalBilledPaise || 0;
    const totalCollectedPaise = collectedMap.get(id)?.totalCollectedPaise || 0;
    const totalExpensesPaise = expenseMap.get(id)?.totalExpensesPaise || 0;
    const outstandingDuesPaise = balanceMap.get(id)?.outstandingDuesPaise || 0;
    const advanceCreditsPaise = balanceMap.get(id)?.advanceCreditsPaise || 0;

    return {
      hostelId: h._id,
      hostelCode: h.code,
      hostelName: h.name,
      currency: h.currency,
      activeStudentCount: balanceMap.get(id)?.activeStudentCount || 0,
      billCount: billedMap.get(id)?.billCount || 0,
      paymentCount: collectedMap.get(id)?.paymentCount || 0,
      expenseCount: expenseMap.get(id)?.expenseCount || 0,
      totalBilledPaise,
      totalCollectedPaise,
      totalExpensesPaise,
      netCashflowPaise: totalCollectedPaise - totalExpensesPaise,
      netOperatingSurplusPaise: totalBilledPaise - totalExpensesPaise,
      outstandingDuesPaise,
      advanceCreditsPaise,
    };
  });

  const consolidated = byHostel.reduce(
    (acc, row) => ({
      activeStudentCount: acc.activeStudentCount + row.activeStudentCount,
      totalBilledPaise: acc.totalBilledPaise + row.totalBilledPaise,
      totalCollectedPaise: acc.totalCollectedPaise + row.totalCollectedPaise,
      totalExpensesPaise: acc.totalExpensesPaise + row.totalExpensesPaise,
      netCashflowPaise: acc.netCashflowPaise + row.netCashflowPaise,
      netOperatingSurplusPaise:
        acc.netOperatingSurplusPaise + row.netOperatingSurplusPaise,
      outstandingDuesPaise: acc.outstandingDuesPaise + row.outstandingDuesPaise,
      advanceCreditsPaise: acc.advanceCreditsPaise + row.advanceCreditsPaise,
    }),
    {
      activeStudentCount: 0,
      totalBilledPaise: 0,
      totalCollectedPaise: 0,
      totalExpensesPaise: 0,
      netCashflowPaise: 0,
      netOperatingSurplusPaise: 0,
      outstandingDuesPaise: 0,
      advanceCreditsPaise: 0,
    }
  );

  res.status(200).json({
    success: true,
    data: {
      fromDate,
      toDate,
      fromMonth,
      toMonth,
      consolidated,
      byHostel,
    },
  });
});

export const reconcileLedger = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role === ROLES.CENTRAL_ADMIN) {
    if (req.hostelScope) filter.hostelId = req.hostelScope;
  } else {
    filter.hostelId = req.user.hostelId;
  }

  const students = await StudentProfile.find(filter)
    .select('_id rollNumber hostelId currentBalancePaise')
    .lean();

  const studentIds = students.map((s) => s._id);
  const ledgerAgg = await LedgerEntry.aggregate([
    { $match: { studentId: { $in: studentIds } } },
    { $group: { _id: '$studentId', ledgerBalancePaise: { $sum: '$signedDeltaPaise' } } },
  ]);

  const ledgerMap = new Map(ledgerAgg.map((r) => [String(r._id), r.ledgerBalancePaise]));
  const mismatches = [];

  for (const s of students) {
    const ledgerBalancePaise = ledgerMap.get(String(s._id)) || 0;
    if (s.currentBalancePaise !== ledgerBalancePaise) {
      mismatches.push({
        studentId: s._id,
        rollNumber: s.rollNumber,
        cachedBalancePaise: s.currentBalancePaise,
        ledgerBalancePaise,
        driftPaise: s.currentBalancePaise - ledgerBalancePaise,
      });
    }
  }

  res.status(200).json({
    success: true,
    data: {
      checkedStudents: students.length,
      mismatchCount: mismatches.length,
      balanced: mismatches.length === 0,
      mismatches,
    },
  });
});
