/**
 * Zero-Waste Automated Database Backup Script (Rule 14)
 * Fetches authenticated /api/admin/backup JSON snapshot and stores compressed .json.gz
 * locally and/or uploads to S3-compatible object storage (Backblaze B2 / Cloudflare R2).
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const objectStorage = require('../services/object-storage');

const BACKUP_DIR = path.resolve(__dirname, '..', 'storage', 'backups');
const KEEP_DAYS = 30;

(async () => {
  const baseUrl = (process.env.BACKUP_BASE_URL || `http://127.0.0.1:${process.env.PORT || 4000}`).replace(/\/+$/, '');
  const adminPassword = (process.env.ADMIN_PASSWORD || '').trim();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  let snapshotJson = '';

  if (adminPassword) {
    try {
      const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword }),
      });
      const loginData = await loginRes.json();
      if (loginData.success && loginData.token) {
        const dumpRes = await fetch(`${baseUrl}/api/admin/backup`, {
          headers: { 'x-admin-token': loginData.token },
        });
        if (dumpRes.ok) {
          snapshotJson = await dumpRes.text();
        }
      }
    } catch (e) {
      console.warn('HTTP backup fetch notice:', e.message);
    }
  }

  // Fallback: direct local storage snapshot when running alongside server files
  if (!snapshotJson) {
    const readSafe = (f, fallback) => {
      try {
        const p = path.resolve(__dirname, '..', 'storage', f);
        return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : fallback;
      } catch {
        return fallback;
      }
    };
    snapshotJson = JSON.stringify({
      exportedAt: new Date().toISOString(),
      source: 'local-storage-fallback',
      chats: readSafe('messages.json', {}),
      verifications: readSafe('verifications.json', {}),
      demos: readSafe('submissions.json', []),
      supportTickets: readSafe('support_tickets.json', []),
      endedChats: readSafe('ended_chats.json', []),
    }, null, 2);
  }

  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const gzName = `raoprime-backup-${stamp}.json.gz`;
  const outPath = path.join(BACKUP_DIR, gzName);
  fs.writeFileSync(outPath, zlib.gzipSync(Buffer.from(snapshotJson, 'utf8')));
  console.log(`✅ Local compressed backup created: ${outPath}`);

  // Prune local backups older than KEEP_DAYS
  const cutoffMs = Date.now() - KEEP_DAYS * 86400 * 1000;
  for (const name of fs.readdirSync(BACKUP_DIR)) {
    if (!name.endsWith('.json.gz')) continue;
    const p = path.join(BACKUP_DIR, name);
    if (fs.statSync(p).mtimeMs < cutoffMs) {
      try { fs.unlinkSync(p); } catch {}
    }
  }

  // Optional upload to S3 / Backblaze B2 when configured
  if (objectStorage.isConfigured()) {
    await objectStorage.uploadFileFromDisk(`backups/${gzName}`, outPath, 'application/gzip');
    console.log(`☁️ Backup uploaded to S3/B2: backups/${gzName}`);
  }
})();
