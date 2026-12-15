const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });

const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');
const { authenticate } = require('./middleware/authMiddleware');
const db = require('./config/db');

// Route imports
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const studentRoutes = require('./routes/studentRoutes');
const teacherRoutes = require('./routes/teacherRoutes');
const classRoutes = require('./routes/classRoutes');
const subjectRoutes = require('./routes/subjectRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const unknownFaceRoutes = require('./routes/unknownFaceRoutes');
const reportRoutes = require('./routes/reportRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const settingsRoutes = require('./routes/settingsRoutes');
const auditLogRoutes = require('./routes/auditLogRoutes');
const healthRoutes = require('./routes/healthRoutes');

const app = express();
app.set('trust proxy', 1);

// Security and middleware
app.use(helmet({
  crossOriginResourcePolicy: false,
  crossOriginEmbedderPolicy: false
}));

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Protected static file hosting for student photographs, attendance snapshots & biometric uploads
const uploadsRoot = path.resolve(__dirname, 'uploads');
app.use('/uploads', authenticate, async (req, res, next) => {
  try {
    const requestedPath = decodeURIComponent(req.path || '');
    const resolvedPath = path.resolve(uploadsRoot, '.' + requestedPath);

    // Prevent directory traversal outside uploadsRoot
    if (!resolvedPath.startsWith(uploadsRoot + path.sep) && resolvedPath !== uploadsRoot) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (req.user.role === 'ADMIN' || req.user.role === 'TEACHER') {
      return express.static(uploadsRoot)(req, res, next);
    }

    if (req.user.role === 'STUDENT') {
      const normalizedRel = '/uploads' + requestedPath.replace(/\\/g, '/');
      const [owned] = await db.query(
        `SELECT fe.id
         FROM face_embeddings fe
         JOIN students s ON fe.student_id = s.id
         WHERE s.user_id = ? AND fe.image_path = ?
         LIMIT 1`,
        [req.user.id, normalizedRel]
      );
      if (owned.length > 0 || req.user.profile_image === normalizedRel) {
        return express.static(uploadsRoot)(req, res, next);
      }
    }

    return res.status(403).json({
      success: false,
      message: 'Access denied. Insufficient permissions to view this biometric resource.'
    });
  } catch (err) {
    next(err);
  }
});

// API Routes
app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/teachers', teacherRoutes);
app.use('/api/classes', classRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/unknown-faces', unknownFaceRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/audit-logs', auditLogRoutes);

// Root route
app.get('/', (req, res) => {
  res.json({
    name: 'AI Group Attendance Management System Backend API',
    status: 'ACTIVE',
    version: '1.0.0',
    documentation: '/api/health'
  });
});

// Centralized error handling
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
