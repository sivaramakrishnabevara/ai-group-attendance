const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/settingsController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { uploadTest } = require('../middleware/uploadMiddleware');

router.get('/', authenticate, settingsController.getSettings);
router.put('/', authenticate, requireRole('ADMIN'), settingsController.updateSettings);

// Diagnostic & Testing Lab Routes (Authorized for ADMIN and TEACHER)
router.get('/diagnostics', authenticate, requireRole('ADMIN', 'TEACHER'), settingsController.runDiagnostics);
router.post('/test-detection', authenticate, requireRole('ADMIN', 'TEACHER'), uploadTest.single('image'), settingsController.testFaceDetection);
router.post(
  '/test-compare',
  authenticate,
  requireRole('ADMIN', 'TEACHER'),
  uploadTest.fields([{ name: 'file1', maxCount: 1 }, { name: 'file2', maxCount: 1 }]),
  settingsController.testCompareFaces
);
router.post('/test-validate-pose', authenticate, requireRole('ADMIN', 'TEACHER'), uploadTest.single('image'), settingsController.testValidatePose);
router.post('/run-benchmark', authenticate, requireRole('ADMIN', 'TEACHER'), settingsController.runBenchmark);
router.post('/run-all-terminals', authenticate, requireRole('ADMIN', 'TEACHER'), settingsController.runAllTerminals);

// Email & SMTP Automation Alert Routes
router.post('/test-email', authenticate, requireRole('ADMIN', 'TEACHER'), settingsController.testEmailAlert);
router.get('/email-status', authenticate, requireRole('ADMIN', 'TEACHER'), settingsController.getEmailStatus);

// Backward Compatibility Routes for Telegram
router.post('/test-telegram', authenticate, requireRole('ADMIN', 'TEACHER'), settingsController.testEmailAlert);
router.get('/telegram-status', authenticate, requireRole('ADMIN', 'TEACHER'), settingsController.getEmailStatus);

module.exports = router;


