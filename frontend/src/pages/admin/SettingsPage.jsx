import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import {
  Cpu,
  Mail,
  Database,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Send,
  Key,
  ShieldCheck,
  Eye,
  EyeOff,
  HelpCircle,
  Server
} from 'lucide-react';

export default function SettingsPage() {
  const [threshold, setThreshold] = useState(0.36);
  const [defaultLowAttendance, setDefaultLowAttendance] = useState(75.0);

  // Email Automation States
  const [senderEmail, setSenderEmail] = useState('attendence445@gmail.com');
  const [adminNotificationEmail, setAdminNotificationEmail] = useState('attendence445@gmail.com');
  const [smtpPassword, setSmtpPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailAbsenceAlerts, setEmailAbsenceAlerts] = useState(true);
  const [emailSessionReports, setEmailSessionReports] = useState(true);

  // Email Status & Testing States
  const [emailStatus, setEmailStatus] = useState('CHECKING'); // CHECKING | CONNECTED | APP_PASSWORD_REQUIRED | AUTH_FAILED | ERROR
  const [statusMessage, setStatusMessage] = useState('');
  const [hasPasswordConfigured, setHasPasswordConfigured] = useState(false);
  const [testRecipient, setTestRecipient] = useState('attendence445@gmail.com');
  const [testingEmail, setTestingEmail] = useState(false);
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const { showSuccess, showError } = useToast();

  const fetchSettingsAndEmailStatus = async () => {
    setRefreshingStatus(true);
    try {
      // 1. Fetch system settings
      const settingsRes = await api.get('/settings');
      if (settingsRes.data?.data) {
        const s = settingsRes.data.data;
        if (s.faceRecognitionThreshold !== undefined) setThreshold(s.faceRecognitionThreshold);
        if (s.defaultThreshold !== undefined) setDefaultLowAttendance(s.defaultThreshold);
        if (s.senderEmail) setSenderEmail(s.senderEmail);
        if (s.adminNotificationEmail) {
          setAdminNotificationEmail(s.adminNotificationEmail);
          setTestRecipient(s.adminNotificationEmail);
        }
        if (s.emailAbsenceAlerts !== undefined) setEmailAbsenceAlerts(s.emailAbsenceAlerts);
        if (s.emailSessionReports !== undefined) setEmailSessionReports(s.emailSessionReports);
      }

      // 2. Fetch email automation health
      const statusRes = await api.get('/settings/email-status');
      if (statusRes.data?.success) {
        const data = statusRes.data;
        setHasPasswordConfigured(Boolean(data.has_password));
        setStatusMessage(data.message || '');
        if (data.connected) {
          setEmailStatus('CONNECTED');
        } else if (data.status === 'APP_PASSWORD_REQUIRED' || !data.has_password) {
          setEmailStatus('APP_PASSWORD_REQUIRED');
        } else if (data.status === 'AUTH_FAILED') {
          setEmailStatus('AUTH_FAILED');
        } else {
          setEmailStatus('ERROR');
        }
      } else {
        setEmailStatus('ERROR');
      }
    } catch (err) {
      setEmailStatus('ERROR');
      setStatusMessage(err.response?.data?.message || err.message);
    } finally {
      setRefreshingStatus(false);
    }
  };

  useEffect(() => {
    fetchSettingsAndEmailStatus();
  }, []);

  const handleSaveSettings = async (e) => {
    if (e) e.preventDefault();
    setSavingSettings(true);
    try {
      localStorage.setItem('system_recognition_threshold', String(threshold));
      localStorage.setItem('default_low_attendance_threshold', String(defaultLowAttendance));

      const payload = {
        faceRecognitionThreshold: threshold,
        defaultThreshold: defaultLowAttendance,
        senderEmail: senderEmail.trim(),
        adminNotificationEmail: adminNotificationEmail.trim(),
        emailAbsenceAlerts,
        emailSessionReports,
        smtpHost: 'smtp.gmail.com',
        smtpPort: 465
      };

      if (smtpPassword.trim()) {
        payload.smtpPassword = smtpPassword.trim();
      }

      await api.put('/settings', payload);
      showSuccess('System parameters & Email Automation settings saved successfully.');
      setSmtpPassword('');
      fetchSettingsAndEmailStatus();
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to update settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTestEmail = async () => {
    const target = testRecipient.trim() || adminNotificationEmail.trim() || senderEmail.trim();
    if (!target) {
      showError('Please enter a recipient email address to send the test alert.');
      return;
    }

    setTestingEmail(true);
    try {
      const res = await api.post('/settings/test-email', { email: target });
      if (res.data?.success) {
        showSuccess(`Test email sent successfully to ${target}! Check your inbox.`);
        fetchSettingsAndEmailStatus();
      } else {
        showError(res.data?.message || 'Failed to dispatch email.');
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      showError(msg);
    } finally {
      setTestingEmail(false);
    }
  };

  return (
    <div className="page-wrapper" style={{ maxWidth: '880px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">System Settings & Email Automation</h1>
          <p className="page-subtitle">
            Configure automated Gmail SMTP delivery, parent absence notifications, faculty session summaries, and AI face biometrics.
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {/* Email & SMTP Automation Settings Card */}
        <div className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: '38px',
                height: '38px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff'
              }}>
                <Mail size={20} />
              </div>
              <div>
                <h3 className="card-title" style={{ margin: 0 }}>Automated Email Service (Gmail SMTP)</h3>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Institutional Alerts &bull; Sender: <strong>{senderEmail}</strong>
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '4px 12px',
                borderRadius: '999px',
                fontSize: '0.75rem',
                fontWeight: 600,
                backgroundColor:
                  emailStatus === 'CONNECTED' ? '#ecfdf5' :
                  emailStatus === 'APP_PASSWORD_REQUIRED' ? '#fffbeb' :
                  emailStatus === 'CHECKING' ? '#f8fafc' : '#fef2f2',
                color:
                  emailStatus === 'CONNECTED' ? '#059669' :
                  emailStatus === 'APP_PASSWORD_REQUIRED' ? '#b45309' :
                  emailStatus === 'CHECKING' ? '#64748b' : '#dc2626',
                border: `1px solid ${
                  emailStatus === 'CONNECTED' ? '#a7f3d0' :
                  emailStatus === 'APP_PASSWORD_REQUIRED' ? '#fde68a' :
                  '#e2e8f0'
                }`
              }}>
                {emailStatus === 'CONNECTED' ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                {emailStatus === 'CONNECTED' ? 'SMTP Online & Active' :
                 emailStatus === 'APP_PASSWORD_REQUIRED' ? 'App Password Required' :
                 emailStatus === 'CHECKING' ? 'Checking...' : 'Authentication Failed'}
              </span>

              <button
                type="button"
                onClick={fetchSettingsAndEmailStatus}
                disabled={refreshingStatus}
                className="btn btn-secondary btn-sm"
                style={{ padding: '4px 8px' }}
                title="Refresh SMTP Status"
              >
                <RefreshCw size={13} className={refreshingStatus ? 'spin-icon' : ''} />
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Account Banner */}
            <div style={{
              padding: '1.1rem',
              background: 'linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%)',
              borderRadius: '10px',
              border: '1px solid #bbf7d0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px'
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ShieldCheck size={18} color="#059669" />
                  <strong style={{ fontSize: '0.95rem', color: '#065f46' }}>{senderEmail}</strong>
                  <span style={{ fontSize: '0.72rem', background: '#059669', color: '#ffffff', padding: '2px 8px', borderRadius: '4px', fontWeight: 700 }}>
                    Official SMTP Sender
                  </span>
                </div>
                <p style={{ fontSize: '0.8125rem', color: '#047857', margin: '4px 0 0 0' }}>
                  Gateway: <strong>smtp.gmail.com:465 (SSL)</strong> &bull; Absence notices to parents & session reports to faculty are automatically sent via this email.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowGuide(!showGuide)}
                className="btn btn-secondary btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem' }}
              >
                <HelpCircle size={14} />
                <span>{showGuide ? 'Hide App Password Guide' : 'Gmail App Password Guide'}</span>
              </button>
            </div>

            {/* Google App Password Guide (Accordion) */}
            {showGuide && (
              <div style={{
                padding: '1rem',
                background: '#f8fafc',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.8125rem',
                color: '#334155',
                lineHeight: 1.6
              }}>
                <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Key size={15} color="#0284c7" />
                  How to generate a 16-character Google App Password for attendence445@gmail.com:
                </div>
                <ol style={{ margin: '0 0 8px 18px', padding: 0 }}>
                  <li>Log into <a href="https://myaccount.google.com" target="_blank" rel="noreferrer" style={{ color: '#0284c7', fontWeight: 600 }}>myaccount.google.com</a> with <strong>{senderEmail}</strong>.</li>
                  <li>Click <strong>Security</strong> on the left menu, and ensure <strong>2-Step Verification</strong> is ON.</li>
                  <li>In the search box at the top, type <strong>App passwords</strong> (or go to <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer" style={{ color: '#0284c7', fontWeight: 600 }}>myaccount.google.com/apppasswords</a>).</li>
                  <li>Enter App name as <code>AI Attendance</code> and click <strong>Create</strong>.</li>
                  <li>Google will give you a 16-character code (e.g. <code>abcd efgh ijkl mnop</code>). Paste it below and click <strong>Save Email Settings</strong>.</li>
                </ol>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Note: Google does not allow standard account passwords for SMTP; only generated App Passwords work.
                </div>
              </div>
            )}

            {/* Email Form */}
            <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Active Sender Email</label>
                  <input
                    type="email"
                    required
                    className="form-input"
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    placeholder="attendence445@gmail.com"
                  />
                  <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px' }}>
                    Emails will be delivered from this Gmail account address.
                  </p>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">
                    Google App Password (16 characters)
                    {hasPasswordConfigured && (
                      <span style={{ fontSize: '0.75rem', color: '#059669', marginLeft: '6px', fontWeight: 600 }}>
                        (Configured in system)
                      </span>
                    )}
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="form-input"
                      value={smtpPassword}
                      onChange={(e) => setSmtpPassword(e.target.value)}
                      placeholder={hasPasswordConfigured ? '•••• •••• •••• •••• (Leave empty to keep)' : 'Enter 16-char App Password'}
                      style={{ paddingRight: '36px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      style={{
                        position: 'absolute',
                        right: '8px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#64748b'
                      }}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px' }}>
                    Paste the 16-character App Password generated from Google Account.
                  </p>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Institution / Admin Notification Email</label>
                  <input
                    type="email"
                    required
                    className="form-input"
                    value={adminNotificationEmail}
                    onChange={(e) => {
                      setAdminNotificationEmail(e.target.value);
                      setTestRecipient(e.target.value);
                    }}
                    placeholder="attendence445@gmail.com"
                  />
                  <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px' }}>
                    Receives session finalized attendance verification summary reports.
                  </p>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Automated Dispatch Options</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.85rem' }}>
                      <input
                        type="checkbox"
                        checked={emailAbsenceAlerts}
                        onChange={(e) => setEmailAbsenceAlerts(e.target.checked)}
                        style={{ width: '16px', height: '16px', accentColor: '#0284c7' }}
                      />
                      <span>Automated absence emails to parents upon session finalization</span>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.85rem' }}>
                      <input
                        type="checkbox"
                        checked={emailSessionReports}
                        onChange={(e) => setEmailSessionReports(e.target.checked)}
                        style={{ width: '16px', height: '16px', accentColor: '#0284c7' }}
                      />
                      <span>Session summary report email to admin / faculty</span>
                    </label>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-start', marginTop: '4px' }}>
                <button type="submit" disabled={savingSettings} className="btn btn-primary btn-sm">
                  {savingSettings ? 'Saving...' : 'Save Email & SMTP Settings'}
                </button>
              </div>
            </form>

            {/* Test Email Dispatcher */}
            <div style={{
              paddingTop: '1rem',
              borderTop: '1px solid #e2e8f0',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}>
              <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#334155' }}>
                Test Email Delivery Verification:
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <input
                  type="email"
                  placeholder="Recipient email address (e.g. attendence445@gmail.com)"
                  value={testRecipient}
                  onChange={(e) => setTestRecipient(e.target.value)}
                  className="form-input"
                  style={{ flex: '1 1 240px', maxWidth: '360px' }}
                />
                <button
                  type="button"
                  onClick={handleTestEmail}
                  disabled={testingEmail}
                  className="btn btn-secondary btn-sm"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Send size={14} />
                  <span>{testingEmail ? 'Sending Test Email...' : 'Send Test Email Now'}</span>
                </button>
              </div>
              {statusMessage && (
                <div style={{ fontSize: '0.75rem', color: emailStatus === 'CONNECTED' ? '#059669' : '#dc2626', marginTop: '2px' }}>
                  {statusMessage}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* AI Biometric Engine Settings */}
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Cpu size={20} color="#059669" />
              <h3 className="card-title">AI Biometric Recognition Settings</h3>
            </div>
          </div>

          <form onSubmit={handleSaveSettings}>
            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <label className="form-label" style={{ margin: 0 }}>Face Recognition Cosine Similarity Threshold</label>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#059669' }}>
                  {threshold} (Score ≥ {threshold} = Recognized)
                </span>
              </div>
              <input
                type="range"
                min="0.20"
                max="0.60"
                step="0.01"
                value={threshold}
                onChange={(e) => setThreshold(parseFloat(e.target.value))}
                style={{ width: '100%', accentColor: '#059669', cursor: 'pointer' }}
              />
              <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '6px' }}>
                Evaluated optimal threshold for SFace 128D embeddings is <strong>0.36</strong>. Higher values require stricter matching; lower values increase tolerance for varying angles.
              </p>
            </div>

            <div className="form-group">
              <label className="form-label">Default Minimum Attendance Threshold (%)</label>
              <input
                type="number"
                min="50"
                max="100"
                step="1"
                value={defaultLowAttendance}
                onChange={(e) => setDefaultLowAttendance(parseFloat(e.target.value))}
                className="form-input"
              />
              <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px' }}>
                Students falling below this percentage trigger low-attendance warnings.
              </p>
            </div>

            <button type="submit" className="btn btn-primary btn-sm">
              Save Parameters
            </button>
          </form>
        </div>

        {/* Architecture & Infrastructure Status */}
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Database size={20} color="#8b5cf6" />
              <h3 className="card-title">System Infrastructure & Notification Gateway</h3>
            </div>
          </div>

          <div style={{ fontSize: '0.875rem', color: '#475569', lineHeight: 1.6 }}>
            <p>Database: <strong>ai_group_attendance</strong> (MySQL 8.0 / InnoDB utf8mb4)</p>
            <p>Node.js Connector: <strong>mysql2/promise</strong> with pooled connections</p>
            <p>Notification Engine: <strong>Automated Nodemailer (Gmail SMTP: smtp.gmail.com:465)</strong></p>
            <p>Active Sender: <strong>{senderEmail}</strong></p>
            <p>Telegram Automation: <strong>Completely Removed</strong> (all alerts routed via Email)</p>
          </div>
        </div>
      </div>
    </div>
  );
}
