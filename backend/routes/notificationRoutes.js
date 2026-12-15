const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const { authenticate } = require('../middleware/authMiddleware');

router.get('/', authenticate, notificationController.getMyNotifications);

// Place /read-all before /:id routes
router.put('/read-all', authenticate, notificationController.markAllAsRead);
router.patch('/read-all', authenticate, notificationController.markAllAsRead);
router.post('/read-all', authenticate, notificationController.markAllAsRead);

router.put('/:id/read', authenticate, notificationController.markAsRead);
router.patch('/:id/read', authenticate, notificationController.markAsRead);
router.put('/:id', authenticate, notificationController.markAsRead);
router.patch('/:id', authenticate, notificationController.markAsRead);

module.exports = router;
