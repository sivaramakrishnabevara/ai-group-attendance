/**
 * Date & Time Parsing & Formatting Utility
 * Handles UTC-to-Local conversion cleanly for MySQL DATETIME and DATE strings
 */

export function parseDateTime(dateStr) {
  if (!dateStr) return null;
  if (dateStr instanceof Date) return isNaN(dateStr.getTime()) ? null : dateStr;

  let str = String(dateStr).trim();
  if (!str) return null;

  // Pure date YYYY-MM-DD -> treat as local date to prevent timezone rollback
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  // SQL format "YYYY-MM-DD HH:MM:SS" -> was saved in UTC, append Z
  if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2}/.test(str)) {
    str = str.replace(' ', 'T') + 'Z';
  } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(str)) {
    str = str + 'Z';
  }

  const d = new Date(str);
  return isNaN(d.getTime()) ? new Date(dateStr) : d;
}

/**
 * Format Time in 12-hour format (e.g. 06:10 PM)
 */
export function formatTime(dateStr) {
  const d = parseDateTime(dateStr);
  if (!d || isNaN(d.getTime())) return '-';

  return d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

/**
 * Format Date (e.g. 05 Oct 2026 or localized)
 */
export function formatDate(dateStr) {
  const d = parseDateTime(dateStr);
  if (!d || isNaN(d.getTime())) return '-';

  return d.toLocaleDateString([], {
    year: 'numeric',
    month: 'short',
    day: '2-digit'
  });
}

/**
 * Format full Date & Time (e.g. Oct 5, 2026, 06:10 PM)
 */
export function formatDateTime(dateStr) {
  const d = parseDateTime(dateStr);
  if (!d || isNaN(d.getTime())) return '-';

  return d.toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

/**
 * Relative time ago (e.g. 5m ago, 2h ago, Just now)
 */
export function timeAgo(dateStr) {
  const d = parseDateTime(dateStr);
  if (!d || isNaN(d.getTime())) return '';

  const now = new Date();
  const diffSec = Math.floor((now.getTime() - d.getTime()) / 1000);

  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;

  return formatDate(dateStr);
}
