const db = require('../config/db');
const { logAudit } = require('../middleware/auditMiddleware');
const { replaceJunctionMappings } = require('../utils/assignmentHelper');

async function getAllClasses(req, res, next) {
  try {
    const { search, status } = req.query;

    let query = `
      SELECT 
        c.id,
        c.class_name,
        c.section,
        c.academic_year,
        c.semester,
        c.is_active,
        c.created_at,
        COUNT(DISTINCT CASE WHEN s_stu.is_active = TRUE THEN s_stu.id END) AS student_count,
        COUNT(DISTINCT tc.teacher_id) AS teacher_count,
        COUNT(DISTINCT csub.subject_id) AS subject_count,
        GROUP_CONCAT(DISTINCT u.full_name SEPARATOR ', ') AS assigned_teachers,
        GROUP_CONCAT(DISTINCT sub.subject_code ORDER BY sub.subject_code SEPARATOR ', ') AS assigned_subjects,
        GROUP_CONCAT(DISTINCT csub.subject_id SEPARATOR ',') AS assigned_subject_ids
      FROM classes c
      LEFT JOIN class_students cs ON c.id = cs.class_id AND cs.is_active = TRUE
      LEFT JOIN students s_stu ON (s_stu.id = cs.student_id OR s_stu.class_id = c.id)
      LEFT JOIN teacher_classes tc ON c.id = tc.class_id
      LEFT JOIN teachers t ON tc.teacher_id = t.id AND t.is_active = TRUE
      LEFT JOIN users u ON t.user_id = u.id
      LEFT JOIN class_subjects csub ON c.id = csub.class_id
      LEFT JOIN subjects sub ON csub.subject_id = sub.id AND sub.is_active = TRUE
      WHERE 1=1
    `;

    const params = [];

    if (search) {
      query += ` AND (c.class_name LIKE ? OR c.section LIKE ? OR c.academic_year LIKE ?)`;
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    if (status !== undefined && status !== '') {
      query += ` AND c.is_active = ?`;
      params.push(status === 'true' || status === '1');
    }

    query += ` GROUP BY c.id ORDER BY c.class_name ASC, c.section ASC`;

    const [classes] = await db.query(query, params);
    const formatted = classes.map((c) => ({
      ...c,
      subject_ids: c.assigned_subject_ids
        ? String(c.assigned_subject_ids).split(',').map((n) => Number(n)).filter(Boolean)
        : []
    }));
    res.json({ success: true, data: formatted });
  } catch (err) {
    next(err);
  }
}

async function getClassById(req, res, next) {
  try {
    const { id } = req.params;

    const [classes] = await db.query('SELECT * FROM classes WHERE id = ? LIMIT 1', [id]);
    if (classes.length === 0) {
      return res.status(404).json({ success: false, message: 'Class not found.' });
    }
    const classData = classes[0];

    // Enrolled students
    const [students] = await db.query(
      `SELECT s.id, s.student_id, s.roll_number, u.full_name, u.email, u.phone,
              COALESCE(fp.registration_status, 'PENDING') AS face_status,
              s.is_active
       FROM class_students cs
       JOIN students s ON cs.student_id = s.id
       JOIN users u ON s.user_id = u.id
       LEFT JOIN student_face_profiles fp ON s.id = fp.student_id
       WHERE cs.class_id = ? AND cs.is_active = TRUE
       ORDER BY s.roll_number ASC, u.full_name ASC`,
      [id]
    );

    // Assigned teachers
    const [teachers] = await db.query(
      `SELECT t.id, t.employee_id, u.full_name, u.email, t.department, t.designation
       FROM teacher_classes tc
       JOIN teachers t ON tc.teacher_id = t.id
       JOIN users u ON t.user_id = u.id
       WHERE tc.class_id = ?`,
      [id]
    );

    // Assigned subjects
    const [subjects] = await db.query(
      `SELECT sub.id, sub.subject_code, sub.subject_name
       FROM class_subjects cs
       JOIN subjects sub ON cs.subject_id = sub.id
       WHERE cs.class_id = ? AND sub.is_active = TRUE
       ORDER BY sub.subject_code ASC`,
      [id]
    );

    res.json({
      success: true,
      data: {
        ...classData,
        students,
        teachers,
        subjects
      }
    });
  } catch (err) {
    next(err);
  }
}

async function createClass(req, res, next) {
  const connection = await db.getConnection();
  try {
    const { className, section, academicYear, semester, subjectIds } = req.body;

    if (!className || !section || !academicYear) {
      return res.status(400).json({
        success: false,
        message: 'Class Name, Section, and Academic Year are required.'
      });
    }

    await connection.beginTransaction();

    const [exist] = await connection.query(
      'SELECT id FROM classes WHERE class_name = ? AND section = ? AND academic_year = ?',
      [className.trim(), section.trim(), academicYear.trim()]
    );

    if (exist.length > 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'A class with this Name, Section, and Academic Year already exists.'
      });
    }

    const [result] = await connection.query(
      `INSERT INTO classes (class_name, section, academic_year, semester, is_active, created_at)
       VALUES (?, ?, ?, ?, TRUE, NOW())`,
      [className.trim(), section.trim(), academicYear.trim(), semester ? semester.trim() : null]
    );
    const newClassId = result.insertId;

    if (Array.isArray(subjectIds) && subjectIds.length > 0) {
      await replaceJunctionMappings(connection, 'class_subjects', 'class_id', 'subject_id', newClassId, subjectIds);
    }

    await connection.commit();

    await logAudit({
      userId: req.user.id,
      action: 'CLASS_CREATED',
      entityType: 'CLASS',
      entityId: newClassId,
      description: `Created class ${className} - Sec ${section} (${academicYear})`,
      req
    });

    res.status(201).json({
      success: true,
      message: 'Class created successfully.',
      classId: newClassId
    });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
}

async function updateClass(req, res, next) {
  const connection = await db.getConnection();
  try {
    const { id } = req.params;
    const { className, section, academicYear, semester, isActive, subjectIds } = req.body;

    await connection.beginTransaction();
    const [exist] = await connection.query('SELECT id FROM classes WHERE id = ?', [id]);
    if (exist.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Class not found.' });
    }

    await connection.query(
      `UPDATE classes 
       SET class_name = COALESCE(?, class_name),
           section = COALESCE(?, section),
           academic_year = COALESCE(?, academic_year),
           semester = COALESCE(?, semester),
           is_active = COALESCE(?, is_active)
       WHERE id = ?`,
      [className ?? null, section ?? null, academicYear ?? null, semester ?? null, isActive ?? null, id]
    );

    if (Array.isArray(subjectIds)) {
      await replaceJunctionMappings(connection, 'class_subjects', 'class_id', 'subject_id', id, subjectIds);
    }

    await connection.commit();

    await logAudit({
      userId: req.user.id,
      action: 'CLASS_UPDATED',
      entityType: 'CLASS',
      entityId: id,
      description: `Updated class ID ${id}`,
      req
    });

    res.json({ success: true, message: 'Class updated successfully.' });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
}

async function assignClassSubjects(req, res, next) {
  const connection = await db.getConnection();
  try {
    const { id } = req.params;
    const { subjectIds } = req.body;
    if (!Array.isArray(subjectIds)) {
      return res.status(400).json({ success: false, message: 'subjectIds must be an array.' });
    }

    await connection.beginTransaction();
    const [exist] = await connection.query('SELECT id FROM classes WHERE id = ?', [id]);
    if (exist.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Class not found.' });
    }

    const saved = await replaceJunctionMappings(connection, 'class_subjects', 'class_id', 'subject_id', id, subjectIds);
    await connection.commit();

    await logAudit({
      userId: req.user.id,
      action: 'CLASS_SUBJECTS_ASSIGNED',
      entityType: 'CLASS',
      entityId: id,
      description: `Assigned ${saved.length} subjects to class ID ${id}`,
      req
    });

    res.json({ success: true, message: 'Class subjects updated successfully.', count: saved.length });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
}

async function deactivateClass(req, res, next) {
  try {
    const { id } = req.params;
    await db.query('UPDATE classes SET is_active = FALSE WHERE id = ?', [id]);

    await logAudit({
      userId: req.user.id,
      action: 'CLASS_DEACTIVATED',
      entityType: 'CLASS',
      entityId: id,
      description: `Deactivated class ID ${id}`,
      req
    });

    res.json({ success: true, message: 'Class deactivated successfully.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAllClasses,
  getClassById,
  createClass,
  updateClass,
  assignClassSubjects,
  deactivateClass
};
