import { Router } from 'express';
import {
  createStaff,
  listUsers,
  updateStaffStatus,
} from '../controllers/userController.js';
import { authenticate, authorize, scopeToHostel } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  createStaffSchema,
  listUsersSchema,
  updateStaffStatusSchema,
} from '../validators/managementValidators.js';

const router = Router();

router.use(authenticate);
router.use(authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN));

router.get('/', validate(listUsersSchema), scopeToHostel('query'), listUsers);
router.post('/', validate(createStaffSchema), scopeToHostel('body'), createStaff);
router.patch(
  '/:userId/status',
  validate(updateStaffStatusSchema),
  updateStaffStatus
);

export default router;
