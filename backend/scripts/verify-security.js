const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const failures = [];

// 1. Verify JWT_SECRET is set and no hardcoded fallback exists in utils/jwt.js
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 16) {
  failures.push('JWT_SECRET is missing or shorter than 16 characters in backend/.env');
}
const jwtSrc = fs.readFileSync(path.join(__dirname, '../utils/jwt.js'), 'utf8');
if (jwtSrc.includes('fallback_secret_key')) {
  failures.push('Hardcoded JWT secret fallback found in backend/utils/jwt.js');
}

// 2. Verify no universal password bypass in authController.js
const authCtrlSrc = fs.readFileSync(path.join(__dirname, '../controllers/authController.js'), 'utf8');
if (authCtrlSrc.includes("password === '1234'") || authCtrlSrc.includes("currentPassword === '1234'")) {
  failures.push('Universal password bypass found in backend/controllers/authController.js');
}

// 3. Verify /uploads is protected with authenticate in app.js
const appSrc = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
if (!appSrc.includes("app.use('/uploads', authenticate")) {
  failures.push('/uploads is not protected with authenticate middleware in backend/app.js');
}

// 4. Verify login rate limiting in authRoutes.js
const authRoutesSrc = fs.readFileSync(path.join(__dirname, '../routes/authRoutes.js'), 'utf8');
if (!authRoutesSrc.includes('rateLimit') || !authRoutesSrc.includes('loginLimiter')) {
  failures.push('Login rate limiting is missing in backend/routes/authRoutes.js');
}

// 5. Verify no hardcoded DB password fallback in config/db.js
const dbSrc = fs.readFileSync(path.join(__dirname, '../config/db.js'), 'utf8');
if (dbSrc.includes('Sivaa@2004')) {
  failures.push('Hardcoded database password found in backend/config/db.js');
}

// 6. Verify attendance session records require ADMIN or TEACHER role
const attRoutesSrc = fs.readFileSync(path.join(__dirname, '../routes/attendanceRoutes.js'), 'utf8');
if (!attRoutesSrc.includes("router.get('/sessions', authenticate, requireRole('ADMIN', 'TEACHER')")) {
  failures.push('Attendance session routes are missing ADMIN/TEACHER role authorization');
}

// 7. Verify AI Service remains local/private
const aiUrl = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';
if (!aiUrl.includes('127.0.0.1') && !aiUrl.includes('localhost')) {
  failures.push('AI_SERVICE_URL is not bound to localhost/127.0.0.1');
}

if (failures.length > 0) {
  console.error('[SECURITY_CHECK_FAILED]');
  for (const f of failures) {
    console.error(' - ' + f);
  }
  process.exit(1);
}

console.log('[SECURITY_CHECK_PASSED] All backend security checks verified.');
process.exit(0);
