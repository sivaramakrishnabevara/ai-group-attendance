import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import Badge from '../../components/common/Badge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import EmptyState from '../../components/common/EmptyState';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import {
  Download,
  Filter,
  Search,
  FileText,
  Table,
  FileDown,
  RotateCcw,
  AlertTriangle
} from 'lucide-react';
import {
  exportDetailedAttendancePDF,
  exportStudentSummaryPDF,
  exportLowAttendancePDF
} from '../../utils/pdfExport';
import { formatDate, formatTime } from '../../utils/dateUtils';

export default function ReportsPage() {
  const [searchParams] = useSearchParams();
  const initialType = searchParams.get('type');
  const initialStudentId = searchParams.get('studentId') || '';

  const [reportType, setReportType] = useState(
    initialType === 'low' || initialType === 'low_attendance'
      ? 'low_attendance'
      : initialType === 'summary' || initialType === 'summary_by_student'
      ? 'summary_by_student'
      : 'detailed'
  ); // 'detailed' | 'summary_by_student' | 'low_attendance'

  const [data, setData] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [status, setStatus] = useState('');
  const [studentId, setStudentId] = useState(initialStudentId);
  const { showError, showSuccess } = useToast();
  const { isAdmin } = useAuth();

  const fetchFilters = async () => {
    try {
      const [resC, resS] = await Promise.all([
        api.get(isAdmin ? '/classes' : '/teachers/my-classes'),
        api.get(isAdmin ? '/subjects' : '/teachers/my-subjects')
      ]);
      if (resC.data && resC.data.success) setClasses(resC.data.data);
      if (resS.data && resS.data.success) setSubjects(resS.data.data);
    } catch {
      // ignore
    }
  };

  const fetchReport = async () => {
    setLoading(true);
    try {
      if (reportType === 'low_attendance') {
        const res = await api.get('/reports/low-attendance', {
          params: { classId: classId || undefined }
        });
        if (res.data && res.data.success) {
          setData(res.data.data || []);
        }
      } else {
        const res = await api.get('/reports/attendance', {
          params: {
            type: reportType,
            dateFrom: dateFrom || undefined,
            dateTo: dateTo || undefined,
            classId: classId || undefined,
            subjectId: subjectId || undefined,
            studentId: studentId || undefined,
            status: status || undefined
          }
        });
        if (res.data && res.data.success) {
          setData(res.data.data || []);
        }
      }
    } catch (err) {
      console.error('Report fetch error:', err);
      showError(err.response?.data?.message || 'Failed to generate attendance report.');
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const handleResetFilters = () => {
    setDateFrom('');
    setDateTo('');
    setClassId('');
    setSubjectId('');
    setStatus('');
    setStudentId('');
  };

  useEffect(() => {
    fetchFilters();
  }, []);

  useEffect(() => {
    fetchReport();
  }, [reportType, classId, subjectId, status]);

  // Helper to extract active filter labels for report exports
  const getActiveFilterMetadata = () => {
    const selectedClass = classes.find((c) => String(c.id) === String(classId));
    const selectedSubject = subjects.find((s) => String(s.id) === String(subjectId));
    return {
      dateFrom,
      dateTo,
      className: selectedClass ? `${selectedClass.class_name} (${selectedClass.section})` : '',
      subjectName: selectedSubject ? `${selectedSubject.subject_code} - ${selectedSubject.subject_name}` : '',
      status
    };
  };

  // Export PDF
  const handleExportPDF = () => {
    if (!data || data.length === 0) {
      showError('No report data to export.');
      return;
    }

    try {
      const filters = getActiveFilterMetadata();
      if (reportType === 'summary_by_student') {
        exportStudentSummaryPDF({ data, filters });
      } else if (reportType === 'low_attendance') {
        exportLowAttendancePDF({ data, filters });
      } else {
        exportDetailedAttendancePDF({ data, filters });
      }
      showSuccess('PDF export downloaded successfully.');
    } catch (err) {
      console.error('PDF generation error:', err);
      showError('Failed to generate PDF. Please try again.');
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    if (!data || data.length === 0) {
      showError('No report data to export.');
      return;
    }

    let csvContent = 'data:text/csv;charset=utf-8,';
    let headers = [];

    if (reportType === 'summary_by_student') {
      headers = ['Student ID', 'Roll No', 'Name', 'Email', 'Class', 'Section', 'Total Sessions', 'Present', 'Absent', 'Late', 'Attendance %'];
      csvContent += headers.join(',') + '\r\n';
      data.forEach((row) => {
        const line = [
          `"${row.student_code || ''}"`,
          `"${row.roll_number || ''}"`,
          `"${row.full_name || ''}"`,
          `"${row.email || ''}"`,
          `"${row.class_name || ''}"`,
          `"${row.section || ''}"`,
          row.total_sessions || 0,
          row.present_count || 0,
          row.absent_count || 0,
          row.late_count || 0,
          `${row.attendance_percentage}%`
        ];
        csvContent += line.join(',') + '\r\n';
      });
    } else if (reportType === 'low_attendance') {
      headers = ['Student ID', 'Roll No', 'Name', 'Email', 'Class', 'Section', 'Total Sessions', 'Attended', 'Attendance Rate %', 'Parent Name', 'Parent Phone'];
      csvContent += headers.join(',') + '\r\n';
      data.forEach((row) => {
        const line = [
          `"${row.student_code || ''}"`,
          `"${row.roll_number || ''}"`,
          `"${row.full_name || ''}"`,
          `"${row.email || ''}"`,
          `"${row.class_name || ''}"`,
          `"${row.section || ''}"`,
          row.total_sessions || 0,
          row.attended_sessions || 0,
          `${row.attendance_rate || 0}%`,
          `"${row.parent_name || ''}"`,
          `"${row.parent_phone || ''}"`
        ];
        csvContent += line.join(',') + '\r\n';
      });
    } else {
      headers = ['Session Date', 'Class', 'Section', 'Subject', 'Teacher', 'Roll No', 'Student Name', 'Status', 'Method', 'Similarity %', 'Time'];
      csvContent += headers.join(',') + '\r\n';
      data.forEach((row) => {
        const line = [
          `"${row.session_date ? formatDate(row.session_date) : ''}"`,
          `"${row.class_name || ''}"`,
          `"${row.section || ''}"`,
          `"${row.subject_code || ''} - ${row.subject_name || ''}"`,
          `"${row.teacher_name || ''}"`,
          `"${row.roll_number || ''}"`,
          `"${row.student_name || ''}"`,
          `"${row.status || ''}"`,
          `"${row.recognition_method || ''}"`,
          `"${row.similarity_score ? (Number(row.similarity_score) * 100).toFixed(1) + '%' : '-'}"`,
          `"${row.marked_at ? formatTime(row.marked_at) : ''}"`
        ];
        csvContent += line.join(',') + '\r\n';
      });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `attendance_report_${reportType}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showSuccess('CSV export downloaded successfully.');
  };

  return (
    <div className="page-wrapper">
      <div className="page-header">
        <div>
          <h1 className="page-title">Attendance Reports & Exports</h1>
          <p className="page-subtitle">Generate granular session reports, student aggregates, threshold analytics, and download PDF / CSV exports.</p>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={handleExportPDF}
            className="btn btn-secondary btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            title="Download formatted academic PDF report"
          >
            <FileDown size={16} /> Export to PDF
          </button>
          <button
            onClick={handleExportCSV}
            className="btn btn-primary btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            title="Download CSV spreadsheet"
          >
            <Download size={16} /> Export to CSV
          </button>
        </div>
      </div>

      {/* Report Type Selector Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        <button
          onClick={() => setReportType('detailed')}
          className={`btn btn-sm ${reportType === 'detailed' ? 'btn-primary' : 'btn-secondary'}`}
        >
          <Table size={16} /> Detailed Session Logs
        </button>
        <button
          onClick={() => setReportType('summary_by_student')}
          className={`btn btn-sm ${reportType === 'summary_by_student' ? 'btn-primary' : 'btn-secondary'}`}
        >
          <FileText size={16} /> Student Attendance Summary
        </button>
        <button
          onClick={() => setReportType('low_attendance')}
          className={`btn btn-sm ${reportType === 'low_attendance' ? 'btn-primary' : 'btn-secondary'}`}
        >
          <AlertTriangle size={16} /> Low Attendance Defaulters
        </button>
      </div>

      {/* Filter Controls */}
      <div className="filter-bar">
        {reportType !== 'low_attendance' && (
          <>
            <div className="filter-item">
              <label className="form-label" style={{ fontSize: '0.75rem', margin: 0 }}>Date From</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="form-input"
                style={{ fontSize: '0.8125rem' }}
              />
            </div>

            <div className="filter-item">
              <label className="form-label" style={{ fontSize: '0.75rem', margin: 0 }}>Date To</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="form-input"
                style={{ fontSize: '0.8125rem' }}
              />
            </div>
          </>
        )}

        <div className="filter-item">
          <label className="form-label" style={{ fontSize: '0.75rem', margin: 0 }}>Class Cohort</label>
          <select
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
            className="form-select"
            style={{ fontSize: '0.8125rem' }}
          >
            <option value="">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.class_name} ({c.section})
              </option>
            ))}
          </select>
        </div>

        {reportType !== 'low_attendance' && (
          <div className="filter-item">
            <label className="form-label" style={{ fontSize: '0.75rem', margin: 0 }}>Subject</label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="form-select"
              style={{ fontSize: '0.8125rem' }}
            >
              <option value="">All Subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.subject_code} - {s.subject_name}
                </option>
              ))}
            </select>
          </div>
        )}

        {reportType === 'detailed' && (
          <div className="filter-item">
            <label className="form-label" style={{ fontSize: '0.75rem', margin: 0 }}>Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="form-select"
              style={{ fontSize: '0.8125rem' }}
            >
              <option value="">All Statuses</option>
              <option value="PRESENT">PRESENT</option>
              <option value="ABSENT">ABSENT</option>
              <option value="LATE">LATE</option>
            </select>
          </div>
        )}

        <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
          <button onClick={fetchReport} className="btn btn-primary btn-sm" style={{ height: '36px' }}>
            <Filter size={14} /> Filter
          </button>
          {(dateFrom || dateTo || classId || subjectId || status || studentId) && (
            <button
              onClick={handleResetFilters}
              className="btn btn-secondary btn-sm"
              style={{ height: '36px' }}
              title="Reset all filters"
            >
              <RotateCcw size={14} /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Report Table */}
      {loading ? (
        <LoadingSkeleton rows={6} height="52px" />
      ) : data.length === 0 ? (
        <EmptyState
          title="No Attendance Logs"
          message="No records found matching your specified report parameters. Try adjusting the date range or cohort filters."
        />
      ) : reportType === 'summary_by_student' ? (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Roll No</th>
                <th>Class</th>
                <th>Sessions</th>
                <th>Present</th>
                <th>Absent</th>
                <th>Late</th>
                <th>Attendance %</th>
                <th>Compliance Status</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => {
                const pct = Number(row.attendance_percentage || 0);
                const isLow = pct < Number(row.low_attendance_threshold || 75);
                return (
                  <tr key={row.student_id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{row.full_name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{row.student_code}</div>
                    </td>
                    <td>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{row.roll_number}</span>
                    </td>
                    <td>{row.class_name} ({row.section})</td>
                    <td>{row.total_sessions}</td>
                    <td><span style={{ color: '#059669', fontWeight: 700 }}>{row.present_count}</span></td>
                    <td><span style={{ color: '#ef4444', fontWeight: 700 }}>{row.absent_count}</span></td>
                    <td><span>{row.late_count}</span></td>
                    <td>
                      <span style={{ fontWeight: 800, color: isLow ? '#ef4444' : '#059669' }}>
                        {pct}%
                      </span>
                    </td>
                    <td>
                      {isLow ? (
                        <Badge status="ERROR" label="LOW ATTENDANCE" />
                      ) : (
                        <Badge status="SUCCESS" label="GOOD STANDING" />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : reportType === 'low_attendance' ? (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Roll No</th>
                <th>Class</th>
                <th>Total Sessions</th>
                <th>Attended</th>
                <th>Attendance Rate</th>
                <th>Parent Name</th>
                <th>Parent Phone</th>
                <th>Alert Status</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.student_id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{row.full_name}</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{row.student_code}</div>
                  </td>
                  <td>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{row.roll_number}</span>
                  </td>
                  <td>{row.class_name} ({row.section})</td>
                  <td>{row.total_sessions}</td>
                  <td><span style={{ color: '#059669', fontWeight: 700 }}>{row.attended_sessions}</span></td>
                  <td>
                    <span style={{ fontWeight: 800, color: '#ef4444' }}>
                      {row.attendance_rate}%
                    </span>
                  </td>
                  <td>{row.parent_name || <span style={{ color: '#94a3b8' }}>N/A</span>}</td>
                  <td>{row.parent_phone || <span style={{ color: '#94a3b8' }}>N/A</span>}</td>
                  <td>
                    <Badge status="ERROR" label="CRITICAL DEFICIT" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Class</th>
                <th>Subject</th>
                <th>Student</th>
                <th>Status</th>
                <th>Method</th>
                <th>AI Similarity</th>
                <th>Marked At</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {formatDate(row.session_date)}
                  </td>
                  <td>{row.class_name} ({row.section})</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{row.subject_name}</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{row.subject_code}</div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{row.student_name}</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Roll: {row.roll_number || row.student_code}</div>
                  </td>
                  <td>
                    <Badge status={row.status} />
                  </td>
                  <td>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: row.recognition_method === 'AI' ? '#059669' : '#64748b' }}>
                      {row.recognition_method}
                    </span>
                  </td>
                  <td>
                    {row.similarity_score ? (
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: row.similarity_score >= 0.36 ? '#059669' : '#dc2626' }}>
                        {(Number(row.similarity_score) * 100).toFixed(1)}%
                      </span>
                    ) : (
                      <span style={{ color: '#94a3b8' }}>-</span>
                    )}
                  </td>
                  <td style={{ fontSize: '0.8125rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                    {formatTime(row.marked_at)}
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
