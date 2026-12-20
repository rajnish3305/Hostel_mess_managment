import { Bill, Hostel, Payment, StudentProfile } from '../models/index.js';
import { computeAnnualPlanSummary } from '../utils/annualPlan.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAuditEvent } from '../utils/audit.js';
import { ROLES } from '../utils/constants.js';
import { getTodayDateString } from '../utils/dates.js';
import { generateReceiptNumber } from '../utils/docNumbers.js';
import { postLedgerEntryAndSyncBalance } from '../utils/ledgerService.js';

export const recordPayment = asyncHandler(async (req, res) => {
  const {
    studentId,
    billId,
    amountPaise,
    paymentDate,
    paymentMethod,
    transactionReference,
    notes,
  } = req.body;

  const student = await StudentProfile.findById(studentId);
  if (!student) throw new ApiError(404, 'Student not found');

  if (
    req.user.role === ROLES.HOSTEL_ADMIN &&
    String(student.hostelId) !== String(req.user.hostelId)
  ) {
    throw new ApiError(403, 'Access denied: student belongs to another hostel');
  }

  let linkedBill = null;
  if (billId) {
    linkedBill = await Bill.findById(billId);
    if (!linkedBill) throw new ApiError(404, 'Bill not found');
    if (String(linkedBill.studentId) !== String(student._id)) {
      throw new ApiError(400, 'Selected bill does not belong to this student');
    }
    if (linkedBill.status === 'voided') {
      throw new ApiError(409, 'Cannot record payment against a voided bill');
    }
    const remaining = linkedBill.totalAmountPaise - linkedBill.paidAmountPaise;
    if (amountPaise > remaining) {
      throw new ApiError(
        409,
        `Payment (${amountPaise} paise) exceeds remaining bill balance (${remaining} paise)`
      );
    }
  }

  const hostel = await Hostel.findById(student.hostelId).select('code');
  const receiptNumber = generateReceiptNumber(hostel.code, paymentDate);

  const payment = await Payment.create({
    receiptNumber,
    hostelId: student.hostelId,
    messId: student.messId,
    studentId: student._id,
    userId: student.userId,
    billId: linkedBill ? linkedBill._id : null,
    amountPaise,
    paymentDate,
    paymentMethod,
    transactionReference,
    notes,
    status: 'completed',
    recordedBy: req.user._id,
  });

  if (linkedBill) {
    linkedBill.paidAmountPaise += amountPaise;
    linkedBill.status =
      linkedBill.paidAmountPaise >= linkedBill.totalAmountPaise
        ? 'paid'
        : 'partial';
    await linkedBill.save();
  }

  const ledgerEntry = await postLedgerEntryAndSyncBalance({
    hostelId: student.hostelId,
    messId: student.messId,
    studentId: student._id,
    userId: student.userId,
    entryType: 'payment',
    direction: 'credit',
    amountPaise,
    referenceType: 'Payment',
    referenceId: payment._id,
    entryDate: paymentDate,
    description: linkedBill
      ? `Payment ${receiptNumber} against ${linkedBill.billNumber} (${paymentMethod})`
      : `Advance/on-account payment ${receiptNumber} (${paymentMethod})`,
    recordedBy: req.user._id,
  });

  await logAuditEvent({
    req,
    action: 'PAYMENT_RECORDED',
    entityType: 'Payment',
    entityId: payment._id,
    hostelId: student.hostelId,
    messId: student.messId,
    summary: `Recorded payment ${receiptNumber} (${amountPaise} paise) from ${student.rollNumber}`,
    metadata: { paymentMethod, billId: linkedBill?._id || null, amountPaise },
  });

  res.status(201).json({
    success: true,
    message: 'Payment recorded successfully',
    data: {
      payment,
      updatedBalancePaise: ledgerEntry.balanceAfterPaise,
      ...(linkedBill ? { bill: linkedBill } : {}),
    },
  });
});

export const reversePayment = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const payment = await Payment.findById(req.params.paymentId);
  if (!payment) throw new ApiError(404, 'Payment not found');

  if (
    req.user.role === ROLES.HOSTEL_ADMIN &&
    String(payment.hostelId) !== String(req.user.hostelId)
  ) {
    throw new ApiError(403, 'Access denied: payment belongs to another hostel');
  }

  if (payment.status === 'reversed') {
    throw new ApiError(409, 'Payment is already reversed');
  }

  payment.status = 'reversed';
  payment.reversalReason = reason;
  payment.reversedBy = req.user._id;
  payment.reversedAt = new Date();
  await payment.save();

  let updatedBill = null;
  if (payment.billId) {
    updatedBill = await Bill.findById(payment.billId);
    if (updatedBill && updatedBill.status !== 'voided') {
      updatedBill.paidAmountPaise = Math.max(
        0,
        updatedBill.paidAmountPaise - payment.amountPaise
      );
      if (updatedBill.paidAmountPaise === 0) {
        updatedBill.status = 'unpaid';
      } else if (updatedBill.paidAmountPaise < updatedBill.totalAmountPaise) {
        updatedBill.status = 'partial';
      } else {
        updatedBill.status = 'paid';
      }
      await updatedBill.save();
    }
  }

  const ledgerEntry = await postLedgerEntryAndSyncBalance({
    hostelId: payment.hostelId,
    messId: payment.messId,
    studentId: payment.studentId,
    userId: payment.userId,
    entryType: 'payment_reversal',
    direction: 'debit',
    amountPaise: payment.amountPaise,
    referenceType: 'Payment',
    referenceId: payment._id,
    entryDate: getTodayDateString(),
    description: `Reversed payment ${payment.receiptNumber}: ${reason}`,
    recordedBy: req.user._id,
  });

  await logAuditEvent({
    req,
    action: 'PAYMENT_REVERSED',
    entityType: 'Payment',
    entityId: payment._id,
    hostelId: payment.hostelId,
    messId: payment.messId,
    summary: `Reversed payment ${payment.receiptNumber} (${payment.amountPaise} paise)`,
    metadata: { reason, amountPaise: payment.amountPaise },
  });

  res.status(200).json({
    success: true,
    message: 'Payment reversed successfully',
    data: {
      payment,
      updatedBalancePaise: ledgerEntry.balanceAfterPaise,
      ...(updatedBill ? { bill: updatedBill } : {}),
    },
  });
});

export const getMyPayments = asyncHandler(async (req, res) => {
  const student = await StudentProfile.findOne({ userId: req.user._id });
  if (!student) throw new ApiError(404, 'Student profile not found');

  const [payments, annualPlanSummary] = await Promise.all([
    Payment.find({ studentId: student._id })
      .populate('billId', 'billNumber billingMonth description billingMode')
      .sort({ paymentDate: -1, createdAt: -1 }),
    computeAnnualPlanSummary(student),
  ]);

  res.status(200).json({
    success: true,
    count: payments.length,
    data: payments,
    annualPlanSummary,
  });
});

export const listPayments = asyncHandler(async (req, res) => {
  const { studentId, billId, status, fromDate, toDate, page, limit } = req.query;
  const filter = {};

  if (req.user.role === ROLES.CENTRAL_ADMIN) {
    if (req.hostelScope) filter.hostelId = req.hostelScope;
    if (req.messScope) filter.messId = req.messScope;
  } else {
    filter.hostelId = req.user.hostelId;
    if (req.messScope) filter.messId = req.messScope;
  }

  if (studentId) filter.studentId = studentId;
  if (billId) filter.billId = billId;
  if (status) filter.status = status;
  if (fromDate || toDate) {
    filter.paymentDate = {};
    if (fromDate) filter.paymentDate.$gte = fromDate;
    if (toDate) filter.paymentDate.$lte = toDate;
  }

  const skip = (page - 1) * limit;
  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate('studentId', 'rollNumber roomNumber')
      .populate('userId', 'fullName email')
      .populate('billId', 'billNumber billingMonth')
      .populate('recordedBy', 'fullName role')
      .sort({ paymentDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Payment.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: payments,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  });
});
