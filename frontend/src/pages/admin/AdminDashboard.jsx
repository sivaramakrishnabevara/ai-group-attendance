import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import StatCard from '../../components/common/StatCard';
import Badge from '../../components/common/Badge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import EmptyState from '../../components/common/EmptyState';
import {
  Users,
  GraduationCap,
  School,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  XCircle,
  HelpCircle,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  Activity,
  LogIn,
  Clock,
  ShieldCheck
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeLogTab, setActiveLogTab] = useState('logins'); // 'logins' | 'ratio'
  const [attendanceViewMode, setAttendanceViewMode] = useState('today'); // 'today' | 'all'

  useEffect(() => {
    async function fetchDashboard() {
      try {
        const res = await api.get('/admin/dashboard');
        if (res.data && res.data.success) {
          setData(res.data.data);
        }
      } catch (err) {
        console.error('Failed to load dashboard:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="page-wrapper">
        <div className="page-header">
          <div>
            <h1 className="page-title">Admin Dashboard</h1>
            <p className="page-subtitle">Loading system intelligence and attendance telemetry...</p>
          </div>
        </div>
        <LoadingSkeleton rows={4} height="80px" style={{ marginBottom: '1.5rem' }} />
        <LoadingSkeleton rows={6} height="40px" />
      </div>
    );
  }

  const cards = data?.cards || {};
  const counts = {
    total_students: Number(cards.totalStudents ?? data?.counts?.total_students ?? 0),
    total_teachers: Number(cards.totalTeachers ?? data?.counts?.total_teachers ?? 0),
    total_classes: Number(cards.totalClasses ?? data?.counts?.total_classes ?? 0),
    total_subjects: Number(cards.totalSubjects ?? data?.counts?.total_subjects ?? 0),
    total_sessions: Number(cards.totalSessions ?? data?.counts?.total_sessions ?? 0),
    today_logins: Number(cards.todayLogins ?? data?.todayLoginsCount ?? 0)
  };

  const today = {
    sessions_count: Number(cards.todaySessions ?? data?.todayAttendance?.sessions_count ?? 0),
    present: Number(cards.todayPresent ?? data?.todayAttendance?.present ?? 0),
    absent: Number(cards.todayAbsent ?? data?.todayAttendance?.absent ?? 0),
    unknown: Number(cards.todayUnknown ?? data?.todayAttendance?.unknown ?? 0),
    total_enrolled: Number(cards.todayTotalEnrolled ?? data?.todayAttendance?.total_enrolled ?? 0),
    total_marked: Number(cards.todayPresent ?? data?.todayAttendance?.present ?? 0) +
                  Number(cards.todayAbsent ?? data?.todayAttendance?.absent ?? 0) +
                  Number(cards.todayUnknown ?? data?.todayAttendance?.unknown ?? 0)
  };

  const overall = {
    sessions_count: Number(cards.totalSessions ?? data?.overallAttendance?.sessions_count ?? 0),
    present: Number(data?.overallAttendance?.present ?? 0),
    absent: Number(data?.overallAttendance?.absent ?? 0),
    unknown: Number(data?.overallAttendance?.unknown ?? 0)
  };

  const recentLogins = data?.recentLogins || [];
  const todayLoginsCount = data?.todayLoginsCount ?? counts.today_logins ?? 0;
  const lowAttendance = data?.lowAttendanceStudents || [];
  const recentSessions = data?.recentSessions || [];
  const recentActivity = data?.recentActivity || [];

  // Attendance pie data
  const pieData = [
    { name: 'Present', value: Number(today.present || 0), color: '#10b981' },
    { name: 'Absent', value: Number(today.absent || 0), color: '#ef4444' },
    { name: 'Unknown', value: Number(today.unknown || 0), color: '#f59e0b' }
  ];

  return (
    <div className="page-wrapper">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">System Overview</h1>
          <p className="page-subtitle">Real-time biometric attendance metrics, enrollment telemetry, and alerts.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Link to="/admin/attendance" className="btn btn-secondary btn-sm">
            <CalendarCheck size={16} /> Manage Sessions
          </Link>
          <Link to="/admin/reports" className="btn btn-primary btn-sm">
            <TrendingUp size={16} /> Export Reports
          </Link>
        </div>
      </div>

      {/* Top Stats Grid */}
      <div className="stats-grid">
        <StatCard
          label="Total Students"
          value={counts.total_students}
          subtitle="Enrolled learners"
          icon={GraduationCap}
          color="#059669"
          bgLight="#ecfdf5"
        />
        <StatCard
          label="Total Teachers"
          value={counts.total_teachers}
          subtitle="Active faculty members"
          icon={Users}
          color="#2563eb"
          bgLight="#eff6ff"
        />
        <StatCard
          label="Active Classes"
          value={counts.total_classes}
          subtitle="Academic batches"
          icon={School}
          color="#8b5cf6"
          bgLight="#f5f3ff"
        />
        <StatCard
          label="Total Subjects"
          value={counts.total_subjects}
          subtitle="Curriculum courses"
          icon={BookOpen}
          color="#0891b2"
          bgLight="#ecfeff"
        />
      </div>

      {/* Attendance Highlights Section with Today vs All-Time Switcher */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.875rem', marginTop: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
            {attendanceViewMode === 'today' ? "Today's Attendance Status" : "All-Time Session Metrics"}
          </h3>
          <span style={{ fontSize: '0.8125rem', color: '#64748b' }}>
            {attendanceViewMode === 'today'
              ? (today.sessions_count > 0 ? `${today.sessions_count} sessions conducted today` : 'No sessions marked today yet')
              : `Aggregated data across all ${overall.sessions_count} recorded classroom sessions`}
          </span>
        </div>
        <div style={{ display: 'inline-flex', background: '#f1f5f9', padding: '3px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <button
            type="button"
            onClick={() => setAttendanceViewMode('today')}
            style={{
              padding: '5px 12px',
              fontSize: '0.75rem',
              fontWeight: 600,
              borderRadius: '6px',
              border: 'none',
              cursor: 'pointer',
              background: attendanceViewMode === 'today' ? '#ffffff' : 'transparent',
              color: attendanceViewMode === 'today' ? '#059669' : '#64748b',
              boxShadow: attendanceViewMode === 'today' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            Today's Data
          </button>
          <button
            type="button"
            onClick={() => setAttendanceViewMode('all')}
            style={{
              padding: '5px 12px',
              fontSize: '0.75rem',
              fontWeight: 600,
              borderRadius: '6px',
              border: 'none',
              cursor: 'pointer',
              background: attendanceViewMode === 'all' ? '#ffffff' : 'transparent',
              color: attendanceViewMode === 'all' ? '#059669' : '#64748b',
              boxShadow: attendanceViewMode === 'all' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            All-Time Aggregate ({overall.sessions_count} Sessions)
          </button>
        </div>
      </div>

      {/* Attendance Highlights Grid */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        <StatCard
          label={attendanceViewMode === 'today' ? "Today's Sessions" : "Total Sessions"}
          value={attendanceViewMode === 'today' ? today.sessions_count : overall.sessions_count}
          subtitle={attendanceViewMode === 'today' ? `All-time: ${overall.sessions_count} sessions` : 'Recorded in database'}
          icon={CalendarCheck}
          color="#059669"
          bgLight="#ecfdf5"
        />
        <StatCard
          label={attendanceViewMode === 'today' ? "Present Students" : "Total Present"}
          value={attendanceViewMode === 'today' ? today.present : overall.present}
          subtitle={attendanceViewMode === 'today' ? (today.sessions_count > 0 ? "Marked present today" : "No active session today") : "Cumulative present"}
          icon={CheckCircle2}
          color="#10b981"
          bgLight="#ecfdf5"
        />
        <StatCard
          label={attendanceViewMode === 'today' ? "Absent Students" : "Total Absent"}
          value={attendanceViewMode === 'today' ? today.absent : overall.absent}
          subtitle={attendanceViewMode === 'today' ? (today.sessions_count > 0 ? "Marked absent today" : "No active session today") : "Cumulative absent"}
          icon={XCircle}
          color="#ef4444"
          bgLight="#fef2f2"
        />
        <StatCard
          label={attendanceViewMode === 'today' ? "Unknown Faces" : "Total Unknown Faces"}
          value={attendanceViewMode === 'today' ? today.unknown : overall.unknown}
          subtitle={attendanceViewMode === 'today' ? "0 detected today" : "Security anomalies"}
          icon={HelpCircle}
          color="#f59e0b"
          bgLight="#fffbeb"
        />
      </div>

      {/* Charts & Analytics Section */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '1.5rem', marginBottom: '1.75rem' }}>
        {/* User Login Logs (Who Logged In) Card */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
              <div style={{ width: 34, height: 34, borderRadius: '8px', background: '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#059669' }}>
                <LogIn size={18} />
              </div>
              <div>
                <h3 className="card-title" style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>
                  Recent User Logins
                </h3>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Who logged in & user access activity
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div style={{ display: 'inline-flex', background: '#f1f5f9', padding: '2px', borderRadius: '6px' }}>
                <button
                  type="button"
                  onClick={() => setActiveLogTab('logins')}
                  style={{
                    padding: '3px 9px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    borderRadius: '4px',
                    border: 'none',
                    cursor: 'pointer',
                    background: activeLogTab === 'logins' ? '#ffffff' : 'transparent',
                    color: activeLogTab === 'logins' ? '#059669' : '#64748b',
                    boxShadow: activeLogTab === 'logins' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none'
                  }}
                >
                  Login Logs ({recentLogins.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveLogTab('ratio')}
                  style={{
                    padding: '3px 9px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    borderRadius: '4px',
                    border: 'none',
                    cursor: 'pointer',
                    background: activeLogTab === 'ratio' ? '#ffffff' : 'transparent',
                    color: activeLogTab === 'ratio' ? '#059669' : '#64748b',
                    boxShadow: activeLogTab === 'ratio' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none'
                  }}
                >
                  Attendance Ratio
                </button>
              </div>
            </div>
          </div>

          <div style={{ flex: 1, minHeight: '260px' }}>
            {activeLogTab === 'logins' ? (
              recentLogins.length === 0 ? (
                <EmptyState title="No Login Records" message="User logins will appear here in real time." />
              ) : (
                <div style={{ maxHeight: '260px', overflowY: 'auto', paddingRight: '4px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {recentLogins.map((log) => {
                      const isToday = new Date(log.created_at).toDateString() === new Date().toDateString();
                      const roleColors = {
                        ADMIN: { bg: '#f5f3ff', text: '#7c3aed', border: '#ddd6fe' },
                        TEACHER: { bg: '#eff6ff', text: '#2563eb', border: '#bfdbfe' },
                        STUDENT: { bg: '#ecfdf5', text: '#059669', border: '#a7f3d0' }
                      };
                      const roleStyle = roleColors[log.user_role] || { bg: '#f8fafc', text: '#64748b', border: '#e2e8f0' };
                      const isLogin = log.action === 'LOGIN';
                      const isLogout = log.action === 'LOGOUT';

                      return (
                        <div
                          key={log.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '0.625rem 0.75rem',
                            borderRadius: '8px',
                            background: isToday ? '#ffffff' : '#f8fafc',
                            border: `1px solid ${isToday ? '#cbd5e1' : '#f1f5f9'}`,
                            boxShadow: isToday ? '0 1px 2px rgba(0,0,0,0.04)' : 'none'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                            <div
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: '50%',
                                background: roleStyle.bg,
                                color: roleStyle.text,
                                border: `1px solid ${roleStyle.border}`,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                flexShrink: 0
                              }}
                            >
                              {(log.user_name || 'U').charAt(0).toUpperCase()}
                            </div>
                            <div style={{ overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#0f172a' }}>
                                  {log.user_name}
                                </span>
                                <span
                                  style={{
                                    fontSize: '0.65rem',
                                    fontWeight: 700,
                                    padding: '1px 6px',
                                    borderRadius: '4px',
                                    background: roleStyle.bg,
                                    color: roleStyle.text,
                                    border: `1px solid ${roleStyle.border}`
                                  }}
                                >
                                  {log.user_role}
                                </span>
                              </div>
                              <div style={{ fontSize: '0.7rem', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '200px' }}>
                                {log.user_email !== 'N/A' ? log.user_email : log.description}
                              </div>
                            </div>
                          </div>

                          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px', flexShrink: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <span
                                style={{
                                  width: 6,
                                  height: 6,
                                  borderRadius: '50%',
                                  background: isLogin ? '#10b981' : isLogout ? '#64748b' : '#ef4444'
                                }}
                              />
                              <span
                                style={{
                                  fontSize: '0.7rem',
                                  fontWeight: 600,
                                  color: isLogin ? '#059669' : isLogout ? '#475569' : '#dc2626'
                                }}
                              >
                                {isLogin ? 'Logged in' : isLogout ? 'Logged out' : 'Failed attempt'}
                              </span>
                            </div>
                            <span style={{ fontSize: '0.6875rem', color: '#94a3b8' }}>
                              {new Date(log.created_at).toLocaleString([], {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )
            ) : (
              // Attendance Distribution Pie Chart
              today.total_marked > 0 ? (
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={95}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend verticalAlign="bottom" height={36} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState title="No Attendance Marked Today" message="Start a classroom session in Teacher mode to see real-time data." />
              )
            )}
          </div>

          <div style={{ marginTop: '0.75rem', paddingTop: '0.625rem', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', color: '#64748b' }}>
            <span style={{ fontWeight: 600, color: '#059669' }}>
              &bull; {todayLoginsCount} {todayLoginsCount === 1 ? 'login' : 'logins'} recorded today
            </span>
            <Link to="/admin/audit-logs" style={{ color: '#2563eb', fontWeight: 600, textDecoration: 'none' }}>
              Full Audit Logs &rarr;
            </Link>
          </div>
        </div>

        {/* Biometric Engine Metrics Card */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">AI Biometric Engine Telemetry</h3>
            <Badge status="ACTIVE" label="YuNet + SFace" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', padding: '0.75rem', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.875rem', color: '#64748b', fontWeight: 600 }}>Face Detector</span>
              <span style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0f172a' }}>OpenCV YuNet ONNX (Multi-scale)</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', padding: '0.75rem', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.875rem', color: '#64748b', fontWeight: 600 }}>Feature Extractor</span>
              <span style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0f172a' }}>SFace 128D Normalized Embeddings</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', padding: '0.75rem', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.875rem', color: '#64748b', fontWeight: 600 }}>Face Matcher</span>
              <span style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0f172a' }}>Cosine Similarity (Threshold: 0.36)</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', padding: '0.75rem', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.875rem', color: '#64748b', fontWeight: 600 }}>Enrollment Policy</span>
              <span style={{ fontSize: '0.875rem', fontWeight: 700, color: '#059669' }}>5 Valid Multi-angle Facial Vectors</span>
            </div>
          </div>
        </div>
      </div>

      {/* Two Column Section: Low Attendance Alert + Recent Sessions */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '1.5rem', marginBottom: '1.75rem' }}>
        {/* Low Attendance Students Alert Card */}
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={20} color="#ef4444" />
              <h3 className="card-title">Low Attendance Alerts (&lt; 75%)</h3>
            </div>
            <Link to="/admin/reports?type=low" style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#059669' }}>
              View All
            </Link>
          </div>

          {lowAttendance.length === 0 ? (
            <div style={{ padding: '1.5rem', textAlign: 'center', color: '#059669', fontWeight: 600, background: '#ecfdf5', borderRadius: '8px' }}>
              All enrolled students maintain attendance above their required threshold.
            </div>
          ) : (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Class</th>
                    <th>Attendance %</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {lowAttendance.slice(0, 5).map((stu) => (
                    <tr key={stu.student_id}>
                      <td>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{stu.full_name}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{stu.student_code} ({stu.roll_number})</div>
                      </td>
                      <td>{stu.class_name} - {stu.section}</td>
                      <td>
                        <span style={{ color: '#ef4444', fontWeight: 800 }}>
                          {stu.attendance_percentage}%
                        </span>
                      </td>
                      <td>
                        <Link to={`/admin/reports?studentId=${stu.student_id}`} className="btn btn-secondary btn-sm">
                          Details
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent Attendance Sessions Card */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Attendance Sessions</h3>
            <Link to="/admin/attendance" style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#059669' }}>
              View All
            </Link>
          </div>

          {recentSessions.length === 0 ? (
            <EmptyState title="No Sessions Yet" message="No attendance sessions recorded yet." />
          ) : (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date / Subject</th>
                    <th>Class</th>
                    <th>Status</th>
                    <th>P / A / U</th>
                    <th>Review</th>
                  </tr>
                </thead>
                <tbody>
                  {recentSessions.slice(0, 5).map((ses) => (
                    <tr key={ses.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{ses.subject_name || ses.subject_code}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          {new Date(ses.session_date).toLocaleDateString()}
                        </div>
                      </td>
                      <td>{ses.class_name} - {ses.section}</td>
                      <td>
                        <Badge status={ses.status} />
                      </td>
                      <td>
                        <span style={{ color: '#10b981', fontWeight: 700 }}>{ses.total_present}</span> /{' '}
                        <span style={{ color: '#ef4444', fontWeight: 700 }}>{ses.total_absent}</span> /{' '}
                        <span style={{ color: '#f59e0b', fontWeight: 700 }}>{ses.total_unknown}</span>
                      </td>
                      <td>
                        <Link to={`/admin/attendance?sessionId=${ses.id}`} className="btn btn-secondary btn-sm">
                          Review
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity Audit Trail */}
      <div className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Activity size={20} color="#2563eb" />
            <h3 className="card-title">Live System Activity & Audit Trail</h3>
          </div>
          <Link to="/admin/audit-logs" style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#059669' }}>
            Full Audit Logs
          </Link>
        </div>

        {recentActivity.length === 0 ? (
          <EmptyState title="No Activity" message="System events and security logs will appear here." />
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Action</th>
                  <th>User</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {recentActivity.slice(0, 6).map((log) => (
                  <tr key={log.id}>
                    <td style={{ fontSize: '0.8125rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td>
                      <Badge status="INFO" label={log.action} />
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{log.user_name || log.full_name || 'System'}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{log.user_email || log.email || 'N/A'}</div>
                    </td>
                    <td style={{ fontSize: '0.8125rem', color: '#334155' }}>
                      {log.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
