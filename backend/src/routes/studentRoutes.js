import { Router } from 'express';
import {
  createStudent,
  getMyStudentProfile,
  getStudentById,
  listStudents,
  transferStudent,
  updateStudent,
} from '../controllers/studentController.js';
import {
  authenticate,
  authorize,
  scopeToHostel,
  scopeToMess,
} from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  createStudentSchema,
  listStudentsSchema,
  studentIdParamSchema,
  transferStudentSchema,
  updateStudentSchema,
} from '../validators/managementValidators.js';

const router = Router();

router.use(authenticate);

router.get('/me', authorize(ROLES.STUDENT), getMyStudentProfile);

router.get(
  '/',
  authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN, ROLES.MESS_MANAGER),
  validate(listStudentsSchema),
  scopeToHostel('query'),
  scopeToMess('query'),
  listStudents
);

router.post(
  '/',
  authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN),
  validate(createStudentSchema),
  scopeToHostel('body'),
  createStudent
);

router.get(
  '/:studentId',
  validate(studentIdParamSchema),
  getStudentById
);

router.patch(
  '/:studentId',
  authorize(ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN),
  validate(updateStudentSchema),
  updateStudent
);

router.post(
  '/:studentId/transfer',
  authorize(ROLES.CENTRAL_ADMIN),
  validate(transferStudentSchema),
  transferStudent
);

export default router;
