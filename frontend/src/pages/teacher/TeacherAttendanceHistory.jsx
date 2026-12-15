import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import Badge from '../../components/common/Badge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import EmptyState from '../../components/common/EmptyState';
import { useToast } from '../../context/ToastContext';
import { History, Eye, Calendar, FileDown, Download, FileBarChart, Loader2 } from 'lucide-react';
import { exportTeacherSessionsPDF, exportSessionDetailsPDF } from '../../utils/pdfExport';

export default function TeacherAttendanceHistory() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exportingId, setExportingId] = useState(null);
  const { showSuccess, showError } = useToast();

  useEffect(() => {
    async function fetchHistory() {
      try {
        let list = [];
        try {
          const res = await api.get('/teachers/my-sessions');
          if (res.data?.success && res.data.data?.length > 0) list = res.data.data;
        } catch {}

        if (list.length === 0) {
          const resAll = await api.get('/attendance/sessions');
          if (resAll.data?.success) list = resAll.data.data;
        }
        setSessions(list);
      } finally {
        setLoading(false);
      }
    }
    fetchHistory();
  }, []);

  const handleExportPDF = () => {
    if (!sessions || sessions.length === 0) {
      showError('No session records to export.');
      return;
    }
    try {
      exportTeacherSessionsPDF(sessions);
      showSuccess('Teacher session history PDF downloaded.');
    } catch (err) {
      console.error('PDF export error:', err);
      showError('Failed to generate PDF.');
    }
  };

  const handleExportCSV = () => {
    if (!sessions || sessions.length === 0) {
      showError('No session records to export.');
      return;
    }

    const headers = ['Date', 'Subject Code', 'Subject Name', 'Class', 'Section', 'Status', 'Present', 'Absent', 'Unknown', 'Total Enrolled'];
    let csvContent = 'data:text/csv;charset=utf-8,' + headers.join(',') + '\r\n';

    sessions.forEach((s) => {
      const line = [
        `"${s.session_date ? String(s.session_date).split('T')[0] : ''}"`,
        `"${s.subject_code || ''}"`,
        `"${s.subject_name || ''}"`,
        `"${s.class_name || ''}"`,
        `"${s.section || ''}"`,
        `"${s.status || ''}"`,
        s.total_present || 0,
        s.total_absent || 0,
        s.total_unknown || 0,
        s.total_students || 0
      ];
      csvContent += line.join(',') + '\r\n';
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `teacher_sessions_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showSuccess('CSV export downloaded successfully.');
  };

  // Download individual session PDF
  const handleDownloadSessionPDF = async (session) => {
    setExportingId(session.id);
    try {
      const res = await api.get(`/attendance/sessions/${session.id}`);
      if (res.data && res.data.success) {
        const records = res.data.data.records || [];
        exportSessionDetailsPDF({ session, records });
        showSuccess(`Session #${session.id} PDF downloaded.`);
      } else {
        showError('Could not fetch session details for export.');
      }
    } catch (err) {
      console.error('Session export error:', err);
      showError('Failed to export session PDF.');
    } finally {
      setExportingId(null);
    }
  };

  return (
    <div className="page-wrapper">
      <div className="page-header">
        <div>
          <h1 className="page-title">Attendance History & Sessions</h1>
          <p className="page-subtitle">Past attendance captures, AI verification status, and administrative approval records.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={handleExportPDF}
            className="btn btn-secondary btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            title="Download sessions overview PDF"
          >
            <FileDown size={16} /> Export to PDF
          </button>
          <button
            onClick={handleExportCSV}
            className="btn btn-primary btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            title="Download sessions CSV"
          >
            <Download size={16} /> Export to CSV
          </button>
          <Link
            to="/teacher/reports"
            className="btn btn-secondary btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <FileBarChart size={16} /> Full Reports
          </Link>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} height="52px" />
      ) : sessions.length === 0 ? (
        <EmptyState title="No Attendance History" message="You have not submitted any attendance sessions yet." />
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Subject</th>
                <th>Class Cohort</th>
                <th>Status</th>
                <th>Present</th>
                <th>Absent</th>
                <th>Unknown</th>
                <th>Total Enrolled</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((ses) => (
                <tr key={ses.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {ses.session_date ? new Date(ses.session_date).toLocaleDateString() : '-'}
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{ses.subject_name}</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{ses.subject_code}</div>
                  </td>
                  <td>{ses.class_name} ({ses.section})</td>
                  <td>
                    <Badge status={ses.status} />
                  </td>
                  <td><span style={{ color: '#059669', fontWeight: 700 }}>{ses.total_present}</span></td>
                  <td><span style={{ color: '#ef4444', fontWeight: 700 }}>{ses.total_absent}</span></td>
                  <td><span style={{ color: '#f59e0b', fontWeight: 700 }}>{ses.total_unknown}</span></td>
                  <td>{ses.total_students}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <Link to={`/teacher/capture?sessionId=${ses.id}`} className="btn btn-secondary btn-sm" style={{ padding: '3px 8px' }}>
                        <Eye size={14} /> Inspect
                      </Link>
                      <button
                        onClick={() => handleDownloadSessionPDF(ses)}
                        disabled={exportingId === ses.id}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '3px 8px' }}
                        title="Download Session Attendance Sheet PDF"
                      >
                        {exportingId === ses.id ? <Loader2 size={14} className="spin" /> : <FileDown size={14} />} PDF
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
