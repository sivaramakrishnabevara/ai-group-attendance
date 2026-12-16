import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Bell, Menu, User, LogOut, CheckCircle, AlertTriangle, ShieldCheck, KeyRound, Maximize2, Minimize2 } from 'lucide-react';
import api from '../../services/api';
import { useFullscreen } from '../../utils/fullscreen';

export default function Navbar({ onToggleSidebar }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [healthStatus, setHealthStatus] = useState('checking');
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  useEffect(() => {
    document.documentElement.classList.toggle('app-fullscreen-mode', isFullscreen);
    return () => {
      document.documentElement.classList.remove('app-fullscreen-mode');
    };
  }, [isFullscreen]);

  useEffect(() => {
    async function checkHealth() {
      try {
        const res = await api.get('/health');
        if (res.data.database === 'OK' && res.data.ai_service === 'OK') {
          setHealthStatus('healthy');
        } else {
          setHealthStatus('degraded');
        }
      } catch {
        setHealthStatus('offline');
      }
    }

    async function fetchUnreadNotifications() {
      try {
        const res = await api.get('/notifications?unreadOnly=true');
        if (res.data) {
          const count = res.data.unreadCount !== undefined
            ? Number(res.data.unreadCount)
            : (res.data.data ? res.data.data.filter(n => !n.is_read).length : 0);
          setUnreadNotifications(count);
        }
      } catch {
        // ignore
      }
    }

    checkHealth();
    fetchUnreadNotifications();

    const handleNotificationsUpdated = (e) => {
      if (e?.detail?.unreadCount !== undefined) {
        setUnreadNotifications(Number(e.detail.unreadCount));
      } else {
        fetchUnreadNotifications();
      }
    };

    window.addEventListener('notifications-updated', handleNotificationsUpdated);

    const interval = setInterval(() => {
      checkHealth();
      fetchUnreadNotifications();
    }, 30000);

    return () => {
      clearInterval(interval);
      window.removeEventListener('notifications-updated', handleNotificationsUpdated);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="navbar-header">
      <div className="navbar-left">
        <button
          onClick={onToggleSidebar}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: '6px',
            color: '#475569',
            display: 'flex',
            alignItems: 'center',
            borderRadius: '6px'
          }}
          aria-label="Toggle Navigation"
        >
          <Menu size={22} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
          <img src="/logo.svg" alt="Logo" style={{ width: '30px', height: '30px', flexShrink: 0 }} />
          <span className="navbar-brand-title">
            AI Attendance <span className="navbar-brand-badge" style={{ color: '#059669', fontSize: '0.75rem', fontWeight: 700, padding: '2px 6px', background: '#ecfdf5', borderRadius: '4px', border: '1px solid #a7f3d0' }}>PRO</span>
          </span>
        </div>
      </div>

      <div className="navbar-right">
        {/* System Health Badge */}
        <div
          title={healthStatus === 'healthy' ? 'AI & DB Online' : healthStatus === 'degraded' ? 'Service Degraded' : 'Backend Offline'}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 10px',
            borderRadius: '9999px',
            fontSize: '0.75rem',
            fontWeight: 600,
            background: healthStatus === 'healthy' ? '#ecfdf5' : healthStatus === 'degraded' ? '#fffbeb' : '#fef2f2',
            color: healthStatus === 'healthy' ? '#065f46' : healthStatus === 'degraded' ? '#92400e' : '#991b1b',
            border: `1px solid ${healthStatus === 'healthy' ? '#a7f3d0' : healthStatus === 'degraded' ? '#fde68a' : '#fecaca'}`
          }}
        >
          {healthStatus === 'healthy' ? (
            <>
              <CheckCircle size={14} color="#059669" />
              <span className="navbar-health-text">AI & DB Online</span>
            </>
          ) : healthStatus === 'degraded' ? (
            <>
              <AlertTriangle size={14} color="#d97706" />
              <span className="navbar-health-text">Service Degraded</span>
            </>
          ) : (
            <>
              <AlertTriangle size={14} color="#dc2626" />
              <span className="navbar-health-text">Backend Offline</span>
            </>
          )}
        </div>

        {/* Fullscreen Toggle Button */}
        <button
          type="button"
          onClick={toggleFullscreen}
          className={`fullscreen-toggle-btn${isFullscreen ? ' active' : ''}`}
          title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
        >
          {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          <span className="fullscreen-btn-label">{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
        </button>

        {/* Notifications Icon with Badge */}
        <Link
          to="/notifications"
          style={{
            position: 'relative',
            padding: '8px',
            color: '#475569',
            display: 'flex',
            alignItems: 'center',
            borderRadius: '8px',
            transition: 'background 150ms'
          }}
          title="Notifications"
        >
          <Bell size={20} />
          <span style={{
            position: 'absolute',
            top: '4px',
            right: '4px',
            width: '18px',
            height: '18px',
            borderRadius: '50%',
            backgroundColor: unreadNotifications > 0 ? '#ef4444' : '#94a3b8',
            color: '#ffffff',
            fontSize: '0.6875rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 0 2px #ffffff',
            transition: 'background-color 200ms ease'
          }}>
            {unreadNotifications > 9 ? '9+' : unreadNotifications}
          </span>
        </Link>

        {/* User Profile Summary */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', paddingLeft: '0.5rem', borderLeft: '1px solid var(--border-light)' }}>
          <div style={{
            width: '34px',
            height: '34px',
            borderRadius: '50%',
            backgroundColor: '#059669',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 700,
            fontSize: '0.875rem',
            flexShrink: 0
          }}>
            {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
          </div>
          <div className="navbar-user-text" style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#0f172a', lineHeight: 1.2 }}>
              {user?.full_name || 'User'}
            </span>
            <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 500 }}>
              {user?.role}
            </span>
          </div>

          <Link
            to={user?.role === 'STUDENT' ? '/student/change-password' : user?.role === 'TEACHER' ? '/teacher/change-password' : '/profile'}
            style={{
              padding: '6px',
              color: '#64748b',
              marginLeft: '0.25rem',
              display: 'flex',
              alignItems: 'center',
              borderRadius: '6px'
            }}
            title="Change Password"
          >
            <KeyRound size={18} />
          </Link>

          <button
            onClick={handleLogout}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: '6px',
              color: '#94a3b8',
              marginLeft: '0.25rem',
              display: 'flex',
              alignItems: 'center',
              borderRadius: '6px'
            }}
            title="Logout"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}
