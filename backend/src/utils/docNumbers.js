import crypto from 'crypto';

export const generateBillNumber = (hostelCode, billingMonth, rollNumber) => {
  const ym = billingMonth.replace('-', '');
  const cleanRoll = String(rollNumber).replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 12);
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `BL-${hostelCode}-${ym}-${cleanRoll}-${suffix}`;
};

export const generateReceiptNumber = (hostelCode, paymentDate) => {
  const ymd = paymentDate.replace(/-/g, '');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `RCP-${hostelCode}-${ymd}-${suffix}`;
};
