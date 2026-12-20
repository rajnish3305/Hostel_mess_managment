import { Router } from 'express';
import {
  createHostel,
  getHostelById,
  listHostels,
  updateHostel,
} from '../controllers/hostelController.js';
import { authenticate, authorize, scopeToHostel } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  createHostelWithMessSchema,
  hostelIdParamSchema,
  updateHostelSchema,
} from '../validators/managementValidators.js';

const router = Router();

router.use(authenticate);

router.get('/', listHostels);
router.post(
  '/',
  authorize(ROLES.CENTRAL_ADMIN),
  validate(createHostelWithMessSchema),
  createHostel
);
router.get(
  '/:hostelId',
  validate(hostelIdParamSchema),
  scopeToHostel('params'),
  getHostelById
);
router.patch(
  '/:hostelId',
  authorize(ROLES.CENTRAL_ADMIN),
  validate(updateHostelSchema),
  updateHostel
);

export default router;
