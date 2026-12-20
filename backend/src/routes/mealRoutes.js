import { Router } from 'express';
import {
  getMealSummary,
  getMyMeals,
  listAttendance,
  recordBulkAttendance,
  studentMealOptOut,
} from '../controllers/mealController.js';
import {
  authenticate,
  authorize,
  scopeToHostel,
  scopeToMess,
} from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  listAttendanceSchema,
  mealSummarySchema,
  myMealsQuerySchema,
  recordBulkAttendanceSchema,
  studentOptOutSchema,
} from '../validators/mealValidators.js';

const router = Router();

router.use(authenticate);

// Student self-service routes
router.get('/my', authorize(ROLES.STUDENT), validate(myMealsQuerySchema), getMyMeals);
router.post(
  '/opt-out',
  authorize(ROLES.STUDENT),
  validate(studentOptOutSchema),
  studentMealOptOut
);

// Staff meal operations
router.post(
  '/attendance/bulk',
  authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN, ROLES.MESS_MANAGER),
  validate(recordBulkAttendanceSchema),
  scopeToMess('body'),
  recordBulkAttendance
);

router.get(
  '/attendance',
  authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN, ROLES.MESS_MANAGER),
  validate(listAttendanceSchema),
  scopeToHostel('query'),
  scopeToMess('query'),
  listAttendance
);

router.get(
  '/summary',
  authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN, ROLES.MESS_MANAGER),
  validate(mealSummarySchema),
  scopeToHostel('query'),
  scopeToMess('query'),
  getMealSummary
);

export default router;
