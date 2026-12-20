import { Router } from 'express';
import {
  createInventoryItem,
  listInventory,
  listStockMovements,
  recordStockMovement,
  updateInventoryItem,
} from '../controllers/inventoryController.js';
import {
  authenticate,
  authorize,
  scopeToHostel,
  scopeToMess,
} from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  createInventoryItemSchema,
  listInventorySchema,
  listStockMovementsSchema,
  recordStockMovementSchema,
  updateInventoryItemSchema,
} from '../validators/inventoryExpenseValidators.js';

const router = Router();

router.use(authenticate);
router.use(authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN, ROLES.MESS_MANAGER));

router.get(
  '/',
  validate(listInventorySchema),
  scopeToHostel('query'),
  scopeToMess('query'),
  listInventory
);

router.post(
  '/',
  validate(createInventoryItemSchema),
  scopeToMess('body'),
  createInventoryItem
);

router.get(
  '/movements',
  validate(listStockMovementsSchema),
  scopeToHostel('query'),
  scopeToMess('query'),
  listStockMovements
);

router.patch(
  '/:itemId',
  validate(updateInventoryItemSchema),
  updateInventoryItem
);

router.post(
  '/:itemId/movements',
  validate(recordStockMovementSchema),
  recordStockMovement
);

export default router;
