const nodemailer = require('nodemailer');

// Active Email & SMTP Configuration
let emailConfig = {
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '465', 10),
  secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : true,
  user: process.env.SMTP_USER || 'attendence445@gmail.com',
  password: (process.env.SMTP_PASSWORD || '').replace(/\s+/g, ''),
  from: process.env.SMTP_FROM || 'AI Group Attendance <attendence445@gmail.com>',
  adminEmail: process.env.ADMIN_NOTIFICATION_EMAIL || 'attendence445@gmail.com',
  absenceAlertsEnabled: process.env.EMAIL_ABSENCE_ALERTS !== 'false',
  sessionReportsEnabled: process.env.EMAIL_SESSION_REPORTS !== 'false'
};

let cachedTransporter = null;

/**
 * Re-initialize or retrieve the Nodemailer transporter
 */
function getTransporter() {
  if (!emailConfig.user || !emailConfig.password) {
    return null;
  }

  if (cachedTransporter) {
    return cachedTransporter;
  }

  try {
    cachedTransporter = nodemailer.createTransport({
      host: emailConfig.host,
      port: emailConfig.port,
      secure: emailConfig.secure, // true for 465, false for 587
      auth: {
        user: emailConfig.user,
        pass: emailConfig.password
      },
      tls: {
        rejectUnauthorized: false
      }
    });
    return cachedTransporter;
  } catch (err) {
    console.error('[EMAIL_TRANSPORTER_INIT_ERROR]', err.message);
    return null;
  }
}

/**
 * Update Email / SMTP configuration in memory
 */
function updateEmailConfig(newConfig = {}) {
  if (newConfig.host) emailConfig.host = String(newConfig.host).trim();
  if (newConfig.port) {
    emailConfig.port = parseInt(newConfig.port, 10);
    emailConfig.secure = emailConfig.port === 465;
  }
  if (newConfig.user) emailConfig.user = String(newConfig.user).trim();
  if (newConfig.password !== undefined) {
    emailConfig.password = String(newConfig.password).replace(/\s+/g, '').trim();
  }
  if (newConfig.from) emailConfig.from = String(newConfig.from).trim();
  if (newConfig.adminEmail) emailConfig.adminEmail = String(newConfig.adminEmail).trim();
  if (newConfig.absenceAlertsEnabled !== undefined) {
    emailConfig.absenceAlertsEnabled = Boolean(newConfig.absenceAlertsEnabled);
  }
  if (newConfig.sessionReportsEnabled !== undefined) {
    emailConfig.sessionReportsEnabled = Boolean(newConfig.sessionReportsEnabled);
  }

  // Clear cached transporter so next call builds with new credentials
  cachedTransporter = null;
}

/**
 * Get current safe configuration for display
 */
function getSafeEmailConfig() {
  return {
    host: emailConfig.host,
    port: emailConfig.port,
    secure: emailConfig.secure,
    user: emailConfig.user,
    from: emailConfig.from,
    adminEmail: emailConfig.adminEmail,
    absenceAlertsEnabled: emailConfig.absenceAlertsEnabled,
    sessionReportsEnabled: emailConfig.sessionReportsEnabled,
    hasPassword: Boolean(emailConfig.password && emailConfig.password.length > 0)
  };
}

/**
 * Verify SMTP connection and credentials
 */
async function verifySmtp() {
  if (!emailConfig.user) {
    return {
      connected: false,
      status: 'CONFIG_MISSING',
      message: 'Sender email (attendence445@gmail.com) is not configured.'
    };
  }

  if (!emailConfig.password) {
    return {
      connected: false,
      status: 'APP_PASSWORD_REQUIRED',
      message: `Google App Password is required for ${emailConfig.user} to send live automated emails. Please enter your 16-character App Password in Settings or backend/.env.`
    };
  }

  const transporter = getTransporter();
  if (!transporter) {
    return {
      connected: false,
      status: 'INIT_ERROR',
      message: 'Failed to create nodemailer transporter.'
    };
  }

  try {
    await transporter.verify();
    return {
      connected: true,
      status: 'CONNECTED',
      message: `Successfully connected & authenticated with ${emailConfig.host} as ${emailConfig.user}`
    };
  } catch (err) {
    console.error('[SMTP_VERIFY_ERROR]', err.message);
    let friendlyMessage = err.message;
    if (err.message.includes('535-5.7.8') || err.message.includes('Username and Password not accepted')) {
      friendlyMessage = `Google rejected authentication for ${emailConfig.user}. Gmail requires a 16-character "App Password" (not regular account password). Go to Google Account > Security > 2-Step Verification > App passwords to generate one.`;
    }
    return {
      connected: false,
      status: 'AUTH_FAILED',
      message: friendlyMessage
    };
  }
}

/**
 * Send raw HTML / text email
 */
async function sendMail({ to, subject, html, text }) {
  if (!to) {
    console.warn('[EMAIL_SKIPPED] Missing recipient "to" address.');
    return { success: false, error: 'Recipient email address is required.' };
  }

  const transporter = getTransporter();

  if (!transporter) {
    console.warn(`[EMAIL_SERVICE: APP PASSWORD NEEDED] Target: ${to} | Subject: "${subject}". Live dispatch waiting for Gmail App Password for ${emailConfig.user}.`);
    return {
      success: false,
      simulated: true,
      to,
      subject,
      error: `Gmail App Password not configured for ${emailConfig.user}. Live email dispatch is waiting for a 16-character Google App Password in Settings or backend/.env.`
    };
  }

  try {
    const fromAddress = emailConfig.from || `AI Group Attendance <${emailConfig.user}>`;
    const plainText = text || (html ? html.replace(/<[^>]*>?/gm, '') : '');

    const info = await transporter.sendMail({
      from: fromAddress,
      to,
      subject,
      text: plainText,
      html
    });

    console.log(`[EMAIL_SENT_SUCCESS] MessageId: ${info.messageId} | To: ${to} | Subject: "${subject}"`);
    return {
      success: true,
      messageId: info.messageId,
      to
    };
  } catch (err) {
    console.error(`[EMAIL_SEND_ERROR] To: ${to} | Subject: "${subject}" | Error:`, err.message);
    return {
      success: false,
      error: err.message
    };
  }
}

/**
 * Send automated absence alert email to parent / guardian
 */
async function sendAbsenceNotificationEmail(parentEmail, parentName, studentName, sessionDate, subjectName) {
  if (!emailConfig.absenceAlertsEnabled) {
    console.log(`[ABSENCE_ALERT_DISABLED] Automated parent absence emails are disabled in system settings.`);
    return { success: false, message: 'Absence alerts disabled in settings' };
  }

  if (!parentEmail || parentEmail.trim() === '') {
    console.warn(`[ABSENCE_ALERT_SKIPPED] No parent email registered for student: "${studentName}"`);
    return { success: false, message: 'No parent email provided' };
  }

  const cleanParentEmail = parentEmail.trim();
  const subject = `🚨 Attendance Notice: ${studentName} Marked Absent on ${sessionDate}`;

  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <title>Attendance Notice</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 24px; color: #1e293b; }
        .wrapper { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.08); border: 1px solid #e2e8f0; }
        .banner { background: linear-gradient(135deg, #dc2626 0%, #991b1b 100%); color: #ffffff; padding: 28px 24px; text-align: center; }
        .banner h1 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px; }
        .banner p { margin: 6px 0 0; opacity: 0.92; font-size: 14px; }
        .body-content { padding: 28px 24px; line-height: 1.6; }
        .notice-card { background: #fef2f2; border-left: 5px solid #dc2626; border-radius: 8px; padding: 18px; margin: 20px 0; }
        .info-row { display: flex; justify-content: space-between; align-items: center; padding: 6px 0; border-bottom: 1px dashed #fecaca; }
        .info-row:last-child { border-bottom: none; }
        .label { font-size: 13px; font-weight: 600; color: #64748b; }
        .value { font-size: 14px; font-weight: 700; color: #0f172a; }
        .badge-absent { display: inline-block; background: #dc2626; color: #ffffff; padding: 4px 12px; border-radius: 999px; font-weight: 800; font-size: 12px; letter-spacing: 0.5px; }
        .notes { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; font-size: 13px; color: #475569; margin-top: 18px; }
        .footer { background: #f8fafc; padding: 20px 24px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; text-align: center; }
      </style>
    </head>
    <body>
      <div class="wrapper">
        <div class="banner">
          <h1>🚨 ATTENDANCE NOTICE - ABSENCE ALERT</h1>
          <p>Institutional Automated Alert System</p>
        </div>
        <div class="body-content">
          <p style="font-size: 15px; margin-top: 0;">
            Dear <strong>${parentName || 'Parent / Guardian'}</strong>,
          </p>
          <p style="font-size: 14px; color: #475569;">
            This is an automated notification from the <strong>AI Group Attendance Management System</strong> regarding the attendance record of your ward:
          </p>

          <div class="notice-card">
            <div class="info-row">
              <span class="label">👤 Student Name:</span>
              <span class="value">${studentName}</span>
            </div>
            <div class="info-row">
              <span class="label">📚 Course / Subject:</span>
              <span class="value">${subjectName || 'Scheduled Class'}</span>
            </div>
            <div class="info-row">
              <span class="label">📅 Session Date:</span>
              <span class="value">${sessionDate}</span>
            </div>
            <div class="info-row">
              <span class="label">⚠️ Recorded Status:</span>
              <span class="badge-absent">ABSENT</span>
            </div>
          </div>

          <div class="notes">
            <strong>Institutional Policy Note:</strong> If this was an excused absence due to illness or pre-arranged leave, please ensure formal leave documentation is submitted to the class faculty coordinator.
          </div>
        </div>

        <div class="footer">
          <p style="margin: 0; font-weight: 600; color: #334155;">AI Group Attendance Management System</p>
          <p style="margin: 4px 0 0;">Automated Notification Dispatcher | Sent from ${emailConfig.user}</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendMail({
    to: cleanParentEmail,
    subject,
    html
  });
}

/**
 * Send Session Finalized Summary Report to Faculty / Institutional Admin email
 */
async function sendSessionFinalizedEmail({ to, subjectName, className, sessionDate, totalStudents, totalPresent, totalAbsent }) {
  if (!emailConfig.sessionReportsEnabled) {
    console.log(`[SESSION_REPORT_DISABLED] Session finalized email reports are disabled in system settings.`);
    return { success: false, message: 'Session reports disabled in settings' };
  }

  const targetEmail = to || emailConfig.adminEmail || 'attendence445@gmail.com';
  if (!targetEmail) {
    return { success: false, message: 'No target admin/faculty email configured' };
  }

  const total = Number(totalStudents) || 0;
  const present = Number(totalPresent) || 0;
  const absent = Number(totalAbsent) || 0;
  const presentPct = total > 0 ? ((present / total) * 100).toFixed(1) : '0.0';
  const absentPct = total > 0 ? ((absent / total) * 100).toFixed(1) : '0.0';

  const subject = `📋 Attendance Session Finalized: ${subjectName || 'Class'} (${className || 'All'}) - ${sessionDate}`;

  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <title>Attendance Session Finalized</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 24px; color: #1e293b; }
        .wrapper { max-width: 620px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.08); border: 1px solid #e2e8f0; }
        .banner { background: linear-gradient(135deg, #2563eb 0%, #1e40af 100%); color: #ffffff; padding: 28px 24px; text-align: center; }
        .banner h1 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px; }
        .banner p { margin: 6px 0 0; opacity: 0.92; font-size: 14px; }
        .body-content { padding: 28px 24px; line-height: 1.6; }
        .stats-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 24px 0; text-align: center; }
        .stat-card { border-radius: 8px; padding: 14px; border: 1px solid #e2e8f0; background: #f8fafc; }
        .stat-val { font-size: 26px; font-weight: 800; }
        .stat-lbl { font-size: 11px; text-transform: uppercase; font-weight: 700; color: #64748b; margin-top: 4px; }
        .table-info { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px; }
        .table-info td { padding: 8px 12px; border-bottom: 1px solid #e2e8f0; }
        .table-info td:first-child { color: #64748b; font-weight: 600; width: 35%; }
        .table-info td:last-child { font-weight: 700; color: #0f172a; }
        .footer { background: #f8fafc; padding: 20px 24px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; text-align: center; }
      </style>
    </head>
    <body>
      <div class="wrapper">
        <div class="banner">
          <h1>📋 ATTENDANCE SESSION FINALIZED</h1>
          <p>Institutional Verification & Audit Report</p>
        </div>
        <div class="body-content">
          <p style="font-size: 14px; color: #475569; margin-top: 0;">
            The attendance session detailed below has been formally reviewed, verified by the faculty coordinator, and finalized into the institutional database.
          </p>

          <table class="table-info">
            <tr>
              <td>Class / Section:</td>
              <td>${className || 'N/A'}</td>
            </tr>
            <tr>
              <td>Subject:</td>
              <td>${subjectName || 'N/A'}</td>
            </tr>
            <tr>
              <td>Session Date:</td>
              <td>${sessionDate}</td>
            </tr>
            <tr>
              <td>Finalized Timestamp:</td>
              <td>${new Date().toLocaleString()}</td>
            </tr>
          </table>

          <div class="stats-grid">
            <div class="stat-card">
              <div class="stat-val" style="color: #0f172a;">${total}</div>
              <div class="stat-lbl">Total Enrolled</div>
            </div>
            <div class="stat-card" style="background: #ecfdf5; border-color: #a7f3d0;">
              <div class="stat-val" style="color: #059669;">${present}</div>
              <div class="stat-lbl" style="color: #047857;">Present (${presentPct}%)</div>
            </div>
            <div class="stat-card" style="background: #fef2f2; border-color: #fecaca;">
              <div class="stat-val" style="color: #dc2626;">${absent}</div>
              <div class="stat-lbl" style="color: #991b1b;">Absent (${absentPct}%)</div>
            </div>
          </div>

          <p style="font-size: 13px; color: #64748b; margin-bottom: 0;">
            Automated email notices have been dispatched to registered parent / guardian email addresses for absent students.
          </p>
        </div>

        <div class="footer">
          <p style="margin: 0; font-weight: 600; color: #334155;">AI Group Attendance Management System</p>
          <p style="margin: 4px 0 0;">Institutional Audit & Reporting Service</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendMail({
    to: targetEmail,
    subject,
    html
  });
}

/**
 * Send Account Registration / Welcome Email
 */
async function sendRegistrationEmail(user, tempPassword = null) {
  const subject = 'Welcome to AI Group Attendance Management System';
  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: Arial, sans-serif; padding: 20px; color: #1e293b; background: #f8fafc;">
      <div style="max-width: 540px; margin: 0 auto; background: #ffffff; padding: 24px; border-radius: 10px; border: 1px solid #e2e8f0;">
        <h2 style="color: #059669; margin-top: 0;">Welcome, ${user.full_name}!</h2>
        <p>Your institutional account has been created on the AI Group Attendance Management platform.</p>
        <p><strong>Role:</strong> ${user.role}</p>
        <p><strong>Login Email:</strong> ${user.email}</p>
        ${tempPassword ? `<p><strong>Temporary Password:</strong> <code style="background: #f1f5f9; padding: 4px 8px; border-radius: 4px;">${tempPassword}</code></p>` : ''}
        <p>Please log in to register your facial biometrics if you are a student, or manage classes if you are faculty.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">AI Group Attendance Management System</p>
      </div>
    </body>
    </html>
  `;
  return sendMail({ to: user.email, subject, html });
}

/**
 * Send Password Reset Email
 */
async function sendPasswordResetEmail(user, resetUrl) {
  const subject = 'Password Reset Request - AI Group Attendance System';
  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: Arial, sans-serif; padding: 20px; color: #1e293b; background: #f8fafc;">
      <div style="max-width: 540px; margin: 0 auto; background: #ffffff; padding: 24px; border-radius: 10px; border: 1px solid #e2e8f0;">
        <h2 style="color: #2563eb; margin-top: 0;">Password Reset Request</h2>
        <p>Hello <strong>${user.full_name}</strong>,</p>
        <p>A password reset was requested for your institutional account. Click the button below to set a new password:</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; display: inline-block;">
            Reset My Password
          </a>
        </p>
        <p style="font-size: 13px; color: #64748b;">This link is valid for 1 hour. If you did not request this, please ignore this email.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">AI Group Attendance Management System</p>
      </div>
    </body>
    </html>
  `;
  return sendMail({ to: user.email, subject, html });
}

/**
 * Send Test Email to verify connection and delivery
 */
async function testEmailService(targetEmail) {
  const recipient = targetEmail || emailConfig.adminEmail || 'attendence445@gmail.com';
  const subject = '⚡ AI Attendance System - Email Channel Verification';

  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <title>Email Channel Verified</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; padding: 24px; color: #1e293b; }
        .wrapper { max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.08); border: 1px solid #e2e8f0; }
        .banner { background: #059669; color: #ffffff; padding: 24px; text-align: center; }
        .banner h2 { margin: 0; font-size: 20px; font-weight: 700; }
        .content { padding: 24px; line-height: 1.6; }
        .badge { display: inline-block; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; padding: 6px 14px; border-radius: 999px; font-weight: 700; font-size: 13px; }
        .info-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin: 18px 0; font-size: 13px; }
        .footer { background: #f8fafc; padding: 16px 24px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; text-align: center; }
      </style>
    </head>
    <body>
      <div class="wrapper">
        <div class="banner">
          <h2>✅ Email Automation Successfully Verified!</h2>
        </div>
        <div class="content">
          <p style="margin-top: 0;">Hello,</p>
          <p>This test email confirms that your institutional <strong>AI Group Attendance Automated Mail Service</strong> is fully operational!</p>
          
          <div style="text-align: center; margin: 16px 0;">
            <span class="badge">Timestamp: ${new Date().toLocaleString()}</span>
          </div>

          <div class="info-box">
            <div><strong>Active Sender:</strong> ${emailConfig.user}</div>
            <div style="margin-top: 4px;"><strong>SMTP Gateway:</strong> ${emailConfig.host}:${emailConfig.port}</div>
            <div style="margin-top: 4px;"><strong>Target Recipient:</strong> ${recipient}</div>
          </div>

          <p style="font-size: 14px; color: #475569;">
            Absence notices and attendance session summaries will now be dispatched automatically through this authenticated email channel.
          </p>
        </div>
        <div class="footer">
          AI Group Attendance Management System &bull; Automated Mail Gateway
        </div>
      </div>
    </body>
    </html>
  `;

  return sendMail({
    to: recipient,
    subject,
    html
  });
}

module.exports = {
  getSafeEmailConfig,
  updateEmailConfig,
  verifySmtp,
  sendMail,
  sendRegistrationEmail,
  sendPasswordResetEmail,
  sendAbsenceNotificationEmail,
  sendSessionFinalizedEmail,
  testEmailService
};
