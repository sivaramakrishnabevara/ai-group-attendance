const db = require('../config/db');

/**
 * Replace many-to-many junction mappings inside a DB transaction/connection.
 */
async function replaceJunctionMappings(connection, tableName, ownerColumn, targetColumn, ownerId, targetIds) {
  await connection.query(`DELETE FROM ${tableName} WHERE ${ownerColumn} = ?`, [ownerId]);
  const uniqueIds = [...new Set((targetIds || []).map((v) => Number(v)).filter((v) => Number.isInteger(v) && v > 0))];
  for (const targetId of uniqueIds) {
    await connection.query(
      `INSERT INTO ${tableName} (${ownerColumn}, ${targetColumn}, created_at) VALUES (?, ?, NOW())`,
      [ownerId, targetId]
    );
  }
  return uniqueIds;
}

/**
 * Resolve teacher record ID for a user ID.
 */
async function getTeacherIdByUserId(userId) {
  const [rows] = await db.query('SELECT id FROM teachers WHERE user_id = ? LIMIT 1', [userId]);
  return rows.length > 0 ? rows[0].id : null;
}

/**
 * Get all active class IDs accessible to a teacher:
 *  - Directly assigned via teacher_classes (class teacher)
 *  - Linked via class_subjects matching teacher_subjects (subject teacher)
 *  - Linked via students in the class whose student_subjects match teacher_subjects
 */
async function getTeacherAccessibleClassIds(userId) {
  const teacherId = await getTeacherIdByUserId(userId);
  if (!teacherId) return { teacherId: null, classIds: [] };

  const [rows] = await db.query(
    `SELECT DISTINCT c.id AS class_id
     FROM classes c
     WHERE c.is_active = TRUE
       AND (
         c.id IN (SELECT tc.class_id FROM teacher_classes tc WHERE tc.teacher_id = ?)
         OR c.id IN (
           SELECT cs.class_id
           FROM class_subjects cs
           JOIN teacher_subjects ts ON cs.subject_id = ts.subject_id
           WHERE ts.teacher_id = ?
         )
         OR c.id IN (
           SELECT s.class_id
           FROM students s
           JOIN student_subjects ss ON s.id = ss.student_id
           JOIN teacher_subjects ts ON ss.subject_id = ts.subject_id
           WHERE ts.teacher_id = ? AND s.is_active = TRUE
         )
         OR c.id IN (
           SELECT cls.class_id
           FROM class_students cls
           JOIN students s ON cls.student_id = s.id
           JOIN student_subjects ss ON s.id = ss.student_id
           JOIN teacher_subjects ts ON ss.subject_id = ts.subject_id
           WHERE ts.teacher_id = ? AND cls.is_active = TRUE AND s.is_active = TRUE
         )
       )`,
    [teacherId, teacherId, teacherId, teacherId]
  );

  return { teacherId, classIds: rows.map((r) => Number(r.class_id)) };
}

/**
 * Get all active subject IDs accessible to a teacher:
 *  - Directly assigned via teacher_subjects
 *  - Mapped to a class the teacher is assigned to via class_subjects
 */
async function getTeacherAccessibleSubjectIds(userId) {
  const teacherId = await getTeacherIdByUserId(userId);
  if (!teacherId) return { teacherId: null, subjectIds: [] };

  const [rows] = await db.query(
    `SELECT DISTINCT sub.id AS subject_id
     FROM subjects sub
     WHERE sub.is_active = TRUE
       AND (
         sub.id IN (SELECT ts.subject_id FROM teacher_subjects ts WHERE ts.teacher_id = ?)
         OR sub.id IN (
           SELECT cs.subject_id
           FROM class_subjects cs
           JOIN teacher_classes tc ON cs.class_id = tc.class_id
           WHERE tc.teacher_id = ?
         )
         OR sub.id IN (
           SELECT ss.subject_id
           FROM student_subjects ss
           JOIN students s ON ss.student_id = s.id
           LEFT JOIN class_students cls ON s.id = cls.student_id AND cls.is_active = TRUE
           JOIN teacher_classes tc ON (tc.class_id = s.class_id OR tc.class_id = cls.class_id)
           WHERE tc.teacher_id = ? AND s.is_active = TRUE
         )
       )`,
    [teacherId, teacherId, teacherId]
  );

  return { teacherId, subjectIds: rows.map((r) => Number(r.subject_id)) };
}

/**
 * Verify whether a teacher is authorized to initiate/take attendance for (classId, subjectId).
 * Allowed if:
 *  - Class Teacher (teacher_classes) AND (Subject is assigned to teacher OR mapped to class via class_subjects/student_subjects)
 *  - Subject Teacher (teacher_subjects) AND (Class is mapped to that subject via class_subjects OR has students enrolled in that subject)
 */
async function canTeacherTakeAttendance(userId, classId, subjectId) {
  const teacherId = await getTeacherIdByUserId(userId);
  if (!teacherId) return { allowed: false, teacherId: null };

  const [[isClassTeacher]] = await db.query(
    'SELECT id FROM teacher_classes WHERE teacher_id = ? AND class_id = ? LIMIT 1',
    [teacherId, classId]
  );
  const [[isSubjectTeacher]] = await db.query(
    'SELECT id FROM teacher_subjects WHERE teacher_id = ? AND subject_id = ? LIMIT 1',
    [teacherId, subjectId]
  );
  const [[classHasSubject]] = await db.query(
    'SELECT id FROM class_subjects WHERE class_id = ? AND subject_id = ? LIMIT 1',
    [classId, subjectId]
  );
  const [[studentHasSubject]] = await db.query(
    `SELECT ss.id
     FROM student_subjects ss
     JOIN students s ON ss.student_id = s.id
     LEFT JOIN class_students cs ON s.id = cs.student_id AND cs.is_active = TRUE
     WHERE ss.subject_id = ? AND s.is_active = TRUE
       AND (s.class_id = ? OR cs.class_id = ?)
     LIMIT 1`,
    [subjectId, classId, classId]
  );

  const allowed =
    Boolean(isClassTeacher && isSubjectTeacher) ||
    Boolean(isClassTeacher && (classHasSubject || studentHasSubject)) ||
    Boolean(isSubjectTeacher && (classHasSubject || studentHasSubject));

  return { allowed, teacherId };
}

/**
 * Build SQL predicate + params restricting a `students AS s` query to students
 * accessible by this teacher:
 *  - Teacher is assigned as Class Teacher (teacher_classes) for the student's class
 *  - OR teacher's subject (teacher_subjects) matches student's enrolled subjects (student_subjects)
 *  - OR student has no explicit student_subjects override and their class's class_subjects matches teacher_subjects
 */
async function buildTeacherStudentAccessClause(userId) {
  const teacherId = await getTeacherIdByUserId(userId);
  if (!teacherId) {
    return { teacherId: null, sql: '1 = 0', params: [] };
  }

  const sql = `(
    EXISTS (
      SELECT 1
      FROM teacher_classes tc_acc
      WHERE tc_acc.teacher_id = ?
        AND (
          tc_acc.class_id = s.class_id
          OR EXISTS (
            SELECT 1 FROM class_students cs_acc
            WHERE cs_acc.student_id = s.id AND cs_acc.class_id = tc_acc.class_id AND cs_acc.is_active = TRUE
          )
        )
    )
    OR EXISTS (
      SELECT 1
      FROM student_subjects ss_acc
      JOIN teacher_subjects ts_acc ON ss_acc.subject_id = ts_acc.subject_id
      WHERE ss_acc.student_id = s.id AND ts_acc.teacher_id = ?
    )
    OR (
      NOT EXISTS (SELECT 1 FROM student_subjects ss_any WHERE ss_any.student_id = s.id)
      AND EXISTS (
        SELECT 1
        FROM class_subjects clsub_acc
        JOIN teacher_subjects ts_acc ON clsub_acc.subject_id = ts_acc.subject_id
        WHERE ts_acc.teacher_id = ?
          AND (
            clsub_acc.class_id = s.class_id
            OR EXISTS (
              SELECT 1 FROM class_students cs_acc2
              WHERE cs_acc2.student_id = s.id AND cs_acc2.class_id = clsub_acc.class_id AND cs_acc2.is_active = TRUE
            )
          )
      )
    )
  )`;

  return { teacherId, sql, params: [teacherId, teacherId, teacherId] };
}

/**
 * Check if a teacher is authorized to view/manage a specific student.
 */
async function canTeacherAccessStudent(userId, studentId) {
  const { teacherId, sql, params } = await buildTeacherStudentAccessClause(userId);
  if (!teacherId) return false;

  const [[stuMatch]] = await db.query(
    `SELECT s.id
     FROM students s
     WHERE s.id = ? AND ${sql}
     LIMIT 1`,
    [studentId, ...params]
  );

  return Boolean(stuMatch);
}

module.exports = {
  replaceJunctionMappings,
  getTeacherIdByUserId,
  getTeacherAccessibleClassIds,
  getTeacherAccessibleSubjectIds,
  canTeacherTakeAttendance,
  buildTeacherStudentAccessClause,
  canTeacherAccessStudent
};
