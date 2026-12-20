import { Router } from 'express';
import {
  createManualAdjustment,
  getFinancialSummaryReport,
  getMyLedger,
  getOutstandingDues,
  getStudentLedger,
  reconcileLedger,
} from '../controllers/financeController.js';
import {
  authenticate,
  authorize,
  scopeToHostel,
  scopeToMess,
} from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  adjustmentSchema,
  duesQuerySchema,
  financeReportSchema,
  ledgerQuerySchema,
  studentLedgerParamsSchema,
} from '../validators/financeValidators.js';

const router = Router();

router.use(authenticate);

// Student self-service ledger
router.get('/my-ledger', authorize(ROLES.STUDENT), validate(ledgerQuerySchema), getMyLedger);

// Student ledger (self OR central/hostel admin scoped)
router.get(
  '/students/:studentId/ledger',
  authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN, ROLES.STUDENT),
  validate(studentLedgerParamsSchema),
  getStudentLedger
);

// Admin financial operations
router.use(authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN));

router.post('/adjustments', validate(adjustmentSchema), createManualAdjustment);

router.get(
  '/dues',
  validate(duesQuerySchema),
  scopeToHostel('query'),
  scopeToMess('query'),
  getOutstandingDues
);

router.get(
  '/reports/summary',
  validate(financeReportSchema),
  scopeToHostel('query'),
  getFinancialSummaryReport
);

router.get('/reconcile', scopeToHostel('query'), reconcileLedger);

export default router;
