import mongoose from 'mongoose';
import { LedgerEntry, StudentProfile } from '../models/index.js';

/**
 * Computes the student's authoritative balance directly from immutable LedgerEntry rows.
 * Positive = outstanding dues owed by student; negative = advance credit.
 */
export const computeStudentLedgerBalancePaise = async (studentId) => {
  const result = await LedgerEntry.aggregate([
    { $match: { studentId: new mongoose.Types.ObjectId(studentId) } },
    { $group: { _id: null, balancePaise: { $sum: '$signedDeltaPaise' } } },
  ]);
  return result[0]?.balancePaise || 0;
};

/**
 * Appends an immutable LedgerEntry and synchronizes StudentProfile.currentBalancePaise
 * from the authoritative ledger sum so balances never drift.
 */
export const postLedgerEntryAndSyncBalance = async ({
  hostelId,
  messId,
  studentId,
  userId,
  entryType,
  direction,
  amountPaise,
  referenceType,
  referenceId = null,
  entryDate,
  description,
  recordedBy,
}) => {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    throw new Error('Ledger amountPaise must be a positive integer');
  }

  const currentBalance = await computeStudentLedgerBalancePaise(studentId);
  const signedDeltaPaise = direction === 'debit' ? amountPaise : -amountPaise;
  const balanceAfterPaise = currentBalance + signedDeltaPaise;

  const entry = await LedgerEntry.create({
    hostelId,
    messId,
    studentId,
    userId,
    entryType,
    direction,
    amountPaise,
    signedDeltaPaise,
    balanceAfterPaise,
    referenceType,
    referenceId,
    entryDate,
    description,
    recordedBy,
  });

  await StudentProfile.findByIdAndUpdate(studentId, {
    $set: { currentBalancePaise: balanceAfterPaise },
  });

  return entry;
};
