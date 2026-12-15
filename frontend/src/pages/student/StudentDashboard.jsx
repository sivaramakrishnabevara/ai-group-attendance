import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import StatCard from '../../components/common/StatCard';
import Badge from '../../components/common/Badge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import EmptyState from '../../components/common/EmptyState';
import {
  CalendarCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  BookOpen
} from 'lucide-react';

export default function StudentDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchDashboard() {
      try {
        const res = await api.get('/students/dashboard');
        if (res.data?.success) setData(res.data.data);
      } finally {
        setLoading(false);
      }
    }
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="page-wrapper">
        <LoadingSkeleton rows={4} height="80px" style={{ marginBottom: '1.5rem' }} />
        <LoadingSkeleton rows={5} height="50px" />
      </div>
    );
  }

  const student = data?.student || {};
  const stats = {
    total_sessions: Number(data?.attendanceStats?.total_sessions ?? data?.summary?.totalClasses ?? 0),
    present_count: Number(data?.attendanceStats?.present_count ?? data?.summary?.present ?? 0),
    absent_count: Number(data?.attendanceStats?.absent_count ?? data?.summary?.absent ?? 0),
    late_count: Number(data?.attendanceStats?.late_count ?? data?.summary?.late ?? 0),
    percentage: Number(data?.attendanceStats?.percentage ?? data?.summary?.overallPercentage ?? 0)
  };
  const recentAttendance = data?.recentAttendance || [];
  const subjectBreakdown = data?.subjectBreakdown || [];

  const percentage = stats.percentage;
  const threshold = Number(student.low_attendance_threshold || 75);
  const isLowAttendance = stats.total_sessions > 0 && percentage < threshold;

  return (
    <div className="page-wrapper">
      <div className="page-header">
        <div>
          <h1 className="page-title">Student Attendance Portal</h1>
          <p className="page-subtitle">Welcome back, {student.full_name || 'Student'}! Track your curriculum attendance and academic progress.</p>
        </div>
      </div>

      {/* Low Attendance Warning Alert Banner */}
      {isLowAttendance && (
        <div style={{
          backgroundColor: '#fef2f2',
          border: '1px solid #fecaca',
          borderRadius: '12px',
          padding: '1.25rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          marginBottom: '1.5rem'
        }}>
          <AlertTriangle size={28} color="#dc2626" />
          <div>
            <div style={{ fontWeight: 800, color: '#991b1b', fontSize: '1rem' }}>
              LOW ATTENDANCE WARNING
            </div>
            <div style={{ fontSize: '0.8125rem', color: '#b91c1c' }}>
              Your current attendance rate ({percentage}%) has dropped below the mandatory threshold ({threshold}%). Please attend upcoming lectures to maintain examination eligibility.
            </div>
          </div>
        </div>
      )}

      {/* Stats Cards */}
      <div className="stats-grid">
        <StatCard
          label="Overall Attendance"
          value={`${percentage}%`}
          icon={CheckCircle2}
          color={isLowAttendance ? '#dc2626' : '#059669'}
          bgLight={isLowAttendance ? '#fef2f2' : '#ecfdf5'}
          subtitle={`Threshold: ${threshold}%`}
        />
        <StatCard
          label="Total Classes Held"
          value={stats.total_sessions}
          subtitle="Curriculum lectures"
          icon={CalendarCheck}
          color="#2563eb"
          bgLight="#eff6ff"
        />
        <StatCard
          label="Classes Present"
          value={stats.present_count}
          subtitle={`${stats.present_count} attended`}
          icon={CheckCircle2}
          color="#10b981"
          bgLight="#ecfdf5"
        />
        <StatCard
          label="Classes Absent"
          value={stats.absent_count}
          subtitle={`${stats.absent_count} missed`}
          icon={XCircle}
          color="#ef4444"
          bgLight="#fef2f2"
        />
      </div>

      {/* Subject-Wise Breakdown Preview */}
      <div className="card" style={{ marginBottom: '1.75rem' }}>
        <div className="card-header">
          <h3 className="card-title">Subject Attendance Overview</h3>
          <Link to="/student/subjects" style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#059669' }}>
            View Full Breakdown
          </Link>
        </div>

        {subjectBreakdown.length === 0 ? (
          <EmptyState title="No Subject Data" message="No curriculum attendance marked for your subjects yet." />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
            {subjectBreakdown.map((sub) => {
              const subPct = Number(sub.percentage || 100);
              const subLow = subPct < threshold;
              return (
                <div key={sub.subject_id} style={{ padding: '1rem', border: '1px solid #e2e8f0', borderRadius: '10px', background: '#f8fafc' }}>
                  <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '2px' }}>{sub.subject_name}</div>
                  <div style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: '#059669', marginBottom: '8px' }}>
                    {sub.subject_code}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <span style={{ fontSize: '0.8125rem', color: '#64748b' }}>Attendance:</span>
                    <span style={{ fontWeight: 800, color: subLow ? '#ef4444' : '#059669' }}>{subPct}%</span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    {sub.present_count} / {sub.total_sessions} Classes Attended
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Attendance Logs */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Recent Attendance Records</h3>
          <Link to="/student/history" style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#059669' }}>
            View All History
          </Link>
        </div>

        {recentAttendance.length === 0 ? (
          <EmptyState title="No Attendance Logs" message="You have no recorded attendance sessions yet." />
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Subject</th>
                  <th>Status</th>
                  <th>Method</th>
                  <th>Similarity Match</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {recentAttendance.map((rec) => (
                  <tr key={rec.id}>
                    <td>{new Date(rec.session_date).toLocaleDateString()}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{rec.subject_name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{rec.subject_code}</div>
                    </td>
                    <td><Badge status={rec.status} /></td>
                    <td>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: rec.recognition_method === 'AI' ? '#059669' : '#64748b' }}>
                        {rec.recognition_method}
                      </span>
                    </td>
                    <td>
                      {rec.similarity_score ? (
                        <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#059669' }}>
                          {(Number(rec.similarity_score) * 100).toFixed(1)}%
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>-</span>
                      )}
                    </td>
                    <td style={{ fontSize: '0.8125rem', color: '#64748b' }}>
                      {new Date(rec.marked_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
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
