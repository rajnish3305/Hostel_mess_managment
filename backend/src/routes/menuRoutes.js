import { Router } from 'express';
import {
  deleteWeeklyMenuSlot,
  getWeeklyMenu,
  upsertWeeklyMenuSlot,
} from '../controllers/menuController.js';
import { authenticate, authorize, scopeToMess } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  listWeeklyMenuSchema,
  menuIdParamSchema,
  upsertWeeklyMenuSlotSchema,
} from '../validators/mealValidators.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(listWeeklyMenuSchema), scopeToMess('query'), getWeeklyMenu);

router.put(
  '/slot',
  authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN, ROLES.MESS_MANAGER),
  validate(upsertWeeklyMenuSlotSchema),
  scopeToMess('body'),
  upsertWeeklyMenuSlot
);

router.delete(
  '/:menuId',
  authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN, ROLES.MESS_MANAGER),
  validate(menuIdParamSchema),
  deleteWeeklyMenuSlot
);

export default router;
