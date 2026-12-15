import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatTime, formatDate, formatDateTime } from './dateUtils';

/**
 * Common PDF styling helper functions
 */
function drawReportHeader(doc, { title, subtitle, filterSummary, stats }) {
  const pageWidth = doc.internal.pageSize.width;

  // Header background banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 56, 'F');

  // Emerald accent strip
  doc.setFillColor(16, 185, 129); // emerald-500
  doc.rect(0, 56, pageWidth, 3, 'F');

  // Organization / System title
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('AI GROUP ATTENDANCE MANAGEMENT SYSTEM', 20, 24);

  // Subtitle / Report name
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225); // slate-300
  doc.text(title.toUpperCase(), 20, 42);

  // Generation timestamp on right
  const nowStr = formatDateTime(new Date());
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(`Generated: ${nowStr}`, pageWidth - 20, 24, { align: 'right' });
  doc.text('Official Verified Academic Record', pageWidth - 20, 42, { align: 'right' });

  let currentY = 72;

  // Filter summary banner if provided
  if (filterSummary && filterSummary.length > 0) {
    doc.setFillColor(241, 245, 249); // slate-100
    doc.roundedRect(20, currentY, pageWidth - 40, 24, 3, 3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85); // slate-700
    doc.text('Applied Filters:', 28, currentY + 15);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(filterSummary.join('  |  '), 100, currentY + 15);
    currentY += 34;
  }

  // Quick Stats row if provided
  if (stats && stats.length > 0) {
    const cardWidth = (pageWidth - 40 - (stats.length - 1) * 10) / stats.length;
    stats.forEach((st, idx) => {
      const cardX = 20 + idx * (cardWidth + 10);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(cardX, currentY, cardWidth, 32, 3, 3, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      const valColor = st.color || [15, 23, 42];
      doc.setTextColor(valColor[0], valColor[1], valColor[2]);
      doc.text(String(st.value), cardX + 10, currentY + 16);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(st.label.toUpperCase(), cardX + 10, currentY + 26);
    });
    currentY += 42;
  }

  return currentY;
}

function attachFooter(doc) {
  const pageCount = doc.internal.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(20, pageHeight - 24, pageWidth - 20, pageHeight - 24);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      'AI Group Attendance System • Automated Face Recognition Verification • Confidential',
      20,
      pageHeight - 12
    );
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - 20, pageHeight - 12, { align: 'right' });
  }
}

/**
 * 1. Export Detailed Attendance Session Logs (Landscape)
 */
export function exportDetailedAttendancePDF({ data = [], filters = {} }) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  // Prepare filter summary
  const filterList = [];
  if (filters.dateFrom) filterList.push(`From: ${filters.dateFrom}`);
  if (filters.dateTo) filterList.push(`To: ${filters.dateTo}`);
  if (filters.className) filterList.push(`Class: ${filters.className}`);
  if (filters.subjectName) filterList.push(`Subject: ${filters.subjectName}`);
  if (filters.status) filterList.push(`Status: ${filters.status}`);
  if (filterList.length === 0) filterList.push('All Records (No Active Filters)');

  // Calculate statistics
  const total = data.length;
  const present = data.filter((r) => r.status === 'PRESENT').length;
  const absent = data.filter((r) => r.status === 'ABSENT').length;
  const late = data.filter((r) => r.status === 'LATE').length;
  const aiMarked = data.filter((r) => r.recognition_method === 'AI').length;

  const stats = [
    { label: 'Total Records', value: total, color: [15, 23, 42] },
    { label: 'Present', value: present, color: [5, 150, 105] },
    { label: 'Absent', value: absent, color: [220, 38, 38] },
    { label: 'Late', value: late, color: [217, 119, 6] },
    { label: 'AI Recognized', value: `${aiMarked} (${total > 0 ? Math.round((aiMarked / total) * 100) : 0}%)`, color: [37, 99, 235] }
  ];

  const startY = drawReportHeader(doc, {
    title: 'Detailed Attendance Session Logs',
    filterSummary: filterList,
    stats
  });

  const headers = [
    'Date',
    'Class',
    'Subject',
    'Teacher',
    'Roll No',
    'Student Name',
    'Status',
    'Method',
    'Similarity',
    'Marked At'
  ];

  const rows = data.map((row) => [
    row.session_date ? formatDate(row.session_date) : '-',
    `${row.class_name || ''} ${row.section ? '(' + row.section + ')' : ''}`.trim(),
    `${row.subject_code ? row.subject_code + ' - ' : ''}${row.subject_name || ''}`,
    row.teacher_name || 'System',
    row.roll_number || row.student_code || '-',
    row.student_name || 'Unknown',
    row.status || '-',
    row.recognition_method || '-',
    row.similarity_score ? `${(Number(row.similarity_score) * 100).toFixed(1)}%` : '-',
    row.marked_at ? formatTime(row.marked_at) : '-'
  ]);

  autoTable(doc, {
    startY,
    head: [headers],
    body: rows,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 4,
      font: 'helvetica',
      lineColor: [226, 232, 240],
      lineWidth: 0.5
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    },
    columnStyles: {
      0: { cellWidth: 55 },
      1: { cellWidth: 70 },
      2: { cellWidth: 110 },
      3: { cellWidth: 85 },
      4: { cellWidth: 55 },
      5: { cellWidth: 110 },
      6: { cellWidth: 55, fontStyle: 'bold' },
      7: { cellWidth: 50 },
      8: { cellWidth: 60 },
      9: { cellWidth: 60 }
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 6) {
        const val = String(data.cell.raw).toUpperCase();
        if (val === 'PRESENT') {
          data.cell.styles.textColor = [5, 150, 105];
        } else if (val === 'ABSENT') {
          data.cell.styles.textColor = [220, 38, 38];
        } else if (val === 'LATE') {
          data.cell.styles.textColor = [217, 119, 6];
        } else {
          data.cell.styles.textColor = [37, 99, 235];
        }
      }
    },
    margin: { top: 20, right: 20, bottom: 35, left: 20 }
  });

  attachFooter(doc);
  doc.save(`Attendance_Report_Detailed_${Date.now()}.pdf`);
}

/**
 * 2. Export Student Attendance Summary (Portrait)
 */
export function exportStudentSummaryPDF({ data = [], filters = {} }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  const filterList = [];
  if (filters.className) filterList.push(`Class: ${filters.className}`);
  if (filters.subjectName) filterList.push(`Subject: ${filters.subjectName}`);
  if (filterList.length === 0) filterList.push('All Enrolled Cohorts');

  const totalStudents = data.length;
  const defaulters = data.filter((r) => Number(r.attendance_percentage || 0) < Number(r.low_attendance_threshold || 75)).length;
  const inGoodStanding = totalStudents - defaulters;
  const avgAttendance = totalStudents > 0
    ? (data.reduce((acc, r) => acc + Number(r.attendance_percentage || 0), 0) / totalStudents).toFixed(1)
    : '0.0';

  const stats = [
    { label: 'Students', value: totalStudents, color: [15, 23, 42] },
    { label: 'Good Standing', value: inGoodStanding, color: [5, 150, 105] },
    { label: 'Low Attendance', value: defaulters, color: [220, 38, 38] },
    { label: 'Avg Attendance', value: `${avgAttendance}%`, color: [37, 99, 235] }
  ];

  const startY = drawReportHeader(doc, {
    title: 'Student Attendance Summary & Compliance',
    filterSummary: filterList,
    stats
  });

  const headers = [
    'Student Name',
    'Roll No',
    'Class',
    'Sessions',
    'Present',
    'Absent',
    'Late',
    'Attendance %',
    'Compliance'
  ];

  const rows = data.map((row) => {
    const pct = Number(row.attendance_percentage || 0);
    const threshold = Number(row.low_attendance_threshold || 75);
    const isLow = pct < threshold;

    return [
      row.full_name || 'Unknown',
      row.roll_number || row.student_code || '-',
      `${row.class_name || ''} ${row.section ? '(' + row.section + ')' : ''}`.trim(),
      row.total_sessions || 0,
      row.present_count || 0,
      row.absent_count || 0,
      row.late_count || 0,
      `${pct}%`,
      isLow ? 'DEFICIT ALERT' : 'GOOD STANDING'
    ];
  });

  autoTable(doc, {
    startY,
    head: [headers],
    body: rows,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 4.5,
      font: 'helvetica',
      lineColor: [226, 232, 240],
      lineWidth: 0.5
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    },
    columnStyles: {
      0: { cellWidth: 120 },
      1: { cellWidth: 55 },
      2: { cellWidth: 70 },
      3: { cellWidth: 45, halign: 'center' },
      4: { cellWidth: 42, halign: 'center', textColor: [5, 150, 105], fontStyle: 'bold' },
      5: { cellWidth: 42, halign: 'center', textColor: [220, 38, 38], fontStyle: 'bold' },
      6: { cellWidth: 38, halign: 'center' },
      7: { cellWidth: 65, halign: 'center', fontStyle: 'bold' },
      8: { cellWidth: 78, halign: 'center', fontStyle: 'bold' }
    },
    didParseCell: (data) => {
      if (data.section === 'body') {
        const row = data.row.raw;
        const compliance = String(row[8]);
        if (data.column.index === 7 || data.column.index === 8) {
          if (compliance === 'DEFICIT ALERT') {
            data.cell.styles.textColor = [220, 38, 38];
          } else {
            data.cell.styles.textColor = [5, 150, 105];
          }
        }
      }
    },
    margin: { top: 20, right: 20, bottom: 35, left: 20 }
  });

  attachFooter(doc);
  doc.save(`Attendance_Summary_Report_${Date.now()}.pdf`);
}

/**
 * 3. Export Low Attendance Defaulters Report (Portrait)
 */
export function exportLowAttendancePDF({ data = [], filters = {} }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  const filterList = [];
  if (filters.className) filterList.push(`Class: ${filters.className}`);
  filterList.push('Defaulters Below Mandatory Threshold (< 75%)');

  const stats = [
    { label: 'Defaulters Found', value: data.length, color: [220, 38, 38] },
    { label: 'Action Required', value: 'Guardian Notice', color: [217, 119, 6] }
  ];

  const startY = drawReportHeader(doc, {
    title: 'Low Attendance & Defaulters Notice Report',
    filterSummary: filterList,
    stats
  });

  const headers = [
    'Student Name',
    'Roll No',
    'Class',
    'Total',
    'Attended',
    'Rate %',
    'Parent Contact',
    'Parent Phone'
  ];

  const rows = data.map((row) => [
    row.full_name || 'Unknown',
    row.roll_number || row.student_code || '-',
    `${row.class_name || ''} ${row.section ? '(' + row.section + ')' : ''}`.trim(),
    row.total_sessions || 0,
    row.attended_sessions || 0,
    `${row.attendance_rate || 0}%`,
    row.parent_name || 'Not on file',
    row.parent_phone || '-'
  ]);

  autoTable(doc, {
    startY,
    head: [headers],
    body: rows,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 4.5,
      font: 'helvetica',
      lineColor: [226, 232, 240],
      lineWidth: 0.5
    },
    headStyles: {
      fillColor: [185, 28, 28], // red-700
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5
    },
    alternateRowStyles: {
      fillColor: [254, 242, 242] // red-50
    },
    columnStyles: {
      0: { cellWidth: 110 },
      1: { cellWidth: 55 },
      2: { cellWidth: 70 },
      3: { cellWidth: 42, halign: 'center' },
      4: { cellWidth: 46, halign: 'center' },
      5: { cellWidth: 55, halign: 'center', textColor: [220, 38, 38], fontStyle: 'bold' },
      6: { cellWidth: 95 },
      7: { cellWidth: 82 }
    },
    margin: { top: 20, right: 20, bottom: 35, left: 20 }
  });

  attachFooter(doc);
  doc.save(`Low_Attendance_Defaulters_Report_${Date.now()}.pdf`);
}

/**
 * 4. Export Single Session Inspection Sheet (Portrait)
 * Used when viewing a session in Teacher History or Admin Attendance Management
 */
export function exportSessionDetailsPDF({ session, records = [] }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  const dateStr = session.session_date ? String(session.session_date).split('T')[0] : new Date().toISOString().split('T')[0];
  const className = `${session.class_name || ''} ${session.section ? '(' + session.section + ')' : ''}`.trim();
  const subjectName = `${session.subject_code ? session.subject_code + ' - ' : ''}${session.subject_name || ''}`;

  const total = records.length;
  const present = records.filter((r) => r.status === 'PRESENT').length;
  const absent = records.filter((r) => r.status === 'ABSENT').length;
  const rate = total > 0 ? Math.round((present / total) * 100) : 0;

  const stats = [
    { label: 'Total Enrolled', value: total, color: [15, 23, 42] },
    { label: 'Present', value: present, color: [5, 150, 105] },
    { label: 'Absent', value: absent, color: [220, 38, 38] },
    { label: 'Attendance Rate', value: `${rate}%`, color: [37, 99, 235] }
  ];

  const filterList = [
    `Date: ${dateStr}`,
    `Class: ${className}`,
    `Subject: ${subjectName}`,
    `Status: ${session.status || 'FINALIZED'}`
  ];

  const startY = drawReportHeader(doc, {
    title: `Session Attendance Sheet #${session.id || ''}`,
    filterSummary: filterList,
    stats
  });

  const headers = ['Roll No', 'Student Name', 'Status', 'Verification', 'AI Similarity', 'Marked At'];

  const rows = records.map((r) => [
    r.roll_number || r.student_code || '-',
    r.student_name || r.full_name || 'Unknown',
    r.status || 'ABSENT',
    r.recognition_method || 'MANUAL',
    r.similarity_score ? `${(Number(r.similarity_score) * 100).toFixed(1)}%` : '-',
    r.marked_at ? formatTime(r.marked_at) : '-'
  ]);

  autoTable(doc, {
    startY,
    head: [headers],
    body: rows,
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 5,
      font: 'helvetica',
      lineColor: [226, 232, 240],
      lineWidth: 0.5
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    },
    columnStyles: {
      0: { cellWidth: 70 },
      1: { cellWidth: 160 },
      2: { cellWidth: 80, fontStyle: 'bold' },
      3: { cellWidth: 80 },
      4: { cellWidth: 75, halign: 'center' },
      5: { cellWidth: 90, halign: 'center' }
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 2) {
        const val = String(data.cell.raw).toUpperCase();
        if (val === 'PRESENT') {
          data.cell.styles.textColor = [5, 150, 105];
        } else if (val === 'ABSENT') {
          data.cell.styles.textColor = [220, 38, 38];
        } else if (val === 'LATE') {
          data.cell.styles.textColor = [217, 119, 6];
        }
      }
    },
    margin: { top: 20, right: 20, bottom: 35, left: 20 }
  });

  attachFooter(doc);
  doc.save(`Session_${session.id || 'record'}_Attendance_${dateStr}.pdf`);
}

/**
 * 5. Export Teacher Sessions History Table (Landscape)
 */
export function exportTeacherSessionsPDF(sessions = []) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  const totalSessions = sessions.length;
  const totalPresentSum = sessions.reduce((acc, s) => acc + Number(s.total_present || 0), 0);
  const totalAbsentSum = sessions.reduce((acc, s) => acc + Number(s.total_absent || 0), 0);
  const totalEnrolled = sessions.reduce((acc, s) => acc + Number(s.total_students || 0), 0);

  const stats = [
    { label: 'Total Sessions Captured', value: totalSessions, color: [15, 23, 42] },
    { label: 'Total Present Headcount', value: totalPresentSum, color: [5, 150, 105] },
    { label: 'Total Absent Headcount', value: totalAbsentSum, color: [220, 38, 38] },
    { label: 'Total Enrolled Cohort', value: totalEnrolled, color: [37, 99, 235] }
  ];

  const startY = drawReportHeader(doc, {
    title: 'Teacher Attendance Sessions History',
    filterSummary: ['All Historical Captured Attendance Sessions'],
    stats
  });

  const headers = [
    'Date',
    'Subject Code',
    'Subject Name',
    'Class Cohort',
    'Status',
    'Present',
    'Absent',
    'Unknown Faces',
    'Total Enrolled',
    'Attendance %'
  ];

  const rows = sessions.map((s) => {
    const present = Number(s.total_present || 0);
    const total = Number(s.total_students || 0);
    const pct = total > 0 ? Math.round((present / total) * 100) : 0;

    return [
      s.session_date ? formatDate(s.session_date) : '-',
      s.subject_code || '-',
      s.subject_name || '-',
      `${s.class_name || ''} ${s.section ? '(' + s.section + ')' : ''}`.trim(),
      s.status || 'SUBMITTED',
      present,
      s.total_absent || 0,
      s.total_unknown || 0,
      total,
      `${pct}%`
    ];
  });

  autoTable(doc, {
    startY,
    head: [headers],
    body: rows,
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 4.5,
      font: 'helvetica',
      lineColor: [226, 232, 240],
      lineWidth: 0.5
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    },
    columnStyles: {
      0: { cellWidth: 65 },
      1: { cellWidth: 70 },
      2: { cellWidth: 140 },
      3: { cellWidth: 90 },
      4: { cellWidth: 75, fontStyle: 'bold' },
      5: { cellWidth: 50, halign: 'center', textColor: [5, 150, 105], fontStyle: 'bold' },
      6: { cellWidth: 50, halign: 'center', textColor: [220, 38, 38], fontStyle: 'bold' },
      7: { cellWidth: 65, halign: 'center' },
      8: { cellWidth: 65, halign: 'center' },
      9: { cellWidth: 70, halign: 'center', fontStyle: 'bold' }
    },
    margin: { top: 20, right: 20, bottom: 35, left: 20 }
  });

  attachFooter(doc);
  doc.save(`Teacher_Sessions_History_${Date.now()}.pdf`);
}
