import { Router } from 'express';
import {
  createExpense,
  getExpenseSummary,
  listExpenses,
  voidExpense,
} from '../controllers/expenseController.js';
import {
  authenticate,
  authorize,
  scopeToHostel,
  scopeToMess,
} from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  createExpenseSchema,
  expenseSummarySchema,
  listExpensesSchema,
  voidExpenseSchema,
} from '../validators/inventoryExpenseValidators.js';

const router = Router();

router.use(authenticate);
router.use(authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN, ROLES.MESS_MANAGER));

router.get(
  '/summary',
  validate(expenseSummarySchema),
  scopeToHostel('query'),
  scopeToMess('query'),
  getExpenseSummary
);

router.get(
  '/',
  validate(listExpensesSchema),
  scopeToHostel('query'),
  scopeToMess('query'),
  listExpenses
);

router.post(
  '/',
  validate(createExpenseSchema),
  scopeToMess('body'),
  createExpense
);

router.post(
  '/:expenseId/void',
  authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN),
  validate(voidExpenseSchema),
  voidExpense
);

export default router;
