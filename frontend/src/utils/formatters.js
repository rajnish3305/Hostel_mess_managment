export const formatCurrencyFromPaise = (paise = 0, currency = 'INR') => {
  const safeValue = Number.isFinite(Number(paise)) ? Number(paise) / 100 : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(safeValue);
};

export const ROLE_LABELS = {
  central_admin: 'Central Admin',
  hostel_admin: 'Hostel Admin',
  mess_manager: 'Mess Manager',
  student: 'Student',
};

export const formatRoleLabel = (role) => ROLE_LABELS[role] || role || 'User';

export const getTodayISO = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const getCurrentMonthRange = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const lastDay = new Date(y, now.getMonth() + 1, 0).getDate();
  return {
    billingMonth: `${y}-${m}`,
    fromDate: `${y}-${m}-01`,
    toDate: `${y}-${m}-${String(lastDay).padStart(2, '0')}`,
  };
};

export const getErrorMessage = (error, fallback = 'Something went wrong') => {
  const data = error?.response?.data;
  if (Array.isArray(data?.details) && data.details.length > 0) {
    const first = data.details[0];
    return `${data.message || 'Validation failed'}: ${first.field ? `${first.field} — ` : ''}${first.message}`;
  }
  return data?.message || error?.message || fallback;
};

export const rupeesToPaise = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
};

export const paiseToRupeesInput = (paise = 0) => {
  const num = Number(paise);
  if (!Number.isFinite(num)) return '0';
  return (num / 100).toFixed(2).replace(/\.00$/, '');
};
