const db = require('../config/db');

async function getDashboardSummary(req, res, next) {
  try {
    // 1. Counts
    const [[{ totalStudents }]] = await db.query('SELECT COUNT(*) AS totalStudents FROM students WHERE is_active = TRUE');
    const [[{ totalTeachers }]] = await db.query('SELECT COUNT(*) AS totalTeachers FROM teachers WHERE is_active = TRUE');
    const [[{ totalClasses }]] = await db.query('SELECT COUNT(*) AS totalClasses FROM classes WHERE is_active = TRUE');
    const [[{ totalSubjects }]] = await db.query('SELECT COUNT(*) AS totalSubjects FROM subjects WHERE is_active = TRUE');
    const [[{ totalSessions }]] = await db.query('SELECT COUNT(*) AS totalSessions FROM attendance_sessions');

    // 2. Today's Attendance Aggregate
    const [[todayStats]] = await db.query(
      `SELECT 
         COUNT(DISTINCT s.id) AS todaySessions,
         COALESCE(SUM(s.total_present), 0) AS todayPresent,
         COALESCE(SUM(s.total_absent), 0) AS todayAbsent,
         COALESCE(SUM(s.total_unknown), 0) AS todayUnknown,
         COALESCE(SUM(s.total_students), 0) AS todayTotalEnrolled
       FROM attendance_sessions s
       WHERE s.session_date = CURDATE()`
    );

    // 2.b All-Time Overall Attendance Aggregate
    const [[overallStats]] = await db.query(
      `SELECT 
         COUNT(DISTINCT s.id) AS totalSessions,
         COALESCE(SUM(s.total_present), 0) AS totalPresent,
         COALESCE(SUM(s.total_absent), 0) AS totalAbsent,
         COALESCE(SUM(s.total_unknown), 0) AS totalUnknown
       FROM attendance_sessions s`
    );

    // 2.c Today's Login Count
    const [[{ todayLoginsCount }]] = await db.query(
      `SELECT COUNT(*) AS todayLoginsCount 
       FROM audit_logs 
       WHERE action = 'LOGIN' AND DATE(created_at) = CURDATE()`
    );

    // 2.d Recent User Logins (Who logged in)
    const [recentLogins] = await db.query(
      `SELECT 
         a.id,
         a.action,
         a.description,
         a.ip_address,
         a.user_agent,
         a.created_at,
         COALESCE(u.full_name, 'User') AS user_name,
         COALESCE(u.email, 'N/A') AS user_email,
         COALESCE(u.role, 'UNKNOWN') AS user_role
       FROM audit_logs a
       LEFT JOIN users u ON a.user_id = u.id
       WHERE a.action IN ('LOGIN', 'FAILED_LOGIN', 'LOGOUT')
          OR a.description LIKE '%logged in%'
       ORDER BY a.created_at DESC
       LIMIT 10`
    );

    // 3. Attendance Overview Chart (Last 7 days)
    const [weeklyOverview] = await db.query(
      `SELECT 
         s.session_date AS date,
         COALESCE(SUM(s.total_present), 0) AS present,
         COALESCE(SUM(s.total_absent), 0) AS absent,
         COALESCE(SUM(s.total_unknown), 0) AS unknown
       FROM attendance_sessions s
       WHERE s.session_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
       GROUP BY s.session_date
       ORDER BY s.session_date ASC`
    );

    // 4. Class Attendance Comparison
    const [classAttendance] = await db.query(
      `SELECT 
         c.class_name,
         c.section,
         COUNT(DISTINCT s.id) AS total_sessions,
         COALESCE(SUM(s.total_present), 0) AS present_count,
         COALESCE(SUM(s.total_students), 0) AS enrolled_count,
         CASE 
           WHEN SUM(s.total_students) > 0 
           THEN ROUND((SUM(s.total_present) / SUM(s.total_students)) * 100, 1) 
           ELSE 0 
         END AS attendance_percentage
       FROM classes c
       LEFT JOIN attendance_sessions s ON c.id = s.class_id
       WHERE c.is_active = TRUE
       GROUP BY c.id
       ORDER BY c.class_name ASC`
    );

    // 5. Low Attendance Students (< student.low_attendance_threshold or default 75%)
    const [lowAttendanceStudents] = await db.query(
      `SELECT 
         st.id,
         st.student_id,
         st.student_id AS student_code,
         st.roll_number,
         u.full_name,
         u.email,
         c.class_name,
         c.section,
         st.low_attendance_threshold,
         COUNT(ar.id) AS total_marked_classes,
         SUM(CASE WHEN ar.status = 'PRESENT' THEN 1 ELSE 0 END) AS attended_classes,
         CASE 
           WHEN COUNT(ar.id) > 0 
           THEN ROUND((SUM(CASE WHEN ar.status = 'PRESENT' THEN 1 ELSE 0 END) / COUNT(ar.id)) * 100, 1) 
           ELSE 0 
         END AS attendance_rate,
         CASE 
           WHEN COUNT(ar.id) > 0 
           THEN ROUND((SUM(CASE WHEN ar.status = 'PRESENT' THEN 1 ELSE 0 END) / COUNT(ar.id)) * 100, 1) 
           ELSE 0 
         END AS attendance_percentage
       FROM students st
       JOIN users u ON st.user_id = u.id
       JOIN classes c ON st.class_id = c.id
       LEFT JOIN attendance_records ar ON st.id = ar.student_id
       WHERE st.is_active = TRUE
       GROUP BY st.id
       HAVING total_marked_classes > 0 AND attendance_rate < st.low_attendance_threshold
       ORDER BY attendance_rate ASC
       LIMIT 10`
    );

    // 6. Recent Sessions
    const [recentSessions] = await db.query(
      `SELECT 
         s.id,
         s.session_date,
         s.status,
         s.total_students,
         s.total_present,
         s.total_absent,
         s.total_unknown,
         s.created_at,
         c.class_name,
         c.section,
         sub.subject_name,
         sub.subject_code,
         u.full_name AS teacher_name
       FROM attendance_sessions s
       JOIN classes c ON s.class_id = c.id
       JOIN subjects sub ON s.subject_id = sub.id
       JOIN teachers t ON s.teacher_id = t.id
       JOIN users u ON t.user_id = u.id
       ORDER BY s.created_at DESC
       LIMIT 6`
    );

    // 7. Recent System Activity (Audit Logs)
    const [recentActivity] = await db.query(
      `SELECT 
         a.id,
         a.action,
         a.description,
         a.ip_address,
         a.created_at,
         COALESCE(u.full_name, 'System') AS user_name,
         COALESCE(u.email, 'N/A') AS user_email,
         COALESCE(u.role, 'SYSTEM') AS user_role
       FROM audit_logs a
       LEFT JOIN users u ON a.user_id = u.id
       ORDER BY a.created_at DESC
       LIMIT 10`
    );

    res.json({
      success: true,
      data: {
        cards: {
          totalStudents: Number(totalStudents || 0),
          totalTeachers: Number(totalTeachers || 0),
          totalClasses: Number(totalClasses || 0),
          totalSubjects: Number(totalSubjects || 0),
          totalSessions: Number(totalSessions || 0),
          todaySessions: Number(todayStats?.todaySessions || 0),
          todayPresent: Number(todayStats?.todayPresent || 0),
          todayAbsent: Number(todayStats?.todayAbsent || 0),
          todayUnknown: Number(todayStats?.todayUnknown || 0),
          todayTotalEnrolled: Number(todayStats?.todayTotalEnrolled || 0),
          todayLogins: Number(todayLoginsCount || 0)
        },
        counts: {
          total_students: Number(totalStudents || 0),
          total_teachers: Number(totalTeachers || 0),
          total_classes: Number(totalClasses || 0),
          total_subjects: Number(totalSubjects || 0),
          total_sessions: Number(totalSessions || 0),
          today_logins: Number(todayLoginsCount || 0)
        },
        todayAttendance: {
          sessions_count: Number(todayStats?.todaySessions || 0),
          present: Number(todayStats?.todayPresent || 0),
          absent: Number(todayStats?.todayAbsent || 0),
          unknown: Number(todayStats?.todayUnknown || 0),
          total_enrolled: Number(todayStats?.todayTotalEnrolled || 0),
          total_marked: Number(todayStats?.todayPresent || 0) + Number(todayStats?.todayAbsent || 0) + Number(todayStats?.todayUnknown || 0)
        },
        overallAttendance: {
          sessions_count: Number(overallStats?.totalSessions || 0),
          present: Number(overallStats?.totalPresent || 0),
          absent: Number(overallStats?.totalAbsent || 0),
          unknown: Number(overallStats?.totalUnknown || 0)
        },
        charts: {
          weeklyOverview,
          classAttendance
        },
        lowAttendanceStudents,
        recentSessions,
        recentActivity,
        recentLogins,
        todayLoginsCount: Number(todayLoginsCount || 0)
      }
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboardSummary
};
