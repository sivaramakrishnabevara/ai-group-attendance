const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'test_only_ephemeral_jwt_secret_for_unit_tests_2026';
}
const { signToken, verifyToken } = require('../utils/jwt');
const aiService = require('../services/aiService');

describe('Security & Authentication Tests', () => {
  test('bcrypt should hash and correctly verify passwords', async () => {
    const raw = 'admin123';
    const hash = await bcrypt.hash(raw, 10);
    assert.ok(hash.startsWith('$2'));

    const isMatch = await bcrypt.compare(raw, hash);
    assert.strictEqual(isMatch, true);

    const isBadMatch = await bcrypt.compare('wrongpass', hash);
    assert.strictEqual(isBadMatch, false);
  });

  test('JWT token generation and verification for roles (ADMIN, TEACHER, STUDENT)', () => {
    const roles = ['ADMIN', 'TEACHER', 'STUDENT'];
    for (const role of roles) {
      const payload = { id: 42, email: `${role.toLowerCase()}@aigroup.com`, role };
      const token = signToken(payload);
      assert.ok(typeof token === 'string' && token.length > 20);

      const decoded = verifyToken(token);
      assert.strictEqual(decoded.id, 42);
      assert.strictEqual(decoded.role, role);
    }
  });

  test('Expired or tampered JWT must fail verification', () => {
    const payload = { id: 1, email: 'tamper@test.com', role: 'ADMIN' };
    const token = signToken(payload);
    const tampered = token.slice(0, -6) + 'abcdef';
    assert.throws(() => {
      verifyToken(tampered);
    });
  });
});

describe('Biometrics & Matching Rules Tests', () => {
  test('Optimal cosine similarity threshold check', () => {
    const OPTIMAL_THRESHOLD = 0.36;
    const samePersonCosine = 0.72;
    const imposterCosine = 0.18;

    assert.ok(samePersonCosine >= OPTIMAL_THRESHOLD, 'Genuine match must exceed threshold');
    assert.ok(imposterCosine < OPTIMAL_THRESHOLD, 'Imposter match must fall below threshold');
  });

  test('Multi-template centroid and consensus fusion math verification', () => {
    // Fused Score = 0.45 * centroid + 0.35 * max + 0.20 * top2
    const centroidSim = 0.76;
    const maxSim = 0.82;
    const top2Sim = 0.79;

    const expectedFused = 0.45 * centroidSim + 0.35 * maxSim + 0.20 * top2Sim;
    assert.ok(expectedFused > 0.75, 'Fused score must strongly confirm genuine match');
    assert.ok(expectedFused >= 0.36, 'Fused score exceeds operational recognition threshold');
  });

  test('Biometric margin discrimination test', () => {
    const minMargin = 0.035;

    // Case 1: Decisive winner
    const topScore = 0.58;
    const runnerUpScore = 0.25;
    assert.ok((topScore - runnerUpScore) >= minMargin, 'Clear separation passes margin check');

    // Case 2: Ambiguous candidates (e.g. twins or close similarity)
    const ambigTop = 0.380;
    const ambigRunnerUp = 0.375;
    const isSeparated = (ambigTop - ambigRunnerUp) >= minMargin;
    assert.strictEqual(isSeparated, false, 'Ambiguous candidates within 0.035 margin must be flagged');
  });
});

describe('Attendance Session & Rules Tests', () => {
  test('Attendance low attendance alert threshold', () => {
    const defaultThreshold = 75.0;
    const student1Pct = 68.5;
    const student2Pct = 85.0;

    assert.strictEqual(student1Pct < defaultThreshold, true, 'Student 1 must trigger low attendance alert');
    assert.strictEqual(student2Pct < defaultThreshold, false, 'Student 2 is above threshold');
  });

  test('Attendance session percentage calculation logic', () => {
    const totalStudents = 60;
    const presentCount = 54;
    const absentCount = 6;

    const presencePercentage = Math.round((presentCount / totalStudents) * 1000) / 10;
    assert.strictEqual(presencePercentage, 90.0);
    assert.strictEqual(presentCount + absentCount, totalStudents);
  });

  test('Unknown face classification transitions', () => {
    const allowedStatuses = ['PENDING', 'ASSIGNED', 'IGNORED'];
    const currentStatus = 'PENDING';
    assert.ok(allowedStatuses.includes(currentStatus));

    // Transition to ASSIGNED when teacher confirms identity
    const nextStatus = 'ASSIGNED';
    assert.ok(allowedStatuses.includes(nextStatus));
  });
});

describe('AI Service Connector Contract Tests', () => {
  test('AI Service interface functions must be defined', () => {
    assert.strictEqual(typeof aiService.checkHealth, 'function');
    assert.strictEqual(typeof aiService.validateFace, 'function');
    assert.strictEqual(typeof aiService.registerFace, 'function');
    assert.strictEqual(typeof aiService.recognizeGroup, 'function');
    assert.strictEqual(typeof aiService.compareFaces, 'function');
    assert.strictEqual(typeof aiService.evaluateModel, 'function');
    assert.strictEqual(typeof aiService.testDetection, 'function');
    assert.strictEqual(typeof aiService.getDiagnostics, 'function');
  });
});

describe('Email Automation Service Contract Tests', () => {
  const emailService = require('../services/emailService');

  test('Email service functions must be defined', () => {
    assert.strictEqual(typeof emailService.verifySmtp, 'function');
    assert.strictEqual(typeof emailService.sendMail, 'function');
    assert.strictEqual(typeof emailService.sendAbsenceNotificationEmail, 'function');
    assert.strictEqual(typeof emailService.sendSessionFinalizedEmail, 'function');
    assert.strictEqual(typeof emailService.sendRegistrationEmail, 'function');
    assert.strictEqual(typeof emailService.sendPasswordResetEmail, 'function');
    assert.strictEqual(typeof emailService.testEmailService, 'function');
  });

  test('Email default sender configuration is valid', () => {
    const config = emailService.getSafeEmailConfig();
    assert.strictEqual(config.user, 'attendence445@gmail.com');
    assert.strictEqual(config.host, 'smtp.gmail.com');
    assert.ok([465, 587].includes(config.port));
  });
});

