export const ROLES = Object.freeze({
  CENTRAL_ADMIN: 'central_admin',
  HOSTEL_ADMIN: 'hostel_admin',
  MESS_MANAGER: 'mess_manager',
  STUDENT: 'student',
});

export const ROLE_VALUES = Object.freeze(Object.values(ROLES));

export const HOSTEL_TYPES = Object.freeze(['boys', 'girls', 'coed']);

export const STUDENT_STATUSES = Object.freeze([
  'active',
  'inactive',
  'graduated',
  'transferred',
]);

export const DIETARY_PREFERENCES = Object.freeze([
  'veg',
  'non_veg',
  'jain',
  'vegan',
]);

export const DAYS_OF_WEEK = Object.freeze([
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
]);

export const MEAL_TYPES = Object.freeze([
  'breakfast',
  'lunch',
  'snacks',
  'dinner',
]);

export const MEAL_ATTENDANCE_STATUSES = Object.freeze([
  'present',
  'absent',
  'opted_out',
]);

export const INVENTORY_CATEGORIES = Object.freeze([
  'grains',
  'vegetables',
  'dairy',
  'spices',
  'oil_fats',
  'pulses',
  'beverages',
  'fuel_gas',
  'cleaning',
  'other',
]);

export const INVENTORY_UNITS = Object.freeze([
  'kg',
  'g',
  'l',
  'ml',
  'pcs',
  'pack',
  'cylinder',
  'box',
]);

export const STOCK_MOVEMENT_TYPES = Object.freeze([
  'stock_in',
  'stock_out',
  'wastage',
  'adjustment',
]);

export const EXPENSE_CATEGORIES = Object.freeze([
  'groceries',
  'vegetables',
  'dairy',
  'fuel_gas',
  'utilities',
  'salaries',
  'maintenance',
  'equipment',
  'cleaning',
  'other',
]);

export const PAYMENT_METHODS = Object.freeze([
  'cash',
  'upi',
  'bank_transfer',
  'card',
  'cheque',
]);
