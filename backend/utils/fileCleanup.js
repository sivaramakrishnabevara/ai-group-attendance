const fs = require('fs');
const path = require('path');

const UPLOADS_ROOT = path.resolve(__dirname, '..', 'uploads');

/**
 * Safely remove uploaded files referenced by relative `/uploads/...` paths.
 * Ignores missing files and blocks any path outside the uploads directory.
 */
function deleteUploadedFiles(relativePaths = []) {
  for (const rel of relativePaths) {
    if (!rel || typeof rel !== 'string') continue;
    const normalized = rel.replace(/\\/g, '/').trim();
    if (!normalized.startsWith('/uploads/')) continue;

    const subPath = normalized.slice('/uploads/'.length);
    const resolved = path.resolve(UPLOADS_ROOT, subPath);
    if (!resolved.startsWith(UPLOADS_ROOT + path.sep)) continue;

    try {
      if (fs.existsSync(resolved)) {
        fs.unlinkSync(resolved);
      }
    } catch (err) {
      console.warn(`[FILE_CLEANUP_WARN] Could not remove ${resolved}: ${err.message}`);
    }
  }
}

module.exports = {
  deleteUploadedFiles
};
