import { Router } from 'express';
import {
  getMyPayments,
  listPayments,
  recordPayment,
  reversePayment,
} from '../controllers/paymentController.js';
import {
  authenticate,
  authorize,
  scopeToHostel,
  scopeToMess,
} from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  listPaymentsSchema,
  recordPaymentSchema,
  reversePaymentSchema,
} from '../validators/financeValidators.js';

const router = Router();

router.use(authenticate);

router.get('/my', authorize(ROLES.STUDENT), getMyPayments);

router.use(authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN));

router.get(
  '/',
  validate(listPaymentsSchema),
  scopeToHostel('query'),
  scopeToMess('query'),
  listPayments
);

router.post('/', validate(recordPaymentSchema), recordPayment);

router.post(
  '/:paymentId/reverse',
  validate(reversePaymentSchema),
  reversePayment
);

export default router;
