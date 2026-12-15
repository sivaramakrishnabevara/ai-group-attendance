const db = require('../config/db');

async function getMyNotifications(req, res, next) {
  try {
    const { unreadOnly } = req.query;

    let query = `
      SELECT id, user_id, title, message, type, is_read,
             DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%sZ') AS created_at,
             DATE_FORMAT(read_at, '%Y-%m-%dT%H:%i:%sZ') AS read_at
      FROM notifications 
      WHERE user_id = ?
    `;
    const params = [req.user.id];

    if (unreadOnly === 'true' || unreadOnly === true) {
      query += ' AND is_read = FALSE';
    }

    query += ' ORDER BY id DESC LIMIT 50';

    const [notifications] = await db.query(query, params);

    const [[{ unreadCount }]] = await db.query(
      `SELECT COUNT(*) AS unreadCount 
       FROM notifications 
       WHERE user_id = ? AND is_read = FALSE`,
      [req.user.id]
    );

    res.json({
      success: true,
      data: notifications,
      unreadCount: Number(unreadCount || 0)
    });
  } catch (err) {
    next(err);
  }
}

async function markAsRead(req, res, next) {
  try {
    const { id } = req.params;
    await db.query(
      'UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );
    res.json({ success: true, message: 'Notification marked as read.' });
  } catch (err) {
    next(err);
  }
}

async function markAllAsRead(req, res, next) {
  try {
    await db.query(
      'UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE user_id = ? AND is_read = FALSE',
      [req.user.id]
    );
    res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getMyNotifications,
  markAsRead,
  markAllAsRead
};
