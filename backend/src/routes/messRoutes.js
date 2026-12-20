import { Router } from 'express';
import {
  getMessById,
  listMesses,
  updateMess,
} from '../controllers/messController.js';
import {
  authenticate,
  authorize,
  scopeToHostel,
  scopeToMess,
} from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  messIdParamSchema,
  updateMessSchema,
} from '../validators/managementValidators.js';

const router = Router();

router.use(authenticate);

router.get('/', scopeToHostel('query'), listMesses);
router.get(
  '/:messId',
  validate(messIdParamSchema),
  scopeToMess('params'),
  getMessById
);
router.patch(
  '/:messId',
  authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN),
  validate(updateMessSchema),
  scopeToMess('params'),
  updateMess
);

export default router;
