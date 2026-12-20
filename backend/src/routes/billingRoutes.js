import { Router } from 'express';
import {
  createBill,
  generateMonthlyBills,
  getMyBills,
  listBills,
  voidBill,
} from '../controllers/billingController.js';
import {
  authenticate,
  authorize,
  scopeToHostel,
  scopeToMess,
} from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  createBillSchema,
  generateMonthlyBillsSchema,
  listBillsSchema,
  voidBillSchema,
} from '../validators/financeValidators.js';

const router = Router();

router.use(authenticate);

router.get('/my', authorize(ROLES.STUDENT), getMyBills);

router.use(authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN));

router.get(
  '/',
  validate(listBillsSchema),
  scopeToHostel('query'),
  scopeToMess('query'),
  listBills
);

router.post(
  '/generate-monthly',
  validate(generateMonthlyBillsSchema),
  scopeToMess('body'),
  generateMonthlyBills
);

router.post('/', validate(createBillSchema), createBill);

router.post('/:billId/void', validate(voidBillSchema), voidBill);

export default router;
