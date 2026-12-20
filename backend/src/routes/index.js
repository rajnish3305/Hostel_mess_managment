import { Router } from 'express';
import authRoutes from './authRoutes.js';
import billingRoutes from './billingRoutes.js';
import expenseRoutes from './expenseRoutes.js';
import financeRoutes from './financeRoutes.js';
import healthRoutes from './healthRoutes.js';
import hostelRoutes from './hostelRoutes.js';
import inventoryRoutes from './inventoryRoutes.js';
import mealRoutes from './mealRoutes.js';
import menuRoutes from './menuRoutes.js';
import messRoutes from './messRoutes.js';
import paymentRoutes from './paymentRoutes.js';
import studentRoutes from './studentRoutes.js';
import userRoutes from './userRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/hostels', hostelRoutes);
router.use('/messes', messRoutes);
router.use('/users', userRoutes);
router.use('/students', studentRoutes);
router.use('/menus', menuRoutes);
router.use('/meals', mealRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/expenses', expenseRoutes);
router.use('/billing', billingRoutes);
router.use('/payments', paymentRoutes);
router.use('/finance', financeRoutes);

export default router;
