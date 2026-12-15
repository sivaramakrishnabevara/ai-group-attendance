const express = require('express');
const router = express.Router();
const studentController = require('../controllers/studentController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { uploadStudentFace } = require('../middleware/uploadMiddleware');

// Student self-service
router.get('/dashboard', authenticate, requireRole('STUDENT', 'ADMIN', 'TEACHER'), studentController.getStudentDashboard);

// Face registration endpoints (accessible to the student themselves, teacher, or admin)
router.post(
  '/:id/register-face',
  authenticate,
  requireRole('ADMIN', 'TEACHER', 'STUDENT'),
  uploadStudentFace.single('image'),
  studentController.registerFaceStep
);

router.get(
  '/:id/face-status',
  authenticate,
  requireRole('ADMIN', 'STUDENT', 'TEACHER'),
  studentController.getFaceRegistrationStatus
);

// Admin & Teacher student management (Delete restricted strictly to ADMIN)
router.get('/', authenticate, requireRole('ADMIN', 'TEACHER'), studentController.getAllStudents);
router.get('/:id', authenticate, requireRole('ADMIN', 'TEACHER', 'STUDENT'), studentController.getStudentById);
router.post('/', authenticate, requireRole('ADMIN', 'TEACHER'), studentController.createStudent);
router.put('/:id', authenticate, requireRole('ADMIN', 'TEACHER'), studentController.updateStudent);
router.delete('/:id', authenticate, requireRole('ADMIN'), studentController.deactivateStudent);

module.exports = router;
