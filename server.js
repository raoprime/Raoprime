require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const os = require('os');
const archiver = require('archiver');
const Busboy = require('busboy');
const crypto = require('crypto');
const { pipeline } = require('stream/promises');
const http = require('http');
const { WebSocketServer, WebSocket } = require('ws');
const objectStorage = require('./services/object-storage');

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 128 * 1024 });
const PORT = process.env.PORT || 4000;
const isVercel = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

const VERIFICATION_DELAY_MS = 20 * 60 * 1000;
const MAX_CHAT_UPLOAD_BYTES = 25 * 1024 * 1024;
const ALLOWED_CHAT_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const INLINE_SAFE_MEDIA_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.mp3', '.wav', '.m4a', '.ogg', '.aac', '.mp4', '.mov', '.webm']);

// Bounded Zero-Cost Usage Telemetry & Free-Tier Quota Guard
const usageMetrics = {
  dayKey: new Date().toISOString().slice(0, 10),
  monthKey: new Date().toISOString().slice(0, 7),
  firestoreReadsToday: 0,
  firestoreWritesToday: 0,
  firestoreDeletesToday: 0,
  estimatedEgressBytesToday: 0,
  estimatedEgressBytesMonth: 0,
};

function rotateUsageWindowIfNeeded() {
  const today = new Date().toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  if (usageMetrics.dayKey !== today) {
    usageMetrics.dayKey = today;
    usageMetrics.firestoreReadsToday = 0;
    usageMetrics.firestoreWritesToday = 0;
    usageMetrics.firestoreDeletesToday = 0;
    usageMetrics.estimatedEgressBytesToday = 0;
  }
  if (usageMetrics.monthKey !== month) {
    usageMetrics.monthKey = month;
    usageMetrics.estimatedEgressBytesMonth = 0;
  }
}

function trackFirestoreOp(kind, count = 1) {
  rotateUsageWindowIfNeeded();
  if (kind === 'read') usageMetrics.firestoreReadsToday += count;
  else if (kind === 'write') usageMetrics.firestoreWritesToday += count;
  else if (kind === 'delete') usageMetrics.firestoreDeletesToday += count;
}

// Bounded Sliding-Window Rate Limiter (prevents spam & memory leaks)
const rateLimitBuckets = new Map();
function checkRateLimit(bucket, key, maxRequests, windowMs) {
  const now = Date.now();
  const compositeKey = `${bucket}:${key}`;
  if (rateLimitBuckets.size > 10000) {
    for (const [k, v] of rateLimitBuckets.entries()) {
      if (v.resetAt <= now) rateLimitBuckets.delete(k);
    }
  }
  const entry = rateLimitBuckets.get(compositeKey);
  if (!entry || entry.resetAt <= now) {
    rateLimitBuckets.set(compositeKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= maxRequests) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function getClientIp(req) {
  return (
    req.headers['cf-connecting-ip'] ||
    (req.headers['x-forwarded-for'] ? String(req.headers['x-forwarded-for']).split(',')[0] : '') ||
    req.ip ||
    req.socket?.remoteAddress ||
    'unknown'
  ).trim();
}

// ──────────────────────────────────────────────────────────────
// Storage Directories (Vercel Serverless & Local Compatible)
// ──────────────────────────────────────────────────────────────
const ROOT_DIR = __dirname;
const BASE_STORAGE = isVercel ? path.join(os.tmpdir(), 'raoprime_storage') : path.join(ROOT_DIR, 'storage');
const VAULT_DIR = path.join(BASE_STORAGE, 'vault');
const CHUNKS_DIR = path.join(BASE_STORAGE, 'chunks');
const DEMOS_DIR = path.join(BASE_STORAGE, 'demos');
const ASSETS_DIR = path.join(ROOT_DIR, 'public', 'assets');
const MESSAGES_FILE = path.join(BASE_STORAGE, 'messages.json');
const SUBMISSIONS_FILE = path.join(BASE_STORAGE, 'submissions.json');
const SUPPORT_TICKETS_FILE = path.join(BASE_STORAGE, 'support_tickets.json');
const VERIFICATIONS_FILE = path.join(BASE_STORAGE, 'verifications.json');
const USERS_FILE = path.join(BASE_STORAGE, 'users.json');
const MEDIA_COMMENTS_FILE = path.join(BASE_STORAGE, 'media_comments.json');
const AUTH_SECRET_FILE = path.join(BASE_STORAGE, '.auth_secret');

function writeJsonAtomicSync(filePath, data, mode) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = `${filePath}.${process.pid}.tmp`;
  const opts = mode ? { encoding: 'utf8', mode } : { encoding: 'utf8' };
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), opts);
  fs.renameSync(tmp, filePath);
}

try {
  [BASE_STORAGE, VAULT_DIR, CHUNKS_DIR, DEMOS_DIR].forEach((dir) => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });
} catch (e) {
  console.warn('Storage directory init notice:', e.message);
}

// Persistent Cryptographic Secret (Env configured or persisted safely under storage/.auth_secret)
function resolvePersistentServerSecret() {
  const envSec = (process.env.AUTH_SECRET || process.env.ADMIN_SECRET || '').trim();
  if (envSec.length >= 16) return envSec;
  try {
    if (fs.existsSync(AUTH_SECRET_FILE)) {
      const saved = fs.readFileSync(AUTH_SECRET_FILE, 'utf8').trim();
      if (saved.length >= 32) return saved;
    }
    const generated = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(AUTH_SECRET_FILE, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

let SERVER_SECRET = resolvePersistentServerSecret();
function getServerSecret() {
  return SERVER_SECRET;
}
const ADMIN_PASSWORD_VALUE = (process.env.ADMIN_PASSWORD || '').trim();
const ADMIN_PASSWORD_HASH = ADMIN_PASSWORD_VALUE
  ? crypto.createHmac('sha256', SERVER_SECRET).update(ADMIN_PASSWORD_VALUE).digest('hex')
  : null;

// In-Memory Cryptographic Admin Session Store
const activeAdminSessions = new Set();

// Anti-Brute-Force & Rate Limiter: Max 5 failed attempts per IP
const loginAttempts = new Map();

function requireAdminAuth(req, res, next) {
  const token = req.headers['x-admin-token'] || req.query.token;
  if (!token || !activeAdminSessions.has(token)) {
    return res.status(401).json({ success: false, error: 'Unauthorized: Admin authentication required' });
  }
  next();
}

// ──────────────────────────────────────────────────────────────
// Fast Indexed Username + Scrypt Password Authentication Store
// ──────────────────────────────────────────────────────────────
const RESERVED_USERNAMES = new Set([
  'admin', 'administrator', 'raoprime', 'rp', 'system', 'default',
  'support', 'official', 'root', 'mod', 'moderator', 'studio', 'staff', 'all'
]);

function normalizeUsername(raw) {
  return String(raw || '').trim().replace(/^@+/, '').toLowerCase();
}

function validateUsernameFormat(raw) {
  const u = normalizeUsername(raw);
  if (!u || u.length < 3 || u.length > 32) {
    return { valid: false, normalized: u, reason: 'Username must be 3–32 characters.' };
  }
  if (!/^[a-z][a-z0-9_.-]{2,31}$/.test(u) || /\.\./.test(u) || /[._-]$/.test(u)) {
    return { valid: false, normalized: u, reason: 'Start with a letter; use letters, numbers, _, -, or . only.' };
  }
  if (RESERVED_USERNAMES.has(u)) {
    return { valid: false, normalized: u, reason: 'That username is reserved for Raoprime Desk.' };
  }
  return { valid: true, normalized: u, reason: null };
}

function loadUsersStore() {
  try {
    if (fs.existsSync(USERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
      return parsed && typeof parsed === 'object' ? parsed : {};
    }
  } catch (e) {
    console.warn('Notice reading users database:', e.message);
  }
  return {};
}

let usersMemoryStore = loadUsersStore();
let usersSaveTimer = null;

function saveUsersStoreSync() {
  try {
    writeJsonAtomicSync(USERS_FILE, usersMemoryStore, 0o600);
  } catch (e) {
    console.warn('Notice saving users database:', e.message);
  }
}

function scheduleUsersSave() {
  if (usersSaveTimer) clearTimeout(usersSaveTimer);
  usersSaveTimer = setTimeout(saveUsersStoreSync, 150);
}

function findUserByChatId(chatId) {
  const clean = normalizeChatId(chatId);
  for (const user of Object.values(usersMemoryStore)) {
    if (user && normalizeChatId(user.chatId) === clean) return user;
  }
  return null;
}

function sanitizePlaylistSongs(arr, max = 100) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  const out = [];
  for (const s of arr) {
    if (!s || typeof s !== 'object') continue;
    const id = String(s.id || '').trim().slice(0, 48);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      title: String(s.title || 'Untitled').trim().slice(0, 140),
      artist: String(s.artist || 'Raoprime').trim().slice(0, 90),
      ...(s.album ? { album: String(s.album).trim().slice(0, 120) } : {}),
      ...(s.duration ? { duration: String(s.duration).trim().slice(0, 20) } : {}),
      plays: Number.isFinite(Number(s.plays)) ? Number(s.plays) : 0,
      showPlays: Boolean(s.showPlays),
      thumbnail: String(s.thumbnail || '').trim().slice(0, 400),
      ytMusicUrl: String(s.ytMusicUrl || `https://music.youtube.com/watch?v=${id}`).trim().slice(0, 400),
    });
    if (out.length >= max) break;
  }
  return out;
}

function sanitizeUserLibrary(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const likedSongs = sanitizePlaylistSongs(src.likedSongs, 120);
  const likedVideoIds = Array.isArray(src.likedVideoIds)
    ? Array.from(new Set(src.likedVideoIds.map((x) => String(x || '').trim()).filter((x) => x.length >= 4 && x.length <= 48))).slice(0, 150)
    : [];
  const savedTrackIds = Array.isArray(src.savedTrackIds)
    ? Array.from(new Set(src.savedTrackIds.map((x) => String(x || '').trim()).filter((x) => x.length >= 2 && x.length <= 64))).slice(0, 50)
    : [];
  const playbackHistory = Array.isArray(src.playbackHistory)
    ? src.playbackHistory
        .filter((h) => h && typeof h === 'object' && h.id)
        .slice(0, 40)
        .map((h) => ({
          id: String(h.id).trim().slice(0, 48),
          kind: h.kind === 'video' || h.kind === 'short' ? h.kind : 'music',
          title: String(h.title || '').trim().slice(0, 140),
          subtitle: String(h.subtitle || 'Raoprime').trim().slice(0, 90),
          thumbnail: String(h.thumbnail || '').trim().slice(0, 400),
          ...(h.duration ? { duration: String(h.duration).slice(0, 20) } : {}),
          ...(Number.isFinite(Number(h.views)) ? { views: Number(h.views) } : {}),
          ...(h.ytMusicUrl ? { ytMusicUrl: String(h.ytMusicUrl).slice(0, 400) } : {}),
          playedAt: String(h.playedAt || new Date().toISOString()).slice(0, 40),
        }))
    : [];
  const playlists = Array.isArray(src.playlists)
    ? src.playlists
        .filter((p) => p && typeof p === 'object' && p.id && p.name)
        .slice(0, 25)
        .map((p) => ({
          id: String(p.id).trim().slice(0, 48),
          name: String(p.name).trim().slice(0, 60),
          songs: sanitizePlaylistSongs(p.songs, 100),
          createdAt: String(p.createdAt || new Date().toISOString()).slice(0, 40),
          updatedAt: String(p.updatedAt || new Date().toISOString()).slice(0, 40),
        }))
    : [];
  return {
    likedSongs,
    likedVideoIds,
    savedTrackIds,
    subscribedChannel: Boolean(src.subscribedChannel),
    playbackHistory,
    playlists,
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : new Date().toISOString(),
  };
}

function sanitizePublicUser(u) {
  if (!u) return null;
  return {
    id: u.username,
    username: u.username,
    displayName: u.displayName || u.username,
    chatId: u.chatId,
    role: u.role || 'Indie Vocalist',
    bio: u.bio || '',
    photoUrl: u.photoUrl || null,
    email: u.email || null,
    phoneNumber: u.phoneNumber || null,
    verified: Boolean(u.verified),
    createdAt: u.createdAt || null,
    updatedAt: u.updatedAt || null,
    lastLoginAt: u.lastLoginAt || null,
  };
}

function scryptAsync(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(String(password), String(salt), 64, { N: 16384, r: 8, p: 1 }, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
}

async function hashPasswordScrypt(password) {
  const passwordSalt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(password, passwordSalt);
  return { passwordSalt, passwordHash: derived.toString('hex'), hashAlgo: 'scrypt-v1' };
}

async function verifyPasswordScrypt(password, userRecord) {
  if (!userRecord || !userRecord.passwordHash || !userRecord.passwordSalt) {
    await scryptAsync(password, 'constant_time_dummy_salt_value_16');
    return false;
  }
  const derived = await scryptAsync(password, userRecord.passwordSalt);
  const storedBuf = Buffer.from(userRecord.passwordHash, 'hex');
  if (storedBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(storedBuf, derived);
}

const USER_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function signUserSessionToken(user) {
  const payload = {
    u: user.username,
    tv: Number(user.tokenVersion || 1),
    iat: Date.now(),
    exp: Date.now() + USER_SESSION_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto.createHmac('sha256', getServerSecret()).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sigB64}`;
}

function parseRequestCookies(req) {
  const raw = req.headers?.cookie;
  const out = {};
  if (!raw || typeof raw !== 'string') return out;
  for (const part of raw.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    try { out[k] = decodeURIComponent(v); } catch { out[k] = v; }
  }
  return out;
}

function extractUserTokenFromRequest(req) {
  const authHdr = String(req.headers?.authorization || '');
  if (authHdr.startsWith('Bearer ')) return authHdr.slice(7).trim();
  const hdrToken = req.headers?.['x-auth-token'];
  if (hdrToken) return String(hdrToken).trim();
  const cookies = parseRequestCookies(req);
  return cookies.rp_session || null;
}

async function verifyUserSessionToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto.createHmac('sha256', getServerSecret()).update(payloadB64).digest('base64url');
  const sigBuf = Buffer.from(sigB64);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!payload?.u || !payload.exp || Date.now() > payload.exp) return null;
    const user = await findUserWithFallback(payload.u);
    if (!user) return null;
    if (Number(user.tokenVersion || 1) !== Number(payload.tv || 1)) return null;
    return user;
  } catch {
    return null;
  }
}

function setSessionCookieOnRes(req, res, token) {
  const isHttps = req.secure || String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https';
  const maxAge = Math.floor(USER_SESSION_TTL_MS / 1000);
  const parts = [
    `rp_session=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAge}`,
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (isHttps) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookieOnRes(req, res) {
  const isHttps = req.secure || String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https';
  const parts = ['rp_session=', 'Path=/', 'Max-Age=0', 'HttpOnly', 'SameSite=Lax'];
  if (isHttps) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function syncUserToFirestore(userRecord) {
  setImmediate(async () => {
    await syncUserToFirestoreAwait(userRecord);
  });
}

async function syncUserToFirestoreAwait(userRecord) {
  initFirebase();
  if (isFirebaseConnected && firebaseDb && userRecord?.username) {
    try {
      await firebaseDb.collection('raoprime_users').doc(userRecord.username).set({ ...userRecord }, { merge: true });
      trackFirestoreOp('write', 1);
      return true;
    } catch (e) {
      console.warn('Async user Firestore notice:', e.message);
    }
  }
  return false;
}

async function findUserWithFallback(rawUsername) {
  const username = normalizeUsername(rawUsername);
  if (!username) return null;
  if (usersMemoryStore[username]) return usersMemoryStore[username];
  for (const [k, rec] of Object.entries(usersMemoryStore)) {
    if (normalizeUsername(k) === username && rec) {
      usersMemoryStore[username] = rec;
      return rec;
    }
  }
  initFirebase();
  if (isFirebaseConnected && firebaseDb) {
    try {
      const snap = await firebaseDb.collection('raoprime_users').doc(username).get();
      trackFirestoreOp('read', 1);
      if (snap.exists && snap.data()?.username) {
        const rec = snap.data();
        usersMemoryStore[username] = rec;
        scheduleUsersSave();
        return rec;
      }
    } catch (e) {
      console.warn('User lookup fallback notice:', e.message);
    }
  }
  return null;
}

async function hydrateProfileForChat(chatId) {
  const cleanId = normalizeChatId(chatId);
  if (verificationsStore[cleanId]) return verificationsStore[cleanId];
  initFirebase();
  if (isFirebaseConnected && firebaseDb) {
    try {
      const snap = await firebaseDb.collection('raoprime_chats').doc(cleanId).get();
      trackFirestoreOp('read', 1);
      if (snap.exists && snap.data()?.profile) {
        const p = snap.data().profile;
        const ver = {
          verified: Boolean(p.verified),
          status: p.status || 'active',
          provider: p.provider || 'direct',
          photoUrl: p.photoUrl || null,
          email: p.email || null,
          name: p.name || snap.data().clientName || null,
          phoneNumber: p.phoneNumber || null,
          role: p.role || null,
          bio: p.bio || null,
          username: p.username || null,
          updatedAt: p.updatedAt || null,
        };
        verificationsStore[cleanId] = ver;
        saveVerifications(verificationsStore);
        return ver;
      }
    } catch {}
  }
  return null;
}

function loadVerifications() {
  try {
    if (fs.existsSync(VERIFICATIONS_FILE)) {
      return JSON.parse(fs.readFileSync(VERIFICATIONS_FILE, 'utf8'));
    }
  } catch (e) {
    console.error('Error reading verifications:', e);
  }
  return {};
}

function saveVerifications(data) {
  try {
    writeJsonAtomicSync(VERIFICATIONS_FILE, data);
  } catch (e) {
    console.error('Error saving verifications:', e);
  }
}

let verificationsStore = loadVerifications();

const INTEL_FILE = path.join(BASE_STORAGE, 'client_intel.json');

function loadClientIntel() {
  try {
    if (fs.existsSync(INTEL_FILE)) {
      return JSON.parse(fs.readFileSync(INTEL_FILE, 'utf8'));
    }
  } catch (e) {
    console.error('Error reading client intel:', e);
  }
  return {};
}

function saveClientIntel(data) {
  try {
    writeJsonAtomicSync(INTEL_FILE, data);
  } catch (e) {
    console.error('Error saving client intel:', e);
  }
}

let clientIntelStore = loadClientIntel();
const ipGeoCache = {};

async function lookupIpGeo(ip) {
  if (!ip || ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('10.')) {
    return { ip: ip || 'Localhost', city: 'Local Network', region: 'LAN', country: 'Localhost', isp: 'Internal' };
  }
  if (ipGeoCache[ip]) return ipGeoCache[ip];

  try {
    const res = await fetch(`https://freeipapi.com/api/json/${encodeURIComponent(ip)}`, { timeout: 3500 });
    if (res.ok) {
      const data = await res.json();
      const geo = {
        ip,
        city: data.cityName || '',
        region: data.regionName || '',
        country: data.countryName || '',
        countryCode: data.countryCode || '',
        zip: data.zipCode || '',
        isp: data.asnOrganization || '',
        timezone: (data.timeZones && data.timeZones[0]) || '',
        isProxy: Boolean(data.isProxy)
      };
      ipGeoCache[ip] = geo;
      return geo;
    }
  } catch (e) {
    console.warn('Geo IP lookup notice:', e.message);
  }
  return { ip, city: '', region: '', country: '', isp: '' };
}



const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
  : null;

app.use(cors({
  origin: allowedOrigins ? (origin, cb) => cb(null, !origin || allowedOrigins.includes(origin)) : true,
  credentials: true,
}));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');

  const url = req.url.toLowerCase();
  if (url.startsWith('/api/') || url.endsWith('.html') || url === '/') {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  } else if (url.startsWith('/assets/')) {
    res.setHeader('Cache-Control', 'public, max-age=86400');
  } else if (url.endsWith('.js') || url.endsWith('.css')) {
    res.setHeader('Cache-Control', 'public, max-age=3600, must-revalidate');
  }

  // Track approximate outbound bandwidth toward Render Free 5 GB/mo budget
  res.on('finish', () => {
    rotateUsageWindowIfNeeded();
    const len = Number(res.getHeader('Content-Length') || 0);
    if (len > 0) {
      usageMetrics.estimatedEgressBytesToday += len;
      usageMetrics.estimatedEgressBytesMonth += len;
    }
  });
  next();
});
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Official Android APK Direct Download (redirects to GitHub Releases CDN if APK_DOWNLOAD_URL configured)
const ANDROID_APK_PATH = path.join(ROOT_DIR, 'public', 'downloads', 'Raoprime-v5.8.0.apk');
app.get(['/download/android', '/download/raoprime.apk', '/downloads/Raoprime-v5.8.0.apk', '/downloads/Raoprime-v5.7.0.apk', '/downloads/Raoprime-v5.6.0.apk', '/downloads/Raoprime-v5.5.1.apk', '/downloads/Raoprime-v5.5.0.apk', '/downloads/Raoprime-v5.4.0.apk', '/downloads/Raoprime-v5.3.0.apk', '/downloads/Raoprime-v5.2.0.apk', '/downloads/Raoprime-v5.1.0.apk', '/downloads/Raoprime-v5.0.0.apk', '/downloads/Raoprime-v4.2.0.apk', '/downloads/Raoprime-v4.1.0.apk', '/downloads/Raoprime-v4.0.1.apk', '/downloads/Raoprime-v4.0.0.apk', '/downloads/Raoprime-v3.5.0.apk', '/downloads/Raoprime-v3.4.0.apk', '/downloads/Raoprime-v3.3.0.apk', '/downloads/Raoprime-v3.2.0.apk', '/downloads/Raoprime-v3.1.0.apk', '/downloads/Raoprime-v3.0.0.apk', '/downloads/Raoprime-v2.0.0.apk', '/downloads/Raoprime-v1.5.0.apk', '/downloads/Raoprime-v1.4.0.apk', '/downloads/Raoprime-v1.3.0.apk', '/downloads/Raoprime-v1.2.0.apk', '/downloads/Raoprime-v1.1.0.apk', '/downloads/Raoprime-v1.0.0.apk', '/Raoprime.apk'], (req, res) => {
  const externalApkUrl = (process.env.APK_DOWNLOAD_URL || '').trim();
  if (externalApkUrl && /^https:\/\//i.test(externalApkUrl)) {
    return res.redirect(302, externalApkUrl);
  }
  if (!fs.existsSync(ANDROID_APK_PATH)) {
    return res.status(404).json({ error: 'Android APK package not found on server' });
  }
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', 'attachment; filename="Raoprime-v5.8.0.apk"');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.sendFile(ANDROID_APK_PATH);
});

app.use(express.static(path.join(ROOT_DIR, 'public'), {
  index: false,
  setHeaders: (res, pathUrl) => {
    if (pathUrl.endsWith('.html') || pathUrl.endsWith('.js')) {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    }
  }
}));

// Lightweight Keep-Alive / Health Check Endpoint (Prevents Render Cold Starts)
app.get(['/api/health', '/healthz'], (req, res) => {
  res.status(200).json({ status: 'ok', service: 'raoprime', uptime: process.uptime() });
});

// Self-Hosted In-App Update Manifest (checked automatically by Raoprime Android & Web builds)
const RELEASE_MANIFEST_PATH = path.join(ROOT_DIR, 'public', 'downloads', 'release.json');
app.get('/api/app/version', (req, res) => {
  let manifest = {
    platform: 'android',
    latestVersion: '5.8.0',
    latestVersionCode: 28,
    minSupportedVersionCode: 1,
    downloadUrl: '/download/android',
    releaseNotes: 'Raoprime Studio v5.8.0: High-level flagship redesign of Edit Profile, Studio Support, and Studio Settings with atmospheric gradients, borderless open rows, and intuitive navigation.'
  };
  try {
    if (fs.existsSync(RELEASE_MANIFEST_PATH)) {
      manifest = { ...manifest, ...JSON.parse(fs.readFileSync(RELEASE_MANIFEST_PATH, 'utf8')) };
    }
    if (fs.existsSync(ANDROID_APK_PATH)) {
      manifest.sizeBytes = fs.statSync(ANDROID_APK_PATH).size;
    }
  } catch {}
  res.setHeader('Cache-Control', 'no-cache');
  res.json(manifest);
});

// ──────────────────────────────────────────────────────────────
// Firebase Cloud Firestore Permanent Cloud Persistence Layer
// Backed by Google Cloud Firebase: verfect-9d923
// ──────────────────────────────────────────────────────────────
let isFirebaseConnected = false;
let firebaseDb = null;

function initFirebase() {
  if (isFirebaseConnected) return true;
  try {
    const adminModule = require('firebase-admin');
    const { getFirestore } = require('firebase-admin/firestore');
    if (!adminModule || !getFirestore) return false;

    if (adminModule.apps && adminModule.apps.length > 0) {
      firebaseDb = getFirestore(adminModule.apps[0]);
      isFirebaseConnected = true;
      return true;
    }

    let keyData = null;
    const rawJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
    const rawB64 = (process.env.FIREBASE_SERVICE_ACCOUNT_B64 || '').trim();
    if (rawJson.startsWith('{')) {
      try { keyData = JSON.parse(rawJson); } catch {}
    } else if (rawB64) {
      try { keyData = JSON.parse(Buffer.from(rawB64, 'base64').toString('utf8')); } catch {}
    }
    if (!keyData) {
      const projectId = process.env.FIREBASE_PROJECT_ID;
      const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
      let privateKey = process.env.FIREBASE_PRIVATE_KEY;
      if (projectId && clientEmail && privateKey) {
        privateKey = privateKey.trim().replace(/\\n/g, '\n');
        keyData = { projectId, clientEmail, privateKey };
      }
    }

    if (!keyData) {
      const keyPath = path.join(__dirname, 'firebase-key.json');
      if (fs.existsSync(keyPath)) {
        try {
          keyData = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
        } catch (e) {}
      }
    }

    if (!keyData) return false;

    const cred = (adminModule.credential && typeof adminModule.credential.cert === 'function')
      ? adminModule.credential.cert(keyData)
      : (typeof adminModule.cert === 'function' ? adminModule.cert(keyData) : null);

    if (!cred) return false;

    const app = adminModule.initializeApp({
      credential: cred,
      databaseURL: process.env.FIREBASE_DATABASE_URL || 'https://verfect-9d923-default-rtdb.asia-southeast1.firebasedatabase.app'
    });
    firebaseDb = getFirestore(app);
    isFirebaseConnected = true;
    console.log('🚀 Connected to Firebase Cloud Firestore!');
    return true;
  } catch (err) {
    console.warn('⚠️ Firebase init notice:', err.message);
    return false;
  }
}

initFirebase();

// Helpers
function sanitizeFilename(filename) {
  return String(filename || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
}

function resolveSafePath(baseDir, rawName) {
  const safeName = path.basename(String(rawName || ''));
  if (!safeName || safeName === '.' || safeName === '..') return null;
  const baseResolved = path.resolve(baseDir);
  const fullResolved = path.resolve(baseResolved, safeName);
  if (!fullResolved.startsWith(baseResolved + path.sep)) return null;
  return fullResolved;
}

function formatBytes(bytes) {
  if (!+bytes) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

// Ended Chats Management & Persistence
const ENDED_CHATS_FILE = path.join(__dirname, 'storage', 'ended_chats.json');
let endedChatsSet = new Set();

function loadEndedChats() {
  try {
    if (fs.existsSync(ENDED_CHATS_FILE)) {
      const raw = fs.readFileSync(ENDED_CHATS_FILE, 'utf8');
      const data = JSON.parse(raw);
      if (Array.isArray(data)) {
        endedChatsSet = new Set(data);
      }
    }
  } catch (e) {
    console.warn('Notice loading ended chats:', e.message);
  }
}

function saveEndedChats() {
  try {
    writeJsonAtomicSync(ENDED_CHATS_FILE, Array.from(endedChatsSet));
  } catch (e) {
    console.warn('Notice saving ended chats:', e.message);
  }
}

// Canonical Chat ID Normalizer (Unifies room variations & case differences)
loadEndedChats();

function normalizeChatId(rawChatId) {
  if (!rawChatId || typeof rawChatId !== 'string') return 'default';
  let decoded = rawChatId.trim();
  try {
    decoded = decodeURIComponent(decoded).trim();
  } catch (e) {}

  if (!decoded || decoded.toLowerCase() === 'default' || decoded.toLowerCase() === 'all') {
    return 'default';
  }

  // Canonical alias for Affaque Ahmed & client_172627
  const cleanKey = decoded.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (cleanKey === 'affaqueahmed' || cleanKey === 'afaqahmed' || cleanKey === 'affaque' || cleanKey === 'afaq' || cleanKey === 'client172627') {
    return 'Affaque Ahmed';
  }

  // Case-insensitive & normalized match against existing store keys
  if (memoryChatStore) {
    const existing = Object.keys(memoryChatStore);
    const directMatch = existing.find(k => k.toLowerCase() === decoded.toLowerCase());
    if (directMatch) return directMatch;
    const fuzzyMatch = existing.find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanKey);
    if (fuzzyMatch) return fuzzyMatch;
  }

  return decoded;
}

// Local Fallback JSON Helpers
function getAllLocalChats() {
  try {
    if (fs.existsSync(MESSAGES_FILE)) {
      return JSON.parse(fs.readFileSync(MESSAGES_FILE, 'utf8'));
    }
  } catch (err) {
    console.error('Error reading local messages:', err);
  }
  return {};
}

function saveAllLocalChats(chats) {
  try {
    writeJsonAtomicSync(MESSAGES_FILE, chats);
  } catch (e) {}
}

// ──────────────────────────────────────────────────────────────
// High-Speed In-Memory Chat Store (Zero-Latency Instant RAM Reads)
// Async background Firestore & Disk sync prevents any hanging or CPU freeze
// ──────────────────────────────────────────────────────────────
let memoryChatStore = null;
let saveDebounceTimer = null;

function ensureMemoryStore() {
  if (!memoryChatStore) {
    const raw = getAllLocalChats();
    memoryChatStore = {};
    for (const [k, v] of Object.entries(raw)) {
      const norm = normalizeChatId(k);
      if (!memoryChatStore[norm]) {
        memoryChatStore[norm] = [];
      }
      for (const m of (Array.isArray(v) ? v : [])) {
        if (!memoryChatStore[norm].find(existing => existing.id === m.id)) {
          memoryChatStore[norm].push({ ...m, chatId: norm });
        }
      }
    }
    for (const norm of Object.keys(memoryChatStore)) {
      memoryChatStore[norm].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    }
  }
  return memoryChatStore;
}

// Initial Startup Async Prime from Firebase Firestore into RAM (runs ONCE on boot — zero 10m scan waste)
async function syncFirestoreIntoMemory() {
  initFirebase();
  if (!isFirebaseConnected || !firebaseDb) return;
  try {
    const snap = await firebaseDb.collection('raoprime_messages').limit(1000).get();
    trackFirestoreOp('read', snap.size || 1);
    if (!snap.empty) {
      const store = ensureMemoryStore();
      snap.docs.forEach(doc => {
        const msg = doc.data();
        const cid = normalizeChatId(msg.chatId || 'default');
        if (!store[cid]) store[cid] = [];
        const exists = store[cid].find(m => m.id === msg.id);
        if (!exists) {
          store[cid].push({ ...msg, chatId: cid });
        } else {
          if (msg.status) exists.status = msg.status;
          if (msg.seenAt) exists.seenAt = msg.seenAt;
          if (msg.isEdited) {
            exists.isEdited = msg.isEdited;
            exists.text = msg.text;
            exists.editedAt = msg.editedAt;
          }
        }
      });
      for (const k of Object.keys(store)) {
        const norm = normalizeChatId(k);
        if (norm !== k) {
          if (!store[norm]) store[norm] = [];
          for (const m of store[k]) {
            if (!store[norm].find(x => x.id === m.id)) {
              store[norm].push({ ...m, chatId: norm });
            }
          }
          delete store[k];
        }
      }
      for (const cid of Object.keys(store)) {
        store[cid].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
      }
      saveAllLocalChats(store);
      console.log('⚡ In-Memory Store primed cleanly from Firestore at startup.');
    }

    // Hydrate submissions at startup if local disk was reset
    if (loadSubmissions().length === 0) {
      const demoSnap = await firebaseDb.collection('raoprime_demos').limit(250).get();
      trackFirestoreOp('read', demoSnap.size || 1);
      if (!demoSnap.empty) {
        const demos = demoSnap.docs
          .map((d) => d.data())
          .filter(Boolean)
          .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
        saveSubmissions(demos);
      }
    }

    // Persist & share session signing secret across container restarts via Firestore
    if (!(process.env.AUTH_SECRET || process.env.ADMIN_SECRET || '').trim()) {
      try {
        const cfgRef = firebaseDb.collection('raoprime_config').doc('auth_secret');
        const cfgSnap = await cfgRef.get();
        trackFirestoreOp('read', 1);
        if (cfgSnap.exists && typeof cfgSnap.data()?.secret === 'string' && cfgSnap.data().secret.length >= 32) {
          SERVER_SECRET = cfgSnap.data().secret;
          try { fs.writeFileSync(AUTH_SECRET_FILE, SERVER_SECRET, { encoding: 'utf8', mode: 0o600 }); } catch {}
        } else {
          await cfgRef.set({ secret: SERVER_SECRET, updatedAt: new Date().toISOString() }, { merge: true });
          trackFirestoreOp('write', 1);
        }
      } catch {}
    }

    // Hydrate registered users into O(1) RAM store cleanly at startup
    const usersSnap = await firebaseDb.collection('raoprime_users').limit(1000).get();
    trackFirestoreOp('read', usersSnap.size || 1);
    if (!usersSnap.empty) {
      let dirty = false;
      for (const doc of usersSnap.docs) {
        const u = doc.data();
        if (u?.username && !usersMemoryStore[u.username]) {
          usersMemoryStore[u.username] = u;
          dirty = true;
        }
      }
      if (dirty) scheduleUsersSave();
    }
  } catch (e) {
    console.warn('Memory store initial prime notice:', e.message);
  }
}
setTimeout(syncFirestoreIntoMemory, 500);

// Instant RAM read
function getChatMessages(rawChatId) {
  const chatId = normalizeChatId(rawChatId);
  const store = ensureMemoryStore();
  return store[chatId] || [];
}

// ──────────────────────────────────────────────────────────────
// Ultra-High-Speed Native WebSocket Real-time Engine
// Instant Zero-Latency Chat, Typing, Presence & WebRTC Signaling
// Eliminates 100% of HTTP polling load
// ──────────────────────────────────────────────────────────────
const wsClients = new Map(); // ws -> { chatId, role, isAlive }

// In-memory Real-time Presence & Typing Tracker
const typingStatus = {};
const presenceStatus = {};
let globalAdminPresence = 0;

function isClientMeta(meta) {
  if (!meta) return false;
  const role = String(meta.role || meta.sender || '').trim().toLowerCase();
  return role !== 'raoprime' && role !== 'rp' && role !== 'admin';
}

function getClientOnlineStatus(chatId) {
  const normChatId = normalizeChatId(chatId);
  const now = Date.now();

  // 1. Check live active WebSocket connections for non-admin client
  for (const [ws, meta] of wsClients.entries()) {
    if (ws.readyState === WebSocket.OPEN && isClientMeta(meta)) {
      if (normalizeChatId(meta.chatId) === normChatId) {
        return true;
      }
    }
  }

  // 2. Check recent HTTP activity / heartbeat within 12 seconds
  const clientPresenceTime = presenceStatus[normChatId]?.Client || presenceStatus[chatId]?.Client;
  if (clientPresenceTime && (now - clientPresenceTime < 12000)) {
    return true;
  }

  return false;
}

function broadcastToRoom(chatId, event, data, excludeWs = null) {
  const normChatId = normalizeChatId(chatId);
  const payload = JSON.stringify({ event, chatId: normChatId, ...data });

  for (const [clientWs, meta] of wsClients.entries()) {
    if (clientWs === excludeWs) continue;
    if (clientWs.readyState !== WebSocket.OPEN) continue;

    // Send if client is in this room, OR client is an Admin (Admin monitors all rooms)
    if (!isClientMeta(meta) || normalizeChatId(meta.chatId) === normChatId || meta.chatId === 'all') {
      try {
        clientWs.send(payload);
      } catch (e) {
        console.warn('WS send error:', e.message);
      }
    }
  }
}

function broadcastToAdmins(event, data, excludeWs = null) {
  const payload = JSON.stringify({ event, ...data });
  for (const [clientWs, meta] of wsClients.entries()) {
    if (clientWs === excludeWs) continue;
    if (clientWs.readyState !== WebSocket.OPEN) continue;
    if (!isClientMeta(meta)) {
      try {
        clientWs.send(payload);
      } catch (e) {}
    }
  }
}

function getRoomPresence(chatId) {
  const isClientOnline = getClientOnlineStatus(chatId);
  // Admin is ALWAYS active (Instagram style always-online)
  return { isClientOnline, isAdminOnline: true };
}

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });

  ws.on('message', async (rawMsg) => {
    try {
      const data = JSON.parse(rawMsg.toString());
      const event = data.event || data.type;
      const chatId = normalizeChatId(data.chatId || 'default');
      const sender = data.sender || data.role || 'Client';

      if (event === 'join') {
        const requestedAdmin = !isClientMeta({ role: sender }) || String(data.chatId || '').trim().toLowerCase() === 'all';
        const verifiedAdmin = Boolean(data.token && activeAdminSessions.has(data.token));
        const effectiveAdmin = requestedAdmin && verifiedAdmin;
        const effectiveRole = effectiveAdmin ? 'Raoprime' : 'Client';
        const effectiveRoom = (requestedAdmin && !verifiedAdmin && chatId === 'all') ? 'default' : chatId;
        wsClients.set(ws, { chatId: effectiveRoom, role: effectiveRole, isAdmin: effectiveAdmin, isAlive: true });
        const presence = getRoomPresence(effectiveRoom);
        broadcastToRoom(effectiveRoom, 'chat:presence', presence);
        return;
      }

      const clientMeta = wsClients.get(ws) || { chatId, role: 'Client', isAdmin: false };
      const effectiveSender = clientMeta.isAdmin ? (sender || 'Raoprime') : 'Client';

      if (event === 'chat:message') {
        const text = String(data.text || '').trim().slice(0, 4000);
        const sanitizedAction = sanitizeChatAction(data.action, effectiveSender);
        if (!text && !sanitizedAction) return;
        const msgId = data.id || ('msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6));
        const newMsg = {
          id: msgId,
          sender: effectiveSender,
          type: sanitizedAction ? 'action' : 'text',
          text: text || (sanitizedAction ? sanitizedAction.title : ''),
          status: 'sent',
          timestamp: new Date().toISOString()
        };
        if (sanitizedAction) {
          newMsg.action = sanitizedAction;
        }
        if (data.replyTo && data.replyTo.id) {
          newMsg.replyTo = data.replyTo;
        }
        await saveChatMessage(chatId, newMsg);
        return;
      }

      if (event === 'chat:typing') {
        broadcastToRoom(chatId, 'chat:typing', { sender: effectiveSender, isTyping: Boolean(data.isTyping) }, ws);
        return;
      }

      if (event === 'chat:read') {
        await markChatMessagesSeen(chatId, effectiveSender);
        return;
      }

      if (event === 'chat:react') {
        const { messageId, emoji } = data;
        const store = ensureMemoryStore();
        if (store[chatId]) {
          const msg = store[chatId].find(m => m.id === messageId);
          if (msg && emoji) {
            if (!msg.reactions) msg.reactions = {};
            const reactKey = clientMeta.isAdmin ? 'Raoprime' : 'Client';
            if (msg.reactions[reactKey] === emoji) {
              delete msg.reactions[reactKey];
            } else {
              msg.reactions[reactKey] = emoji;
            }
            if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
            saveDebounceTimer = setTimeout(() => saveAllLocalChats(store), 250);
            broadcastToRoom(chatId, 'chat:reaction', { messageId, reactions: msg.reactions });
          }
        }
        return;
      }

      if (event === 'chat:edit') {
        const { messageId, text: newText } = data;
        const store = ensureMemoryStore();
        if (store[chatId]) {
          const msg = store[chatId].find(m => m.id === messageId);
          const canEdit = clientMeta.isAdmin || (msg && msg.sender === 'Client');
          if (msg && canEdit && newText && String(newText).trim()) {
            msg.text = String(newText).trim().slice(0, 4000);
            msg.isEdited = true;
            msg.editedAt = new Date().toISOString();
            if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
            saveDebounceTimer = setTimeout(() => saveAllLocalChats(store), 250);
            broadcastToRoom(chatId, 'chat:edit', { messageId, text: msg.text, isEdited: true, editedAt: msg.editedAt });
          }
        }
        return;
      }

      if (event === 'chat:delete') {
        const { messageId } = data;
        const store = ensureMemoryStore();
        if (store[chatId]) {
          const idx = store[chatId].findIndex(m => m.id === messageId);
          if (idx !== -1) {
            const msg = store[chatId][idx];
            const isAdmin = Boolean(clientMeta.isAdmin);
            // Admin can delete BOTH; Client can only unsend their own
            if (isAdmin || msg.sender === 'Client') {
              store[chatId].splice(idx, 1);
              if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
              saveDebounceTimer = setTimeout(() => saveAllLocalChats(store), 250);
              broadcastToRoom(chatId, 'chat:deleted', { chatId, messageId });

              setImmediate(async () => {
                initFirebase();
                if (isFirebaseConnected && firebaseDb) {
                  try {
                    await firebaseDb.collection('raoprime_messages').doc(messageId).delete();
                    trackFirestoreOp('delete', 1);
                  } catch (e) {}
                }
              });
            }
          }
        }
        return;
      }



    } catch (e) {
      console.warn('WS message error:', e.message);
    }
  });

  ws.on('close', () => {
    const meta = wsClients.get(ws);
    if (meta) {
      const { chatId } = meta;
      wsClients.delete(ws);
      const presence = getRoomPresence(chatId);
      broadcastToRoom(chatId, 'chat:presence', presence);
      broadcastToAdmins('chat:presence', { chatId: normalizeChatId(chatId), ...presence });
    }
  });
});

setInterval(() => {
  for (const [ws] of wsClients.entries()) {
    if (!ws.isAlive) {
      wsClients.delete(ws);
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 25000);

// Instant RAM write + Async background persistence
async function saveChatMessage(rawChatId, messageObj) {
  const chatId = normalizeChatId(rawChatId);
  messageObj.chatId = chatId;
  const store = ensureMemoryStore();
  if (!store[chatId]) store[chatId] = [];

  // Strict Deduplication Check:
  // 1. By exact message ID
  const existingById = store[chatId].find(m => m.id === messageObj.id);
  if (existingById) {
    return existingById;
  }

  // 2. Strict deduplication for duplicate rapid text messages (within 3000ms from same sender)
  if (messageObj.type === 'text') {
    const msgTime = new Date(messageObj.timestamp || Date.now()).getTime();
    const recentDup = store[chatId].find(m =>
      m.sender === messageObj.sender &&
      m.text === messageObj.text &&
      Math.abs(msgTime - new Date(m.timestamp).getTime()) < 5000
    );
    if (recentDup) {
      console.log(`[Deduplication Engine] Dropped duplicate message in [${chatId}] from ${messageObj.sender}: "${messageObj.text}"`);
      return recentDup;
    }
    if (recentDup) {
      return recentDup;
    }
  }

  store[chatId].push(messageObj);

  // Debounced write to disk for persistence
  if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
  saveDebounceTimer = setTimeout(() => {
    saveAllLocalChats(store);
  }, 250);

  // Real-time broadcast to room & admin in 0ms!
  broadcastToRoom(chatId, 'chat:message', { message: messageObj });
  broadcastToAdmins('chat:message', { chatId, message: messageObj });

  // Non-blocking asynchronous Firestore background write
  setImmediate(async () => {
    initFirebase();
    if (isFirebaseConnected && firebaseDb) {
      try {
        const clientName = chatId === 'default' ? 'General Desk' : decodeURIComponent(chatId);
        await firebaseDb.collection('raoprime_messages').doc(messageObj.id).set({
          chatId,
          ...messageObj
        }, { merge: true });

        await firebaseDb.collection('raoprime_chats').doc(chatId).set({
          chatId,
          clientName,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      } catch (e) {
        console.warn('Async Firestore write notice:', e.message);
      }
    }
  });
}

// Trackers declared at global scope

// Instant RAM seen update + non-blocking background Firestore sync
async function markChatMessagesSeen(rawChatId, readerRole) {
  const chatId = normalizeChatId(rawChatId);
  const store = ensureMemoryStore();
  if (!store[chatId]) return false;

  const now = new Date().toISOString();
  const updatedIds = [];

  for (const msg of store[chatId]) {
    const isIncomingForReader = readerRole === 'Raoprime'
      ? (msg.sender !== 'Raoprime' && msg.sender !== 'RP')
      : (msg.sender === 'Raoprime' || msg.sender === 'RP');
    if (isIncomingForReader && msg.status !== 'seen') {
      msg.status = 'seen';
      msg.seenAt = now;
      updatedIds.push(msg.id);
    }
  }

  // If nothing changed, return instantly in 0ms!
  if (updatedIds.length === 0) return false;

  // Debounced write to disk for persistence
  if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
  saveDebounceTimer = setTimeout(() => {
    saveAllLocalChats(store);
  }, 250);

  // Broadcast read status in 0ms!
  broadcastToRoom(chatId, 'chat:read', { reader: readerRole, updatedIds });
  setImmediate(async () => {
    initFirebase();
    if (isFirebaseConnected && firebaseDb) {
      try {
        const batch = firebaseDb.batch();
        for (const id of updatedIds) {
          batch.update(firebaseDb.collection('raoprime_messages').doc(id), {
            status: 'seen',
            seenAt: now
          });
        }
        await batch.commit();
      } catch (e) {
        console.warn('Async seen batch commit notice:', e.message);
      }
    }
  });

  return true;
}

// Heartbeat Endpoint to track Live Presence (Active vs Offline)
app.post('/api/chat/heartbeat', (req, res) => {
  const { chatId: rawChatId = 'default', sender = 'Client' } = req.body;
  const chatId = normalizeChatId(rawChatId);
  const now = Date.now();
  if (sender === 'Raoprime') {
    globalAdminPresence = now;
  }
  if (!presenceStatus[chatId]) presenceStatus[chatId] = {};
  presenceStatus[chatId][sender] = now;
  res.json({ success: true });
});

// Explicit Mark As Seen Endpoint
app.post('/api/chat/seen', async (req, res) => {
  const { chatId: rawChatId = 'default', reader = 'Client' } = req.body;
  const chatId = normalizeChatId(rawChatId);
  await markChatMessagesSeen(chatId, reader);
  res.json({ success: true });
});

// ──────────────────────────────────────────────────────────────
// Chat APIs
// ──────────────────────────────────────────────────────────────

// Get Messages & Real-time Typing + Presence State
app.get('/api/chat/messages', async (req, res) => {
  try {
    const rawChatId = req.query.chatId || 'default';
    const chatId = normalizeChatId(rawChatId);
    const reader = req.query.reader || (req.headers['x-admin-token'] ? 'Raoprime' : null);

    // If a reader is actively querying, mark other party's messages as seen and refresh presence
    if (reader) {
      const now = Date.now();
      if (reader === 'Raoprime') globalAdminPresence = now;
      if (!presenceStatus[chatId]) presenceStatus[chatId] = {};
      presenceStatus[chatId][reader] = now;
      await markChatMessagesSeen(chatId, reader);
    }

    const messages = await getChatMessages(chatId);

    const now = Date.now();
    const chatTyping = typingStatus[chatId] || {};
    const chatPresence = presenceStatus[chatId] || {};

    const activeTyping = {};
    for (const [sender, time] of Object.entries(chatTyping)) {
      if (now - time < 3500) {
        activeTyping[sender] = true;
      }
    }

    const isClientOnline = getClientOnlineStatus(chatId);
    // Admin is ALWAYS active (Instagram style always-online)
    const isRaoprimeOnline = true;

    const onlineStatus = {
      Client: isClientOnline,
      Raoprime: true
    };

    res.json({
      success: true,
      chatId,
      canonicalChatId: chatId,
      messages,
      typing: activeTyping,
      online: onlineStatus,
      isEnded: endedChatsSet.has(chatId),
      verification: (() => {
        const foundKey = Object.keys(verificationsStore).find(
          (k) => k.toLowerCase() === chatId.toLowerCase() || k.toLowerCase() === rawChatId.toLowerCase(),
        );
        const ver = foundKey ? verificationsStore[foundKey] : (verificationsStore[chatId] || {});
        if (ver.status === 'pending' && ver.submittedAt && (now - ver.submittedAt >= VERIFICATION_DELAY_MS)) {
          ver.verified = true;
          ver.status = 'verified';
          ver.verifiedAt = new Date().toISOString();
          saveVerifications(verificationsStore);
        }
        const remainingMs = ver.status === 'pending' && ver.submittedAt ? Math.max(0, VERIFICATION_DELAY_MS - (now - ver.submittedAt)) : 0;
        return {
          verified: Boolean(ver.verified),
          status: ver.status || (ver.verified ? 'verified' : (ver.photoUrl ? 'pending' : 'none')),
          photoUrl: ver.photoUrl || null,
          email: ver.email || null,
          provider: ver.provider || 'custom',
          name: ver.name || null,
          phoneNumber: ver.phoneNumber || null,
          role: ver.role || null,
          bio: ver.bio || null,
          submittedAt: ver.submittedAt || null,
          remainingMinutes: Math.ceil(remainingMs / 60000),
          verifiedAt: ver.verifiedAt || null,
          isRequested: Boolean(ver.isRequested)
        };
      })(),
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});


// ──────────────────────────────────────────────────────────────
// Client Photo Identity Verification Endpoints (Google Trust & 20-Min Auto Review)
// ──────────────────────────────────────────────────────────────

app.get('/api/chat/verification', async (req, res) => {
  try {
    const rawChatId = req.query.chatId || 'default';
    const chatId = normalizeChatId(rawChatId);
    const store = loadVerifications();
    const foundKey = Object.keys(store).find(k => k.toLowerCase() === chatId.toLowerCase() || k.toLowerCase() === rawChatId.toLowerCase());
    let ver = foundKey ? store[foundKey] : (verificationsStore[chatId] || null);

    // Hydrate profile from Firestore if not present on local disk (e.g. cold Render instance)
    if (!ver) {
      initFirebase();
      if (isFirebaseConnected && firebaseDb) {
        try {
          const snap = await firebaseDb.collection('raoprime_chats').doc(chatId).get();
          if (snap.exists && snap.data()?.profile) {
            const p = snap.data().profile;
            ver = {
              verified: Boolean(p.verified),
              status: p.status || 'none',
              provider: p.provider || 'direct',
              photoUrl: p.photoUrl || null,
              email: p.email || null,
              name: p.name || snap.data().clientName || null,
              phoneNumber: p.phoneNumber || null,
              role: p.role || null,
              bio: p.bio || null,
              updatedAt: p.updatedAt || null
            };
            verificationsStore[chatId] = ver;
            saveVerifications(verificationsStore);
          }
        } catch (fbErr) {}
      }
    }

    ver = ver || { verified: false, status: 'none', photoUrl: null };
    const intel = clientIntelStore[chatId] || {};

    res.json({
      success: true,
      chatId,
      verified: Boolean(ver.verified),
      status: ver.status || (ver.verified ? 'verified' : (ver.photoUrl ? 'pending' : 'none')),
      photoUrl: ver.photoUrl || intel.photoUrl || null,
      email: ver.email || intel.email || null,
      provider: ver.provider || 'custom',
      name: ver.name || (intel.clientName && intel.clientName !== 'Guest Visitor' ? intel.clientName : null),
      phoneNumber: ver.phoneNumber || intel.phone || null,
      role: ver.role || intel.role || null,
      bio: ver.bio || intel.bio || null,
      submittedAt: ver.submittedAt || null,
      remainingMs: 0,
      remainingMinutes: 0,
      verifiedAt: ver.verifiedAt || null,
      isRequested: Boolean(ver.isRequested)
    });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});


// Original Google Identity Verification (Auto-fetches Profile Picture & Verified Email)

// ─── Client Intelligence & Rich Telemetry Collector ──────────────────────────
app.post('/api/chat/telemetry', async (req, res) => {
  try {
    const { chatId: rawChatId, clientName, phone, email, photoUrl, telemetry } = req.body || {};
    if (!rawChatId) return res.status(400).json({ success: false, error: 'chatId required' });
    const chatId = normalizeChatId(rawChatId);

    const clientIp = (
      req.headers['x-forwarded-for']?.split(',')[0] ||
      req.headers['cf-connecting-ip'] ||
      req.socket.remoteAddress ||
      ''
    ).trim();

    const geo = await lookupIpGeo(clientIp);
    const now = new Date().toISOString();
    const existing = clientIntelStore[chatId] || {};

    const cleanPhone = phone || existing.phone || verificationsStore[chatId]?.phoneNumber || null;
    const cleanEmail = email || existing.email || verificationsStore[chatId]?.email || null;
    const cleanPhoto = photoUrl || existing.photoUrl || verificationsStore[chatId]?.photoUrl || null;

    const updated = {
      chatId,
      clientName: clientName || existing.clientName || chatId,
      phone: cleanPhone,
      email: cleanEmail,
      photoUrl: cleanPhoto,
      isVerified: Boolean(verificationsStore[chatId]?.verified),
      verificationStatus: verificationsStore[chatId]?.status || 'none',

      // Network & Location Telemetry
      ip: clientIp || existing.ip || 'Unknown',
      city: geo.city || existing.city || '',
      region: geo.region || existing.region || '',
      country: geo.country || existing.country || '',
      countryCode: geo.countryCode || existing.countryCode || '',
      zip: geo.zip || existing.zip || '',
      isp: geo.isp || existing.isp || '',

      // Deep Device Specs
      deviceModel: telemetry?.deviceModel || existing.deviceModel || 'Unknown Device',
      deviceBrand: telemetry?.deviceBrand || existing.deviceBrand || '',
      deviceType: telemetry?.deviceType || existing.deviceType || 'Mobile',
      os: telemetry?.os || existing.os || 'Unknown OS',
      browser: telemetry?.browser || existing.browser || 'Unknown Browser',
      screen: telemetry?.screen || existing.screen || '',
      viewport: telemetry?.viewport || existing.viewport || '',
      dpr: telemetry?.dpr || existing.dpr || 1,
      connection: telemetry?.connection || existing.connection || 'WiFi/Cellular',
      downlink: telemetry?.downlink || existing.downlink || null,
      rtt: telemetry?.rtt || existing.rtt || null,
      battery: telemetry?.battery || existing.battery || null,
      gpu: telemetry?.gpu || existing.gpu || '',
      ram: telemetry?.ram || existing.ram || '',
      cpuCores: telemetry?.cpuCores || existing.cpuCores || null,
      touchPoints: telemetry?.touchPoints || existing.touchPoints || null,
      platform: telemetry?.platform || existing.platform || '',
      language: telemetry?.language || existing.language || '',
      timezone: telemetry?.timezone || geo.timezone || existing.timezone || 'Asia/Kolkata',
      localTime: telemetry?.localTime || existing.localTime || '',
      referrer: telemetry?.referrer || existing.referrer || '',

      firstSeen: existing.firstSeen || now,
      lastSeen: now,
      visitCount: (existing.visitCount || 0) + 1
    };

    clientIntelStore[chatId] = updated;
    saveClientIntel(clientIntelStore);

    // Sync phone/email/photo into verificationsStore if available
    if (cleanPhone || cleanEmail || cleanPhoto) {
      if (!verificationsStore[chatId]) verificationsStore[chatId] = { verified: false, status: 'none' };
      if (cleanPhone) verificationsStore[chatId].phoneNumber = cleanPhone;
      if (cleanEmail) verificationsStore[chatId].email = cleanEmail;
      if (cleanPhoto) verificationsStore[chatId].photoUrl = cleanPhoto;
      saveVerifications(verificationsStore);
    }

    // Broadcast live telemetry update to admin & room
    broadcastToRoom(chatId, 'chat:telemetry-updated', { chatId, intel: updated });
    broadcastToRoom('all', 'chat:telemetry-updated', { chatId, intel: updated });

    res.json({ success: true, intel: updated });
  } catch (err) {
    console.error('telemetry error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/admin/client-intel/:chatId', requireAdminAuth, (req, res) => {
  try {
    const rawChatId = req.params.chatId;
    if (!rawChatId) return res.status(400).json({ success: false, error: 'chatId required' });
    const chatId = normalizeChatId(rawChatId);
    const intel = clientIntelStore[chatId] || null;
    res.json({ success: true, intel });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});


// Environment-Configured Google OAuth 2.0 Credentials (Zero secrets in source code)
const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
const GOOGLE_CLIENT_SECRET = (process.env.GOOGLE_CLIENT_SECRET || '').trim();

// Public Google Client ID Config
app.get('/api/auth/google/config', (req, res) => {
  res.json({ clientId: GOOGLE_CLIENT_ID || null });
});

// Google OAuth 2.0 Web Redirection Endpoint
app.get('/api/auth/google', (req, res) => {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    return res.status(503).json({ success: false, error: 'Google OAuth credentials not configured on server.' });
  }
  const host = req.get('host');
  const protocol = req.protocol === 'https' || req.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
  const callbackUrl = `${protocol}://${host}/api/auth/google/callback`;
  const chatId = req.query.chatId || 'default';

  const googleAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
    `client_id=${encodeURIComponent(GOOGLE_CLIENT_ID)}` +
    `&redirect_uri=${encodeURIComponent(callbackUrl)}` +
    `&response_type=code` +
    `&scope=${encodeURIComponent('openid email profile')}` +
    `&state=${encodeURIComponent(chatId)}` +
    `&prompt=select_account`;

  res.redirect(googleAuthUrl);
});

// Google OAuth 2.0 Callback (Exchanges Code for Token, Extracts Name, Email & Picture DP)
app.get('/api/auth/google/callback', async (req, res) => {
  const { code, state: rawChatId = 'default' } = req.query;
  if (!code) {
    return res.redirect(`/chat?chat=${encodeURIComponent(rawChatId)}&auth_error=no_code`);
  }

  try {
    const host = req.get('host');
    const protocol = req.protocol === 'https' || req.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
    const callbackUrl = `${protocol}://${host}/api/auth/google/callback`;

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: callbackUrl,
        grant_type: 'authorization_code'
      })
    });

    const tokenData = await tokenRes.json();
    if (!tokenData.id_token) {
      console.warn('Google token exchange error:', tokenData);
      return res.redirect(`/chat?chat=${encodeURIComponent(rawChatId)}&auth_error=token_failed`);
    }

    const parts = tokenData.id_token.split('.');
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));

    // Permanent Username is strictly whatever is before @gmail.com (cannot be changed)
    const emailPrefix = (payload.email || '').split('@')[0].trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '');
    const normChatId = normalizeChatId(emailPrefix || rawChatId);
    const photoUrl = payload.picture || null;
    const email = payload.email;
    const name = payload.name || normChatId;
    const now = new Date().toISOString();

    // Seamlessly migrate guest session messages to the permanent Google account username
    const memStore = ensureMemoryStore();
    if (rawChatId !== 'default' && rawChatId !== normChatId && memStore[rawChatId] && memStore[rawChatId].length > 0) {
      if (!memStore[normChatId]) memStore[normChatId] = [];
      memStore[rawChatId].forEach(m => {
        if (!memStore[normChatId].find(x => x.id === m.id)) {
          memStore[normChatId].push({ ...m, chatId: normChatId });
        }
      });
      delete memStore[rawChatId];
      saveAllLocalChats(memStore);
    }

    verificationsStore[normChatId] = {
      verified: true,
      status: 'verified',
      provider: 'google',
      photoUrl,
      email,
      name,
      username: normChatId,
      phoneNumber: verificationsStore[normChatId]?.phoneNumber || null,
      verifiedAt: now,
      updatedAt: now,
      isRequested: false
    };
    saveVerifications(verificationsStore);

    if (!clientIntelStore[normChatId]) clientIntelStore[normChatId] = { chatId: normChatId, clientName: name };
    clientIntelStore[normChatId].email = email;
    clientIntelStore[normChatId].photoUrl = photoUrl;
    clientIntelStore[normChatId].isVerified = true;
    clientIntelStore[normChatId].verificationStatus = 'verified';
    saveClientIntel(clientIntelStore);

    broadcastToRoom(normChatId, 'chat:verification-updated', {
      chatId: normChatId,
      verified: true,
      status: 'verified',
      provider: 'google',
      photoUrl,
      email,
      name,
      verifiedAt: now
    });
    broadcastToAdmins('chat:verification-updated', {
      chatId: normChatId,
      verified: true,
      status: 'verified',
      provider: 'google',
      photoUrl,
      email,
      name,
      verifiedAt: now
    });

    console.log(`✅ [Google OAuth 2.0] User ${name} (${email}) authenticated. Default DP set: ${photoUrl}`);

    res.redirect(`/chat?chat=${encodeURIComponent(normChatId)}&google_verified=1`);
  } catch (err) {
    console.error('Google callback error:', err);
    res.redirect(`/chat?chat=${encodeURIComponent(rawChatId)}&auth_error=exception`);
  }
});

app.post('/api/chat/verify-google', async (req, res) => {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit('google-verify', ip, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return res.status(429).json({ success: false, error: `Too many requests. Retry in ${rl.retryAfterSec}s.` });
    }

    const { chatId: rawChatId = 'default', credential, idToken } = req.body || {};
    const rawJwt = String(credential || idToken || '').trim();
    if (!rawJwt) {
      return res.status(400).json({ success: false, error: 'Signed Google ID token credential is required' });
    }

    // Cryptographically verify token via Google's official tokeninfo endpoint (zero extra npm deps)
    const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(rawJwt)}`);
    if (!verifyRes.ok) {
      return res.status(401).json({ success: false, error: 'Invalid or expired Google credential' });
    }
    const tokenInfo = await verifyRes.json();
    if (GOOGLE_CLIENT_ID && tokenInfo.aud !== GOOGLE_CLIENT_ID) {
      return res.status(401).json({ success: false, error: 'Google token audience mismatch' });
    }
    if (!tokenInfo.email || tokenInfo.email_verified !== 'true') {
      return res.status(401).json({ success: false, error: 'Google email is not verified' });
    }

    const emailPrefix = String(tokenInfo.email).split('@')[0].trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '');
    const chatId = normalizeChatId(emailPrefix || rawChatId);
    const photoUrl = tokenInfo.picture || null;
    const email = tokenInfo.email;
    const name = tokenInfo.name || chatId;
    const now = new Date().toISOString();

    const memStore = ensureMemoryStore();
    if (rawChatId !== 'default' && rawChatId !== chatId && memStore[rawChatId] && memStore[rawChatId].length > 0) {
      if (!memStore[chatId]) memStore[chatId] = [];
      memStore[rawChatId].forEach(m => {
        if (!memStore[chatId].find(x => x.id === m.id)) {
          memStore[chatId].push({ ...m, chatId: chatId });
        }
      });
      delete memStore[rawChatId];
      saveAllLocalChats(memStore);
    }

    verificationsStore[chatId] = {
      verified: true,
      status: 'verified',
      provider: 'google',
      photoUrl,
      email,
      name,
      username: chatId,
      phoneNumber: verificationsStore[chatId]?.phoneNumber || null,
      verifiedAt: now,
      updatedAt: now,
      isRequested: false
    };
    saveVerifications(verificationsStore);

    if (!clientIntelStore[chatId]) clientIntelStore[chatId] = { chatId, clientName: name };
    clientIntelStore[chatId].email = email;
    clientIntelStore[chatId].photoUrl = photoUrl;
    clientIntelStore[chatId].isVerified = true;
    clientIntelStore[chatId].verificationStatus = 'verified';
    saveClientIntel(clientIntelStore);

    broadcastToRoom(chatId, 'chat:verification-updated', {
      chatId,
      verified: true,
      status: 'verified',
      provider: 'google',
      photoUrl,
      email,
      name,
      verifiedAt: now
    });
    broadcastToAdmins('chat:verification-updated', {
      chatId,
      verified: true,
      status: 'verified',
      provider: 'google',
      photoUrl,
      email,
      name,
      verifiedAt: now
    });

    console.log(`[Google Auth] Client ${chatId} verified with Google (${email}). Default DP set: ${photoUrl}`);

    res.json({
      success: true,
      chatId,
      username: chatId,
      verified: true,
      status: 'verified',
      provider: 'google',
      photoUrl,
      email,
      name,
      verifiedAt: now
    });
  } catch (err) {
    console.error('verify-google error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/chat/verify-photo', (req, res) => {
  try {
    const { chatId: rawChatId = 'default', photoData, phoneNumber, enabled } = req.body;
    const chatId = normalizeChatId(rawChatId);

    if (typeof enabled !== 'undefined' && !enabled) {
      verificationsStore[chatId] = {
        verified: false,
        status: 'none',
        photoUrl: null,
        phoneNumber: null,
        updatedAt: new Date().toISOString()
      };
      saveVerifications(verificationsStore);
      broadcastToRoom(chatId, 'chat:verification-updated', {
        chatId,
        verified: false,
        status: 'none',
        photoUrl: null,
        phoneNumber: null
      });
      return res.json({ success: true, verified: false, status: 'none', photoUrl: null });
    }

    if (!photoData || typeof photoData !== 'string') {
      return res.status(400).json({ success: false, error: 'Photo data is required' });
    }

    let buffer;
    let ext = 'jpg';
    const matches = photoData.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
    if (matches) {
      ext = matches[1] === 'jpeg' ? 'jpg' : matches[1];
      buffer = Buffer.from(matches[2], 'base64');
    } else {
      buffer = Buffer.from(photoData, 'base64');
    }

    const cleanName = chatId.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const storedFileName = `verify_${cleanName}_${Date.now()}.${ext}`;
    const filePath = path.join(VAULT_DIR, storedFileName);
    fs.writeFileSync(filePath, buffer);

    const photoUrl = `/api/download/${storedFileName}`;
    const cleanPhone = (phoneNumber || '').toString().trim();
    const now = new Date().toISOString();

    // Authentic Instant Profile Photo Update (No fake delays)
    if (!verificationsStore[chatId]) {
      verificationsStore[chatId] = {
        verified: false,
        status: 'active',
        provider: 'custom',
        email: null,
        name: chatId
      };
    }

    verificationsStore[chatId].photoUrl = photoUrl;
    if (cleanPhone) verificationsStore[chatId].phoneNumber = cleanPhone;
    verificationsStore[chatId].updatedAt = now;
    saveVerifications(verificationsStore);

    if (!clientIntelStore[chatId]) clientIntelStore[chatId] = { chatId };
    clientIntelStore[chatId].photoUrl = photoUrl;
    if (cleanPhone) clientIntelStore[chatId].phoneNumber = cleanPhone;
    saveClientIntel(clientIntelStore);

    // Broadcast instant update so client & admin see new DP immediately
    broadcastToRoom(chatId, 'chat:verification-updated', {
      chatId,
      ...verificationsStore[chatId]
    });
    broadcastToAdmins('chat:verification-updated', {
      chatId,
      ...verificationsStore[chatId]
    });

    res.json({
      success: true,
      profile: verificationsStore[chatId],
      photoUrl,
      phoneNumber: cleanPhone
    });
  } catch (err) {
    console.error('verify-photo error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update User Profile Details Endpoint (Name, Role/Craft, Bio, Phone, Email, Avatar)
app.post('/api/chat/profile/update', (req, res) => {
  try {
    const { chatId: rawChatId = 'default', name, phoneNumber, email, role, bio, photoUrl } = req.body || {};
    const chatId = normalizeChatId(rawChatId);
    const now = new Date().toISOString();

    if (photoUrl !== undefined && photoUrl !== null && photoUrl !== '') {
      const s = String(photoUrl).trim();
      const isValidData = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s) && s.length <= 260000;
      const isValidHttp = (/^https?:\/\//i.test(s) || s.startsWith('/assets/') || s.startsWith('/api/download/')) && !/["'<>`]/.test(s);
      if (!isValidData && !isValidHttp) {
        return res.status(400).json({ success: false, error: 'Unsupported avatar format or image exceeds 180KB compressed limit' });
      }
    }

    if (!verificationsStore[chatId]) {
      verificationsStore[chatId] = {
        verified: false,
        status: 'guest',
        provider: 'direct',
        photoUrl: null,
        email: null,
        name: null,
        phoneNumber: null,
        role: null,
        bio: null,
        updatedAt: now
      };
    }

    const v = verificationsStore[chatId];
    if (typeof name === 'string') {
      v.name = name.trim().slice(0, 80) || null;
    }
    if (phoneNumber !== undefined) {
      v.phoneNumber = phoneNumber ? String(phoneNumber).trim().slice(0, 40) : null;
    }
    if (email !== undefined) {
      v.email = email ? String(email).trim().slice(0, 120) : null;
    }
    if (role !== undefined) {
      v.role = role ? String(role).trim().slice(0, 60) : null;
    }
    if (bio !== undefined) {
      v.bio = bio ? String(bio).trim().slice(0, 260) : null;
    }
    if (photoUrl !== undefined) {
      v.photoUrl = photoUrl ? String(photoUrl) : null;
    }
    v.updatedAt = now;
    saveVerifications(verificationsStore);

    if (!clientIntelStore[chatId]) clientIntelStore[chatId] = { chatId };
    if (v.name) clientIntelStore[chatId].clientName = v.name;
    if (phoneNumber !== undefined) clientIntelStore[chatId].phone = v.phoneNumber;
    if (email !== undefined) clientIntelStore[chatId].email = v.email;
    if (role !== undefined) clientIntelStore[chatId].role = v.role;
    if (bio !== undefined) clientIntelStore[chatId].bio = v.bio;
    if (photoUrl !== undefined) clientIntelStore[chatId].photoUrl = v.photoUrl;
    saveClientIntel(clientIntelStore);

    const linkedUser = findUserByChatId(chatId);
    if (linkedUser) {
      if (v.name) linkedUser.displayName = v.name;
      if (role !== undefined) linkedUser.role = v.role;
      if (bio !== undefined) linkedUser.bio = v.bio;
      if (phoneNumber !== undefined) linkedUser.phoneNumber = v.phoneNumber;
      if (email !== undefined) linkedUser.email = v.email;
      if (photoUrl !== undefined) linkedUser.photoUrl = v.photoUrl;
      linkedUser.updatedAt = now;
      scheduleUsersSave();
      syncUserToFirestore(linkedUser);
    }

    setImmediate(async () => {
      initFirebase();
      if (isFirebaseConnected && firebaseDb) {
        try {
          await firebaseDb.collection('raoprime_chats').doc(chatId).set({
            chatId,
            clientName: v.name || clientIntelStore[chatId].clientName || chatId,
            profile: { ...v },
            updatedAt: now
          }, { merge: true });
        } catch (e) {}
      }
    });

    broadcastToRoom(chatId, 'chat:verification-updated', {
      chatId,
      ...v
    });
    broadcastToAdmins('chat:verification-updated', {
      chatId,
      ...v
    });

    res.json({ success: true, chatId, profile: v, user: linkedUser ? sanitizePublicUser(linkedUser) : null });
  } catch (err) {
    console.error('profile/update error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ──────────────────────────────────────────────────────────────
// Username + Scrypt Password Authentication Routes
// ──────────────────────────────────────────────────────────────
app.get('/api/auth/check-username', async (req, res) => {
  const rl = checkRateLimit('auth_check', getClientIp(req), 45, 60 * 1000);
  if (!rl.allowed) {
    return res.status(429).json({ success: false, available: false, error: `Slow down (${rl.retryAfterSec}s)` });
  }
  const check = validateUsernameFormat(req.query.username || '');
  if (!check.valid) {
    return res.json({ success: true, valid: false, available: false, normalized: check.normalized, reason: check.reason });
  }
  const existing = await findUserWithFallback(check.normalized);
  const taken = Boolean(existing);
  return res.json({
    success: true,
    valid: true,
    available: !taken,
    normalized: check.normalized,
    reason: taken ? 'Username is already taken.' : null,
  });
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit('auth_register', ip, 8, 15 * 60 * 1000);
    if (!rl.allowed) {
      return res.status(429).json({ success: false, error: `Too many registrations. Retry in ${rl.retryAfterSec}s` });
    }

    const { username: rawUser, password, displayName, role, linkGuestChatId } = req.body || {};
    const check = validateUsernameFormat(rawUser);
    if (!check.valid) {
      return res.status(400).json({ success: false, error: check.reason });
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      return res.status(400).json({ success: false, error: 'Password must be 6–128 characters.' });
    }

    const username = check.normalized;
    const existing = await findUserWithFallback(username);
    if (existing) {
      return res.status(409).json({ success: false, error: 'Username already exists. Sign in instead.' });
    }

    let chatId = normalizeChatId(username);
    if (linkGuestChatId) {
      const candidate = normalizeChatId(linkGuestChatId);
      const conflictOwner = findUserByChatId(candidate);
      if (candidate && candidate !== 'default' && candidate.length >= 2 && !conflictOwner) {
        chatId = candidate;
      }
    }

    const { passwordSalt, passwordHash, hashAlgo } = await hashPasswordScrypt(password);
    const existingVer = (await hydrateProfileForChat(chatId)) || verificationsStore[chatId] || {};
    const cleanName = (typeof displayName === 'string' && displayName.trim())
      ? displayName.trim().slice(0, 80)
      : (existingVer.name || username);
    const cleanRole = (typeof role === 'string' && role.trim())
      ? role.trim().slice(0, 60)
      : (existingVer.role || 'Indie Vocalist');
    const nowIso = new Date().toISOString();

    const newUser = {
      username,
      displayName: cleanName,
      chatId,
      passwordHash,
      passwordSalt,
      hashAlgo,
      role: cleanRole,
      bio: existingVer.bio || '',
      photoUrl: existingVer.photoUrl || null,
      email: existingVer.email || null,
      phoneNumber: existingVer.phoneNumber || null,
      verified: Boolean(existingVer.verified),
      tokenVersion: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      lastLoginAt: nowIso,
    };

    usersMemoryStore[username] = newUser;
    saveUsersStoreSync();
    await syncUserToFirestoreAwait(newUser);

    verificationsStore[chatId] = {
      verified: Boolean(newUser.verified),
      status: existingVer.status || (newUser.verified ? 'verified' : 'active'),
      provider: 'username',
      photoUrl: newUser.photoUrl,
      email: newUser.email,
      name: newUser.displayName,
      phoneNumber: newUser.phoneNumber,
      role: newUser.role,
      bio: newUser.bio,
      username,
      updatedAt: nowIso,
    };
    saveVerifications(verificationsStore);

    if (!clientIntelStore[chatId]) clientIntelStore[chatId] = { chatId };
    clientIntelStore[chatId].clientName = newUser.displayName;
    clientIntelStore[chatId].role = newUser.role;
    clientIntelStore[chatId].username = username;
    saveClientIntel(clientIntelStore);

    const token = signUserSessionToken(newUser);
    setSessionCookieOnRes(req, res, token);

    return res.status(201).json({
      success: true,
      token,
      user: sanitizePublicUser(newUser),
      profile: { chatId, ...verificationsStore[chatId] },
      library: sanitizeUserLibrary(newUser.library),
    });
  } catch (err) {
    console.error('auth/register error:', err);
    return res.status(500).json({ success: false, error: 'Registration failed. Please retry.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const ip = getClientIp(req);
    const { username: rawUser, password } = req.body || {};
    const username = normalizeUsername(rawUser);

    const rl = checkRateLimit('auth_login', `${ip}:${username || 'anon'}`, 12, 15 * 60 * 1000);
    if (!rl.allowed) {
      return res.status(429).json({ success: false, error: `Too many login attempts. Retry in ${rl.retryAfterSec}s` });
    }
    if (!username || typeof password !== 'string' || !password) {
      return res.status(400).json({ success: false, error: 'Enter your username and password.' });
    }

    const user = await findUserWithFallback(username);
    const ok = await verifyPasswordScrypt(password, user);
    if (!ok || !user) {
      return res.status(401).json({ success: false, error: 'Invalid username or password.' });
    }

    const nowIso = new Date().toISOString();
    user.lastLoginAt = nowIso;
    scheduleUsersSave();
    syncUserToFirestore(user);

    const hydratedVer = await hydrateProfileForChat(user.chatId);
    const ver = hydratedVer || verificationsStore[user.chatId] || {
      verified: Boolean(user.verified),
      status: 'active',
      provider: 'username',
      photoUrl: user.photoUrl || null,
      email: user.email || null,
      name: user.displayName || user.username,
      phoneNumber: user.phoneNumber || null,
      role: user.role || 'Indie Vocalist',
      bio: user.bio || '',
      username: user.username,
    };

    const token = signUserSessionToken(user);
    setSessionCookieOnRes(req, res, token);

    return res.json({
      success: true,
      token,
      user: sanitizePublicUser(user),
      profile: { chatId: user.chatId, ...ver },
      library: sanitizeUserLibrary(user.library),
    });
  } catch (err) {
    console.error('auth/login error:', err);
    return res.status(500).json({ success: false, error: 'Sign-in failed. Please retry.' });
  }
});

app.get('/api/auth/me', async (req, res) => {
  const token = extractUserTokenFromRequest(req);
  const user = await verifyUserSessionToken(token);
  if (!user) {
    return res.status(401).json({ success: false, authenticated: false, error: 'Session expired or not signed in.' });
  }
  const hydratedVer = await hydrateProfileForChat(user.chatId);
  const ver = hydratedVer || verificationsStore[user.chatId] || {
    verified: Boolean(user.verified),
    status: 'active',
    provider: 'username',
    photoUrl: user.photoUrl || null,
    email: user.email || null,
    name: user.displayName || user.username,
    phoneNumber: user.phoneNumber || null,
    role: user.role || 'Indie Vocalist',
    bio: user.bio || '',
    username: user.username,
  };
  return res.json({
    success: true,
    authenticated: true,
    user: sanitizePublicUser(user),
    profile: { chatId: user.chatId, ...ver },
    library: sanitizeUserLibrary(user.library),
  });
});

app.get('/api/auth/library', async (req, res) => {
  const token = extractUserTokenFromRequest(req);
  const user = await verifyUserSessionToken(token);
  if (!user) {
    return res.status(401).json({ success: false, error: 'Sign in first to access synced library.' });
  }
  return res.json({
    success: true,
    library: sanitizeUserLibrary(user.library),
  });
});

app.put('/api/auth/library', async (req, res) => {
  try {
    const token = extractUserTokenFromRequest(req);
    const user = await verifyUserSessionToken(token);
    if (!user) {
      return res.status(401).json({ success: false, error: 'Sign in first to sync library.' });
    }
    const existing = sanitizeUserLibrary(user.library);
    const incoming = req.body && typeof req.body === 'object' ? req.body : {};
    const sanitized = sanitizeUserLibrary({
      likedSongs: incoming.likedSongs !== undefined ? incoming.likedSongs : existing.likedSongs,
      likedVideoIds: incoming.likedVideoIds !== undefined ? incoming.likedVideoIds : existing.likedVideoIds,
      savedTrackIds: incoming.savedTrackIds !== undefined ? incoming.savedTrackIds : existing.savedTrackIds,
      subscribedChannel: incoming.subscribedChannel !== undefined ? incoming.subscribedChannel : existing.subscribedChannel,
      playbackHistory: incoming.playbackHistory !== undefined ? incoming.playbackHistory : existing.playbackHistory,
      playlists: incoming.playlists !== undefined ? incoming.playlists : existing.playlists,
      updatedAt: new Date().toISOString(),
    });
    user.library = sanitized;
    user.updatedAt = sanitized.updatedAt;
    scheduleUsersSave();
    syncUserToFirestore(user);
    return res.json({
      success: true,
      library: sanitized,
    });
  } catch (err) {
    console.error('auth/library PUT error:', err);
    return res.status(500).json({ success: false, error: 'Could not sync library.' });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  const token = extractUserTokenFromRequest(req);
  const user = await verifyUserSessionToken(token);
  if (user && (req.body?.allDevices || req.query?.all === 'true')) {
    user.tokenVersion = Number(user.tokenVersion || 1) + 1;
    scheduleUsersSave();
    syncUserToFirestore(user);
  }
  clearSessionCookieOnRes(req, res);
  return res.json({ success: true });
});

app.post('/api/auth/change-password', async (req, res) => {
  try {
    const token = extractUserTokenFromRequest(req);
    const user = await verifyUserSessionToken(token);
    if (!user) {
      return res.status(401).json({ success: false, error: 'Sign in first to update your password.' });
    }
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 6 || newPassword.length > 128) {
      return res.status(400).json({ success: false, error: 'New password must be 6–128 characters.' });
    }
    const validCurrent = await verifyPasswordScrypt(currentPassword, user);
    if (!validCurrent) {
      return res.status(401).json({ success: false, error: 'Current password is incorrect.' });
    }
    const { passwordSalt, passwordHash, hashAlgo } = await hashPasswordScrypt(newPassword);
    user.passwordSalt = passwordSalt;
    user.passwordHash = passwordHash;
    user.hashAlgo = hashAlgo;
    user.tokenVersion = Number(user.tokenVersion || 1) + 1;
    user.updatedAt = new Date().toISOString();
    saveUsersStoreSync();
    await syncUserToFirestoreAwait(user);

    const nextToken = signUserSessionToken(user);
    setSessionCookieOnRes(req, res, nextToken);
    return res.json({ success: true, token: nextToken, user: sanitizePublicUser(user) });
  } catch (err) {
    console.error('auth/change-password error:', err);
    return res.status(500).json({ success: false, error: 'Could not update password.' });
  }
});

app.post('/api/admin/verify-client', requireAdminAuth, (req, res) => {
  try {
    const { chatId: rawChatId, approve } = req.body;
    if (!rawChatId) return res.status(400).json({ success: false, error: 'chatId required' });
    const chatId = normalizeChatId(rawChatId);
    let ver = verificationsStore[chatId] || { verified: false, status: 'none', photoUrl: null };

    if (approve) {
      ver.verified = true;
      ver.status = 'verified';
      ver.verifiedAt = new Date().toISOString();
    } else {
      ver.verified = false;
      ver.status = 'none';
    }
    verificationsStore[chatId] = ver;
    saveVerifications(verificationsStore);

    broadcastToRoom(chatId, 'chat:verification-updated', {
      chatId,
      verified: ver.verified,
      status: ver.status,
      photoUrl: ver.photoUrl || null,
      phoneNumber: ver.phoneNumber || null,
      verifiedAt: ver.verifiedAt || null
    });

    res.json({ success: true, verified: ver.verified, status: ver.status });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/admin/request-verification', requireAdminAuth, (req, res) => {
  try {
    const { chatId: rawChatId } = req.body;
    if (!rawChatId) return res.status(400).json({ success: false, error: 'chatId required' });
    const chatId = normalizeChatId(rawChatId);
    if (!verificationsStore[chatId]) verificationsStore[chatId] = { verified: false, photoUrl: null };
    verificationsStore[chatId].isRequested = true;
    saveVerifications(verificationsStore);

    broadcastToRoom(chatId, 'chat:verification-requested', { chatId });
    res.json({ success: true, message: 'Verification requested from client' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update Real-time Typing Status
app.post('/api/chat/typing', (req, res) => {
  const { chatId: rawChatId = 'default', sender = 'Client', isTyping } = req.body;
  const chatId = normalizeChatId(rawChatId);
  const now = Date.now();
  if (sender === 'Raoprime') {
    globalAdminPresence = now;
  }
  if (!typingStatus[chatId]) typingStatus[chatId] = {};
  if (!presenceStatus[chatId]) presenceStatus[chatId] = {};

  presenceStatus[chatId][sender] = now; // Typing immediately confirms active presence
  typingStatus[chatId][sender] = isTyping ? now : 0;
  broadcastToRoom(chatId, 'chat:typing', { sender, isTyping: Boolean(isTyping) });
  res.json({ success: true });
});

function sanitizeChatAction(rawAction, sender) {
  if (!rawAction || typeof rawAction !== 'object') return null;
  if (sender !== 'Raoprime' && sender !== 'RP') return null;
  if (rawAction.kind !== 'demo_submit_invite') return null;
  return {
    kind: 'demo_submit_invite',
    title: String(rawAction.title || 'Demo Submission Unlocked').trim().slice(0, 120),
    subtitle: String(
      rawAction.subtitle ||
      'Raoprime Studio invited you to upload your unreleased track, vocal memo, or Drive link.'
    ).trim().slice(0, 260),
    ctaLabel: String(rawAction.ctaLabel || 'Open Submit Studio').trim().slice(0, 48),
  };
}

// Post Text Message
app.post('/api/chat/send', async (req, res) => {
  try {
    const rl = checkRateLimit('chat-send', getClientIp(req), 45, 60 * 1000);
    if (!rl.allowed) {
      return res.status(429).json({ success: false, error: `Slow down — retry in ${rl.retryAfterSec}s` });
    }
    const { chatId: rawChatId = 'default', sender = 'Client', text = '', replyTo, id: clientId, action } = req.body;
    const chatId = normalizeChatId(rawChatId);
    const sanitizedAction = sanitizeChatAction(action, sender);
    if (!String(text || '').trim() && !sanitizedAction) {
      return res.status(400).json({ success: false, error: 'Empty message' });
    }

    if (endedChatsSet.has(chatId) && sender !== 'Raoprime' && sender !== 'RP') {
      return res.status(403).json({ success: false, error: 'This conversation has ended. Please start a new chat.' });
    }

    if (clientId && typeof clientId === 'string') {
      const existingMsgs = await getChatMessages(chatId);
      const duplicate = existingMsgs.find((m) => m && m.id === clientId);
      if (duplicate) {
        return res.json({ success: true, message: duplicate, deduplicated: true });
      }
    }

    const now = Date.now();
    if (sender === 'Raoprime') {
      globalAdminPresence = now;
    }
    if (!presenceStatus[chatId]) presenceStatus[chatId] = {};
    presenceStatus[chatId][sender] = now;

    // Reset typing when message is sent
    if (typingStatus[chatId]) typingStatus[chatId][sender] = 0;

    const otherSender = (sender === 'Raoprime' || sender === 'RP') ? 'Client' : 'Raoprime';
    const isOtherOnline = otherSender === 'Raoprime'
      ? true // Admin is ALWAYS active
      : Boolean(presenceStatus[chatId]?.Client && (now - presenceStatus[chatId].Client < 10000));

    const newMsg = {
      id: clientId || ('msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6)),
      sender, // 'Client' or 'Raoprime'
      type: sanitizedAction ? 'action' : 'text',
      text: String(text || '').trim() || (sanitizedAction ? sanitizedAction.title : ''),
      status: isOtherOnline ? 'delivered' : 'sent',
      timestamp: new Date().toISOString()
    };
    if (sanitizedAction) {
      newMsg.action = sanitizedAction;
    }

    if (replyTo && replyTo.id) {
      newMsg.replyTo = {
        id: replyTo.id,
        sender: replyTo.sender || 'Client',
        text: (replyTo.text || '').slice(0, 200)
      };
    }

    const savedMsg = await saveChatMessage(chatId, newMsg);

    res.json({ success: true, message: savedMsg || newMsg });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Edit Existing Text Message
app.post('/api/chat/message/edit', async (req, res) => {
  try {
    const { chatId: rawChatId = 'default', messageId, text, sender } = req.body;
    const chatId = normalizeChatId(rawChatId);
    if (!messageId || !text || !text.trim()) {
      return res.status(400).json({ success: false, error: 'Message ID and text are required' });
    }

    const store = ensureMemoryStore();
    if (!store[chatId]) {
      return res.status(404).json({ success: false, error: 'Chat not found' });
    }

    const msg = store[chatId].find(m => m.id === messageId);
    if (!msg) {
      return res.status(404).json({ success: false, error: 'Message not found' });
    }

    if (msg.type !== 'text') {
      return res.status(400).json({ success: false, error: 'Only text messages can be edited' });
    }

    const adminToken = req.headers['x-admin-token'];
    const isAdmin = adminToken && activeAdminSessions.has(adminToken);

    // Permission check: Admin can edit any message; Client can edit client-sent messages
    if (!isAdmin && sender) {
      const isSenderRaoprime = (sender === 'Raoprime' || sender === 'RP');
      const isMsgRaoprime = (msg.sender === 'Raoprime' || msg.sender === 'RP');
      if (isSenderRaoprime !== isMsgRaoprime) {
        return res.status(403).json({ success: false, error: 'Unauthorized to edit this message' });
      }
    }

    msg.text = text.trim();
    msg.isEdited = true;
    msg.editedAt = new Date().toISOString();

    // Debounced disk save
    if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
    saveDebounceTimer = setTimeout(() => {
      saveAllLocalChats(store);
    }, 250);

    // Broadcast edit in 0ms!
    broadcastToRoom(chatId, 'chat:edit', { messageId, text: msg.text, isEdited: true, editedAt: msg.editedAt });

    // Non-blocking Firestore sync
    setImmediate(async () => {
      initFirebase();
      if (isFirebaseConnected && firebaseDb) {
        try {
          await firebaseDb.collection('raoprime_messages').doc(messageId).set({
            text: msg.text,
            isEdited: true,
            editedAt: msg.editedAt
          }, { merge: true });
        } catch (e) {
          console.warn('Async message edit Firestore notice:', e.message);
        }
      }
    });

    res.json({ success: true, message: msg });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Emoji Reaction Endpoint (WhatsApp Style)

// Unsend / Delete Message (Client can unsend own; Admin has freedom to delete BOTH)
app.post('/api/chat/message/delete', async (req, res) => {
  try {
    const { chatId: rawChatId = 'default', messageId, sender = 'Client' } = req.body;
    const chatId = normalizeChatId(rawChatId);
    if (!messageId) {
      return res.status(400).json({ success: false, error: 'Message ID is required' });
    }

    const store = ensureMemoryStore();
    if (!store[chatId]) {
      return res.status(404).json({ success: false, error: 'Chat not found' });
    }

    const idx = store[chatId].findIndex(m => m.id === messageId);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: 'Message not found' });
    }

    const msg = store[chatId][idx];
    const adminToken = req.headers['x-admin-token'] || (req.headers.authorization && req.headers.authorization.split(' ')[1]);
    const isAdmin = Boolean(adminToken && activeAdminSessions.has(adminToken));

    // Client can only unsend their own; Admin has freedom to delete ANY message
    if (!isAdmin) {
      const isClientSender = (msg.sender === 'Client' || (sender && msg.sender === sender));
      const isMsgRaoprime = (msg.sender === 'Raoprime' || msg.sender === 'RP');
      if (isMsgRaoprime || !isClientSender) {
        return res.status(403).json({ success: false, error: 'Clients can only unsend their own messages' });
      }
    }

    store[chatId].splice(idx, 1);

    if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
    saveDebounceTimer = setTimeout(() => saveAllLocalChats(store), 250);

    // Broadcast instant deletion in 0ms!
    broadcastToRoom(chatId, 'chat:deleted', {
      chatId,
      messageId,
      deletedBy: isAdmin ? 'Raoprime' : (sender || 'Client')
    });

    // Firestore async delete
    setImmediate(async () => {
      initFirebase();
      if (isFirebaseConnected && firebaseDb) {
        try {
          await firebaseDb.collection('raoprime_messages').doc(messageId).delete();
        } catch (e) {}
      }
    });

    res.json({ success: true, messageId, chatId });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/chat/message/react', async (req, res) => {
  try {
    const { chatId: rawChatId = 'default', messageId, emoji, sender = 'Client' } = req.body;
    const chatId = normalizeChatId(rawChatId);
    if (!messageId || !emoji) {
      return res.status(400).json({ success: false, error: 'Message ID and emoji are required' });
    }

    const store = ensureMemoryStore();
    if (!store[chatId]) {
      return res.status(404).json({ success: false, error: 'Chat not found' });
    }

    const msg = store[chatId].find(m => m.id === messageId);
    if (!msg) {
      return res.status(404).json({ success: false, error: 'Message not found' });
    }

    if (!msg.reactions) msg.reactions = {};
    const key = (sender === 'Raoprime' || sender === 'RP') ? 'Raoprime' : 'Client';
    if (msg.reactions[key] === emoji) {
      delete msg.reactions[key];
    } else {
      msg.reactions[key] = emoji;
    }

    if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
    saveDebounceTimer = setTimeout(() => {
      saveAllLocalChats(store);
    }, 250);

    // Broadcast reaction in 0ms!
    broadcastToRoom(chatId, 'chat:reaction', { messageId, reactions: msg.reactions });

    setImmediate(async () => {
      initFirebase();
      if (isFirebaseConnected && firebaseDb) {
        try {
          await firebaseDb.collection('raoprime_messages').doc(messageId).set({
            reactions: msg.reactions
          }, { merge: true });
        } catch (e) {
          console.warn('Async reaction Firestore notice:', e.message);
        }
      }
    });

    res.json({ success: true, reactions: msg.reactions });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Calling disabled per executive specification (focused messaging & file portal)
app.all('/api/call/*', (req, res) => {
  res.json({ success: false, error: 'Calling disabled' });
});

// ──────────────────────────────────────────────────────────────
// Admin Authentication Endpoints (Environment-Configured HMAC)
// ──────────────────────────────────────────────────────────────

app.post('/api/admin/login', (req, res) => {
  if (!ADMIN_PASSWORD_HASH) {
    return res.status(503).json({
      success: false,
      error: 'Admin password is not configured on the server (.env ADMIN_PASSWORD).'
    });
  }
  const ip = req.ip || req.connection?.remoteAddress || 'unknown';
  const now = Date.now();

  const attemptInfo = loginAttempts.get(ip) || { count: 0, blockedUntil: 0 };
  if (attemptInfo.blockedUntil > now) {
    const remainingSec = Math.ceil((attemptInfo.blockedUntil - now) / 1000);
    return res.status(429).json({
      success: false,
      error: `Security lock active. Try again in ${remainingSec} seconds.`
    });
  }

  const { password } = req.body;
  if (!password || typeof password !== 'string') {
    return res.status(400).json({ success: false, error: 'Password required' });
  }

  // Timing-safe HMAC hash comparison
  const inputHash = crypto.createHmac('sha256', SERVER_SECRET).update(password.trim()).digest('hex');
  const isMatch = crypto.timingSafeEqual(Buffer.from(inputHash), Buffer.from(ADMIN_PASSWORD_HASH));

  if (!isMatch) {
    attemptInfo.count += 1;
    if (attemptInfo.count >= 5) {
      attemptInfo.blockedUntil = now + 15 * 60 * 1000; // 15 mins block
      loginAttempts.set(ip, attemptInfo);
      return res.status(429).json({
        success: false,
        error: 'Too many incorrect attempts. Security lockout active for 15 minutes.'
      });
    } else {
      loginAttempts.set(ip, attemptInfo);
      const remaining = 5 - attemptInfo.count;
      return res.status(401).json({
        success: false,
        error: `Incorrect password. ${remaining} attempt(s) remaining.`
      });
    }
  }

  // Clear attempts on success
  loginAttempts.delete(ip);

  // Generate 256-bit cryptographically secure session token
  const token = crypto.randomBytes(32).toString('hex');
  activeAdminSessions.add(token);

  res.json({ success: true, token });
});

app.post('/api/admin/logout', requireAdminAuth, (req, res) => {
  const token = req.headers['x-admin-token'] || req.query.token;
  if (token) activeAdminSessions.delete(token);
  res.json({ success: true });
});

app.get('/api/admin/verify', requireAdminAuth, (req, res) => {
  res.json({ success: true });
});

// ──────────────────────────────────────────────────────────────
// Admin APIs: Inbox & Chat Management (Protected)
// ──────────────────────────────────────────────────────────────

// List all active conversations for the Admin Portal (Ultra-Fast 0ms RAM Read)

// Rename Client / Chat (Admin only)
app.post('/api/admin/chat/rename', requireAdminAuth, async (req, res) => {
  try {
    const { oldChatId: rawOld, newChatId: rawNew } = req.body;
    if (!rawOld || !rawNew) {
      return res.status(400).json({ success: false, error: 'Both oldChatId and newChatId are required' });
    }

    const oldChatId = normalizeChatId(rawOld.trim());
    const newChatId = rawNew.trim();

    if (!newChatId) {
      return res.status(400).json({ success: false, error: 'New chat name cannot be empty' });
    }

    if (oldChatId.toLowerCase() === newChatId.toLowerCase()) {
      return res.json({ success: true, oldChatId, newChatId });
    }

    const store = ensureMemoryStore();
    if (!store[oldChatId]) {
      return res.status(404).json({ success: false, error: `Chat '${oldChatId}' not found` });
    }

    const oldMessages = store[oldChatId].map(m => ({ ...m, chatId: newChatId }));

    if (store[newChatId]) {
      // Merge into existing chat
      const combined = [...store[newChatId], ...oldMessages];
      const seen = new Set();
      const deduped = [];
      for (const m of combined) {
        if (!seen.has(m.id)) {
          seen.add(m.id);
          deduped.push(m);
        }
      }
      deduped.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      store[newChatId] = deduped;
    } else {
      store[newChatId] = oldMessages;
    }

    delete store[oldChatId];

    // Persist
    if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
    saveDebounceTimer = setTimeout(() => saveAllLocalChats(store), 250);

    // Sync Firestore
    setImmediate(async () => {
      initFirebase();
      if (isFirebaseConnected && firebaseDb) {
        try {
          await firebaseDb.collection('raoprime_chats').doc(newChatId).set({
            chatId: newChatId,
            clientName: newChatId,
            updatedAt: new Date().toISOString()
          }, { merge: true });
          await firebaseDb.collection('raoprime_chats').doc(oldChatId).delete();
        } catch (e) {
          console.warn('Firebase rename notice:', e.message);
        }
      }
    });

    // Broadcast rename event via WebSocket
    broadcastToRoom(oldChatId, 'chat:renamed', { oldChatId, newChatId });
    broadcastToRoom(newChatId, 'chat:renamed', { oldChatId, newChatId });

    console.log(`✏️ [Admin] Renamed chat '${oldChatId}' -> '${newChatId}'`);
    res.json({ success: true, oldChatId, newChatId });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/admin/chats', requireAdminAuth, async (req, res) => {
  try {
    const chatList = [];
    const now = Date.now();
    globalAdminPresence = now;

    const store = ensureMemoryStore();
    for (const [chatId, messages] of Object.entries(store)) {
      if (!Array.isArray(messages) || messages.length === 0) continue;

      const lastMsg = messages[messages.length - 1];
      const files = messages.filter((m) => m.type === 'file' && m.file);
      const clientName = chatId === 'default' ? 'General Desk' : decodeURIComponent(chatId);

      const chatTyping = typingStatus[chatId] || {};
      const isClientOnline = getClientOnlineStatus(chatId);
      const isClientTyping = Boolean(chatTyping.Client && (now - chatTyping.Client < 3500));
      const unseenCount = messages.filter(m => (m.sender !== 'Raoprime' && m.sender !== 'RP') && m.status !== 'seen').length;

      const ver = verificationsStore[chatId] || {};
      if (ver.status === 'pending' && ver.submittedAt && (now - ver.submittedAt >= VERIFICATION_DELAY_MS)) {
        ver.verified = true;
        ver.status = 'verified';
        ver.verifiedAt = new Date().toISOString();
        saveVerifications(verificationsStore);
      }
      const remainingMs = ver.status === 'pending' && ver.submittedAt ? Math.max(0, VERIFICATION_DELAY_MS - (now - ver.submittedAt)) : 0;

      chatList.push({
        isVerified: Boolean(ver.verified),
        verificationStatus: ver.status || (ver.verified ? 'verified' : (ver.photoUrl ? 'pending' : 'none')),
        verifiedPhoto: ver.photoUrl || clientIntelStore[chatId]?.photoUrl || null,
        verifiedEmail: ver.email || clientIntelStore[chatId]?.email || null,
        provider: ver.provider || 'custom',
        phoneNumber: ver.phoneNumber || clientIntelStore[chatId]?.phone || null,
        displayName: ver.name || (clientIntelStore[chatId]?.clientName && clientIntelStore[chatId].clientName !== 'Guest Visitor' ? clientIntelStore[chatId].clientName : null) || clientName,
        role: ver.role || clientIntelStore[chatId]?.role || '',
        bio: ver.bio || clientIntelStore[chatId]?.bio || '',
        intel: clientIntelStore[chatId] || null,
        verifiedAt: ver.verifiedAt || null,
        submittedAt: ver.submittedAt || null,
        remainingMinutes: Math.ceil(remainingMs / 60000),
        chatId,
        clientName: ver.name || clientName,
        totalMessages: messages.length,
        totalFiles: files.length,
        files: files.map((f) => f.file),
        isOnline: isClientOnline,
        isTyping: isClientTyping,
        unseenCount,
        isEnded: endedChatsSet.has(chatId),
        lastMessage: {
          sender: lastMsg.sender,
          text: lastMsg.type === 'file' ? `📁 [File] ${lastMsg.file.originalName}` : lastMsg.text,
          status: lastMsg.status || 'seen',
          timestamp: lastMsg.timestamp,
          type: lastMsg.type
        }
      });
    }

    // Sort by latest message descending
    chatList.sort((a, b) => new Date(b.lastMessage.timestamp) - new Date(a.lastMessage.timestamp));

    res.json({ success: true, count: chatList.length, chats: chatList });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Admin: Download All Files for a client in a single ZIP
app.get('/api/admin/download-all/:chatId', requireAdminAuth, async (req, res) => {
  try {
    const chatId = normalizeChatId(req.params.chatId);
    const messages = await getChatMessages(chatId);
    const files = messages.filter((m) => m.type === 'file' && m.file);

    if (files.length === 0) {
      return res.status(404).send('No files found for this conversation');
    }

    const archive = archiver('zip', { zlib: { level: 6 } });
    const cleanName = sanitizeFilename(chatId);
    const zipName = `Raoprime_${cleanName}_Documents.zip`;

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(zipName)}"`);

    archive.pipe(res);

    for (const f of files) {
      const fPath = resolveSafePath(VAULT_DIR, f.file?.storedName);
      if (fPath && fs.existsSync(fPath)) {
        archive.file(fPath, { name: f.file.originalName });
      }
    }

    archive.finalize();
  } catch (err) {
    res.status(500).send('ZIP error: ' + err.message);
  }
});

// Admin: End or Reopen Client Conversation
app.post('/api/admin/chat/end', requireAdminAuth, async (req, res) => {
  try {
    const { chatId: rawChatId, action = 'end' } = req.body;
    if (!rawChatId) return res.status(400).json({ success: false, error: 'Chat ID required' });
    const chatId = normalizeChatId(rawChatId);

    if (action === 'end') {
      endedChatsSet.add(chatId);
      saveEndedChats();

      // Append system message in the chat
      const endMsg = {
        chatId,
        id: 'msg_sys_' + Date.now(),
        sender: 'System',
        type: 'system',
        text: 'Your chat Ends',
        timestamp: new Date().toISOString()
      };
      await saveChatMessage(chatId, endMsg);

      // 0ms Real-time WebSocket broadcast to room
      broadcastToRoom(chatId, 'chat:ended', { chatId, isEnded: true });
      return res.json({ success: true, isEnded: true });
    } else {
      endedChatsSet.delete(chatId);
      saveEndedChats();
      broadcastToRoom(chatId, 'chat:ended', { chatId, isEnded: false });
      return res.json({ success: true, isEnded: false });
    }
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Admin: Delete an entire chat and its files permanently
app.delete('/api/admin/chat/:chatId', requireAdminAuth, async (req, res) => {
  try {
    const rawChatId = req.params.chatId;
    if (!rawChatId) {
      return res.status(400).json({ success: false, error: 'Chat ID required' });
    }
    const chatId = normalizeChatId(rawChatId);

    // 1. Delete from Firebase Firestore if connected
    initFirebase();
    if (isFirebaseConnected && firebaseDb) {
      try {
        await firebaseDb.collection('raoprime_chats').doc(chatId).delete();
        const msgs = await firebaseDb.collection('raoprime_messages').where('chatId', '==', chatId).get();
        for (const doc of msgs.docs) {
          await doc.ref.delete();
        }
      } catch (fbErr) {
        console.warn('Firebase delete warning:', fbErr.message);
      }
    }

    // 2. Delete from In-Memory & Local JSON Storage
    const store = ensureMemoryStore();
    if (store[chatId]) {
      const messages = store[chatId] || [];
      for (const m of messages) {
        if (m.type === 'file' && m.file && m.file.storedName) {
          const fPath = resolveSafePath(VAULT_DIR, m.file.storedName);
          if (fPath && fs.existsSync(fPath)) {
            try { fs.unlinkSync(fPath); } catch (e) {}
          }
        }
      }
      delete store[chatId];
      saveAllLocalChats(store);
    }

    // 3. Clear typing and presence state
    if (presenceStatus[chatId]) {
      delete presenceStatus[chatId];
    }
    if (typingStatus[chatId]) {
      delete typingStatus[chatId];
    }

    res.json({ success: true, message: `Chat ${chatId} deleted successfully` });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});


// ──────────────────────────────────────────────────────────────
// Zero-Error Chunked File Streaming into Chat
// Vercel Serverless Ready (2MB Chunks)
// ──────────────────────────────────────────────────────────────

// Periodically prune stale incomplete chunk upload folders older than 2 hours
function cleanupStaleChunks() {
  try {
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    for (const entry of fs.readdirSync(CHUNKS_DIR)) {
      if (entry === '.gitkeep') continue;
      const dirPath = path.join(CHUNKS_DIR, entry);
      const stat = fs.statSync(dirPath);
      if (stat.isDirectory() && stat.mtimeMs < cutoff) {
        fs.rmSync(dirPath, { recursive: true, force: true });
      }
    }
  } catch {}
}
setInterval(cleanupStaleChunks, 60 * 60 * 1000).unref();

// Optional Direct-to-Object-Storage Pre-Signed URL Endpoint (Backblaze B2 / Cloudflare R2 / S3)
app.post('/api/storage/presign', (req, res) => {
  const rl = checkRateLimit('presign', getClientIp(req), 20, 60 * 60 * 1000);
  if (!rl.allowed) {
    return res.status(429).json({ success: false, error: `Upload limit reached. Retry in ${rl.retryAfterSec}s` });
  }
  if (!objectStorage.isConfigured()) {
    return res.json({ success: false, mode: 'local', error: 'Object storage not configured; use chunked upload.' });
  }
  const { chatId: rawChatId = 'default', fileName, fileSize, fileType, scope = 'vault' } = req.body || {};
  const sizeNum = Number(fileSize || 0);
  if (!fileName || !Number.isFinite(sizeNum) || sizeNum <= 0 || sizeNum > MAX_CHAT_UPLOAD_BYTES) {
    return res.status(400).json({ success: false, error: `File size must be between 1B and ${Math.round(MAX_CHAT_UPLOAD_BYTES / 1048576)}MB` });
  }
  const chatId = normalizeChatId(rawChatId);
  const ext = path.extname(String(fileName)).toLowerCase();
  if (['.html', '.htm', '.svg', '.js', '.exe', '.bat', '.sh', '.apk'].includes(ext)) {
    return res.status(400).json({ success: false, error: 'Executable or markup extensions are not permitted.' });
  }
  const safeName = sanitizeFilename(path.basename(fileName, ext)).slice(0, 48) || 'media';
  const keyPrefix = scope === 'demo' ? 'demos' : scope === 'avatar' ? 'avatars' : `vault/${sanitizeFilename(chatId)}`;
  const objectKey = `${keyPrefix}/${safeName}_${Date.now()}${ext}`;
  const putUrl = objectStorage.createPresignedUrl('PUT', objectKey, 300, { 'content-type': fileType || 'application/octet-stream' });
  return res.json({
    success: true,
    mode: 's3',
    objectKey,
    putUrl,
    downloadUrl: `/api/download/${encodeURIComponent(objectKey)}`,
  });
});

// 1. Init Upload Session
app.post('/api/upload/init', (req, res) => {
  try {
    const rl = checkRateLimit('upload-init', getClientIp(req), 20, 60 * 60 * 1000);
    if (!rl.allowed) {
      return res.status(429).json({ success: false, error: `Upload limit reached. Retry in ${rl.retryAfterSec}s` });
    }
    const { uploadId: rawUploadId, fileName, fileSize, totalChunks, chunkSize, fileType, chatId: rawChatId = 'default', sender = 'Client' } = req.body;
    const chatId = normalizeChatId(rawChatId);
    const uploadId = sanitizeFilename(String(rawUploadId || '')).replace(/\./g, '_');
    const numericSize = Number(fileSize || 0);
    const numericChunks = Number(totalChunks || 0);
    if (!uploadId || !fileName || !numericChunks || numericChunks < 1 || numericChunks > 200) {
      return res.status(400).json({ success: false, error: 'Missing or invalid upload parameters' });
    }
    if (numericSize > MAX_CHAT_UPLOAD_BYTES) {
      return res.status(413).json({ success: false, error: 'File exceeds 25MB limit for chat attachments.' });
    }
    const ext = path.extname(String(fileName)).toLowerCase();
    if (['.html', '.htm', '.svg', '.js', '.mjs', '.xml', '.exe', '.bat', '.cmd', '.sh'].includes(ext)) {
      return res.status(400).json({ success: false, error: 'Unsupported file extension.' });
    }

    if (endedChatsSet.has(chatId) && sender !== 'Raoprime' && sender !== 'RP') {
      return res.status(403).json({ success: false, error: 'This conversation has ended. Please start a new chat.' });
    }

    const sessionDir = resolveSafePath(CHUNKS_DIR, uploadId);
    if (!sessionDir) return res.status(400).json({ success: false, error: 'Invalid uploadId' });
    if (!fs.existsSync(sessionDir)) fs.mkdirSync(sessionDir, { recursive: true });

    const metadata = {
      uploadId,
      fileName: sanitizeFilename(fileName),
      originalName: fileName,
      fileSize: Number(fileSize),
      totalChunks: Number(totalChunks),
      chunkSize: Number(chunkSize),
      fileType: fileType || 'application/octet-stream',
      chatId,
      sender,
      createdAt: new Date().toISOString()
    };
    fs.writeFileSync(path.join(sessionDir, 'metadata.json'), JSON.stringify(metadata, null, 2), 'utf8');

    res.json({ success: true, uploadId });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 2. Stream Individual Chunk directly to disk (with strict size limit)
app.post('/api/upload/chunk', (req, res) => {
  const uploadId = sanitizeFilename(String(req.headers['x-upload-id'] || req.query.uploadId || '')).replace(/\./g, '_');
  const chunkIndex = parseInt(req.headers['x-chunk-index'] || req.query.chunkIndex, 10);
  const totalChunks = parseInt(req.headers['x-total-chunks'] || req.query.totalChunks, 10);

  if (!uploadId || isNaN(chunkIndex) || chunkIndex < 0 || chunkIndex > 200) {
    return res.status(400).json({ success: false, error: 'Invalid chunk headers' });
  }

  const sessionDir = resolveSafePath(CHUNKS_DIR, uploadId);
  if (!sessionDir || !fs.existsSync(sessionDir)) {
    return res.status(404).json({ success: false, error: 'Upload session not found' });
  }

  const chunkPath = resolveSafePath(sessionDir, `chunk_${chunkIndex}`);
  if (!chunkPath) return res.status(400).json({ success: false, error: 'Invalid chunk index' });
  const writeStream = fs.createWriteStream(chunkPath);

  let receivedBytes = 0;
  let aborted = false;
  req.on('data', (chunk) => {
    receivedBytes += chunk.length;
    if (receivedBytes > 6 * 1024 * 1024 && !aborted) {
      aborted = true;
      req.unpipe(writeStream);
      writeStream.destroy();
      try { fs.unlinkSync(chunkPath); } catch {}
      if (!res.headersSent) res.status(413).json({ success: false, error: 'Chunk size exceeds 6MB cap' });
    }
  });

  req.pipe(writeStream);

  writeStream.on('finish', () => {
    if (!aborted && !res.headersSent) {
      res.json({ success: true, uploadId, chunkIndex, totalChunks });
    }
  });

  writeStream.on('error', (err) => {
    if (!res.headersSent) res.status(500).json({ success: false, error: err.message });
  });
});

// 3. Finalize, save to Cloud GridFS / Disk & append file message to chat
app.post('/api/upload/finalize', async (req, res) => {
  req.setTimeout(600000); // 10 minutes timeout for high-capacity 20-30 min 4K/1080p video files
  try {
    const uploadId = sanitizeFilename(String(req.body.uploadId || '')).replace(/\./g, '_');
    if (!uploadId) return res.status(400).json({ success: false, error: 'Upload ID required' });

    const sessionDir = resolveSafePath(CHUNKS_DIR, uploadId);
    if (!sessionDir) return res.status(400).json({ success: false, error: 'Invalid uploadId' });
    const metaPath = path.join(sessionDir, 'metadata.json');
    if (!fs.existsSync(metaPath)) return res.status(404).json({ success: false, error: 'Metadata not found' });

    const metadata = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const { fileName, originalName, fileSize, totalChunks, chatId, sender, fileType } = metadata;

    // Verify all chunks
    for (let i = 0; i < totalChunks; i++) {
      if (!fs.existsSync(path.join(sessionDir, `chunk_${i}`))) {
        return res.status(400).json({ success: false, error: `Missing chunk ${i}` });
      }
    }

    const fileExt = path.extname(fileName);
    const baseName = path.basename(fileName, fileExt);
    const finalStoredName = `${baseName}_${uploadId.slice(-6)}${fileExt}`;
    const finalFilePath = path.join(VAULT_DIR, finalStoredName);

    // 1GB+ Ultra-High Capacity Chunk Assembler
    // Appends each chunk sequentially with backpressure (< 10MB RAM usage)
    // Deletes each chunk immediately after append to preserve disk space
    if (fs.existsSync(finalFilePath)) {
      try { fs.unlinkSync(finalFilePath); } catch (e) {}
    }

    for (let i = 0; i < totalChunks; i++) {
      const cPath = path.join(sessionDir, `chunk_${i}`);
      if (!fs.existsSync(cPath)) {
        return res.status(400).json({ success: false, error: `Missing chunk ${i}` });
      }
      await pipeline(
        fs.createReadStream(cPath),
        fs.createWriteStream(finalFilePath, { flags: 'a' })
      );
      try { fs.unlinkSync(cPath); } catch (e) {}
    }

    let gridFsId = null;

    let downloadUrl = `/api/download/${finalStoredName}`;
    if (objectStorage.isConfigured()) {
      try {
        const upRes = await objectStorage.uploadFileFromDisk(`vault/${finalStoredName}`, finalFilePath, fileType || 'application/octet-stream');
        if (upRes.ok) {
          downloadUrl = `/api/download/${finalStoredName}?s3=${encodeURIComponent(upRes.key)}`;
          try { fs.unlinkSync(finalFilePath); } catch {}
        }
      } catch (objErr) {
        console.warn('Object storage upload fallback to local disk:', objErr.message);
      }
    }

    // Cleanup session dir
    try {
      if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
      if (fs.existsSync(sessionDir)) fs.rmdirSync(sessionDir);
    } catch (e) {}

    // Add file message to chat thread
    const nowMs = Date.now();
    const otherSender = (sender === 'Raoprime' || sender === 'RP') ? 'Client' : 'Raoprime';
    const isOtherOnline = otherSender === 'Raoprime'
      ? true // Admin is ALWAYS active
      : Boolean(presenceStatus[chatId]?.Client && (nowMs - presenceStatus[chatId].Client < 10000));

    const fileMessage = {
      id: 'msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      sender: sender || 'Client',
      type: 'file',
      status: isOtherOnline ? 'delivered' : 'sent',
      file: {
        fileId: uploadId,
        originalName,
        storedName: finalStoredName,
        fileSize,
        formattedSize: formatBytes(fileSize),
        fileType,
        downloadUrl,
        gridFsId
      },
      timestamp: new Date().toISOString()
    };

    await saveChatMessage(chatId, fileMessage);

    res.json({ success: true, message: fileMessage });
  } catch (err) {
    console.error('Finalize error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Download / Preview File Endpoint (Supports Object Storage Redirect + XSS-Safe Headers)
app.get(['/api/download/:storedName', '/api/vault/download/:storedName'], async (req, res) => {
  try {
    const storedName = req.params.storedName;
    if (req.query.s3 && objectStorage.isConfigured()) {
      const signed = objectStorage.resolveDownloadUrl(String(req.query.s3), 300);
      if (signed) return res.redirect(302, signed);
    }

    const filePath = resolveSafePath(VAULT_DIR, storedName);
    const forceDownload = req.query.download === '1' || req.query.dl === '1';
    const ext = path.extname(storedName || '').toLowerCase();

    if (filePath && fs.existsSync(filePath)) {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      // Prevent inline browser script execution on uploaded HTML/SVG/XML/documents
      if (forceDownload || !INLINE_SAFE_MEDIA_EXTS.has(ext)) {
        res.setHeader('Content-Disposition', `attachment; filename="${sanitizeFilename(storedName)}"`);
        return res.sendFile(filePath);
      }
      res.setHeader('Cache-Control', 'private, max-age=3600');
      return res.sendFile(filePath);
    }

    if (ALLOWED_CHAT_IMAGE_EXTS.has(ext)) {
      const fallback = path.join(ASSETS_DIR, 'rp-logo.jpg');
      if (fs.existsSync(fallback)) {
        return res.sendFile(fallback);
      }
    }

    res.status(404).send('File not found');
  } catch (err) {
    res.status(500).send('Download error: ' + err.message);
  }
});

// ──────────────────────────────────────────────────────────────
// Real Demo Drop Submissions API (Public Intake + Protected Admin)
// ──────────────────────────────────────────────────────────────
function loadSubmissions() {
  try {
    if (fs.existsSync(SUBMISSIONS_FILE)) {
      const raw = JSON.parse(fs.readFileSync(SUBMISSIONS_FILE, 'utf8'));
      return Array.isArray(raw) ? raw : [];
    }
  } catch (e) {
    console.warn('Notice reading submissions:', e.message);
  }
  return [];
}

function saveSubmissions(list) {
  try {
    writeJsonAtomicSync(SUBMISSIONS_FILE, list);
  } catch (e) {
    console.warn('Notice saving submissions:', e.message);
  }
}

async function persistDemoRecord(entry) {
  const list = loadSubmissions();
  list.unshift(entry);
  saveSubmissions(list);

  initFirebase();
  if (isFirebaseConnected && firebaseDb) {
    try {
      await firebaseDb.collection('raoprime_demos').doc(entry.id).set(entry);
    } catch (fbErr) {
      console.warn('Firebase demo save notice:', fbErr.message);
    }
  }

  for (const [ws, meta] of wsClients.entries()) {
    if (ws.readyState === WebSocket.OPEN && !isClientMeta(meta)) {
      try { ws.send(JSON.stringify({ event: 'demo:submitted', demo: entry })); } catch (e) {}
    }
  }
}

const ALLOWED_DEMO_EXTS = new Set(['.mp3', '.wav', '.flac', '.m4a', '.ogg', '.aac', '.zip', '.webm']);

app.post('/api/demos/submit', async (req, res) => {
  const ctype = String(req.headers['content-type'] || '').toLowerCase();

  if (ctype.includes('multipart/form-data')) {
    const fields = {};
    let uploadedFile = null;
    let fileError = null;
    let busboyFinished = false;
    let fileWritePromise = Promise.resolve();

    try {
      const bb = Busboy({ headers: req.headers, limits: { fileSize: 50 * 1024 * 1024, files: 1 } });

      bb.on('field', (name, val) => {
        fields[name] = String(val || '').trim();
      });

      bb.on('file', (fieldname, fileStream, info) => {
        const originalName = info?.filename || 'demo.mp3';
        const ext = path.extname(originalName).toLowerCase();
        if (!originalName || !ALLOWED_DEMO_EXTS.has(ext)) {
          fileError = `Unsupported audio format (${ext || 'unknown'}). Allowed: .mp3, .wav, .flac, .m4a, .ogg, .aac, .zip`;
          fileStream.resume();
          return;
        }
        const safeBase = sanitizeFilename(path.basename(originalName, ext)).slice(0, 48) || 'demo';
        const storedName = `${safeBase}_${Date.now()}${ext}`;
        const destPath = resolveSafePath(DEMOS_DIR, storedName);
        if (!destPath) {
          fileError = 'Invalid demo filename';
          fileStream.resume();
          return;
        }

        let byteCount = 0;
        let truncated = false;
        const out = fs.createWriteStream(destPath);
        fileWritePromise = new Promise((resolve) => {
          fileStream.on('data', chunk => { byteCount += chunk.length; });
          fileStream.on('limit', () => {
            truncated = true;
            fileError = 'Audio file exceeds 50MB limit. Share a cloud link for larger multi-track zips.';
          });
          out.on('finish', () => {
            if (truncated || fileError) {
              try { fs.unlinkSync(destPath); } catch (e) {}
            } else if (byteCount > 0) {
              uploadedFile = {
                originalName,
                storedName,
                fileSize: byteCount,
                formattedSize: formatBytes(byteCount),
                mimeType: info?.mimeType || 'audio/mpeg',
                audioUrl: `/api/demos/audio/${storedName}`
              };
            }
            resolve();
          });
          out.on('error', (err) => {
            fileError = err.message;
            resolve();
          });
        });
        fileStream.pipe(out);
      });

      bb.on('finish', async () => {
        if (busboyFinished) return;
        busboyFinished = true;
        await fileWritePromise;
        if (fileError) {
          return res.status(400).json({ success: false, error: fileError });
        }
        const artistName = (fields.artistName || '').slice(0, 120);
        const trackTitle = (fields.trackTitle || '').slice(0, 160);
        const genre = (fields.genre || 'Indie Acoustic').slice(0, 60);
        const trackUrl = (fields.trackUrl || '').slice(0, 500);
        const contactInfo = (fields.contactInfo || '').slice(0, 160);
        const story = (fields.story || '').slice(0, 2000);
        const demoChatId = (fields.chatId || '').trim().slice(0, 80);

        if (!artistName || !trackTitle) {
          return res.status(400).json({ success: false, error: 'Artist name and track title are required.' });
        }
        if (!uploadedFile && !trackUrl) {
          return res.status(400).json({ success: false, error: 'Please attach an audio file or paste a track URL.' });
        }

        const entry = {
          id: 'demo_' + Date.now() + '_' + crypto.randomBytes(3).toString('hex'),
          chatId: demoChatId || null,
          artistName,
          trackTitle,
          genre,
          trackUrl: trackUrl || null,
          contactInfo: contactInfo || null,
          story: story || '',
          file: uploadedFile,
          status: 'pending',
          submittedAt: new Date().toISOString()
        };
        await persistDemoRecord(entry);
        return res.json({ success: true, submission: entry });
      });

      bb.on('error', (err) => {
        if (!res.headersSent) res.status(400).json({ success: false, error: err.message });
      });

      req.pipe(bb);
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
    return;
  }

  // JSON fallback submission (link-based demo)
  try {
    const artistName = String(req.body.artistName || '').trim().slice(0, 120);
    const trackTitle = String(req.body.trackTitle || '').trim().slice(0, 160);
    const genre = String(req.body.genre || 'Indie Acoustic').trim().slice(0, 60);
    const trackUrl = String(req.body.trackUrl || '').trim().slice(0, 500);
    const contactInfo = String(req.body.contactInfo || '').trim().slice(0, 160);
    const story = String(req.body.story || '').trim().slice(0, 2000);
    const demoChatId = String(req.body.chatId || '').trim().slice(0, 80);

    if (!artistName || !trackTitle) {
      return res.status(400).json({ success: false, error: 'Artist name and track title are required.' });
    }
    if (!trackUrl) {
      return res.status(400).json({ success: false, error: 'Please attach an audio file or paste a track URL.' });
    }

    const entry = {
      id: 'demo_' + Date.now() + '_' + crypto.randomBytes(3).toString('hex'),
      chatId: demoChatId || null,
      artistName,
      trackTitle,
      genre,
      trackUrl,
      contactInfo: contactInfo || null,
      story,
      file: null,
      status: 'pending',
      submittedAt: new Date().toISOString()
    };
    await persistDemoRecord(entry);
    res.json({ success: true, submission: entry });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Scoped artist demo status sync for Mobile & Notifications inbox
app.get('/api/demos/mine', (req, res) => {
  const room = String(req.query.chatId || '').trim().toLowerCase();
  if (!room || room.length < 2) {
    return res.json({ success: true, demos: [] });
  }
  const safeList = loadSubmissions()
    .filter(d => String(d.chatId || '').trim().toLowerCase() === room)
    .slice(0, 25)
    .map(({ id, artistName, trackTitle, genre, trackUrl, file, status, submittedAt, reviewedAt }) => ({
      id,
      artistName,
      trackTitle,
      genre,
      trackUrl: trackUrl || null,
      file: file ? { originalName: file.originalName, storedName: file.storedName, formattedSize: file.formattedSize, mimeType: file.mimeType } : null,
      status: status || 'pending',
      submittedAt,
      reviewedAt: reviewedAt || null
    }));
  res.json({ success: true, demos: safeList });
});

app.get('/api/demos/audio/:storedName', requireAdminAuth, (req, res) => {
  const filePath = resolveSafePath(DEMOS_DIR, req.params.storedName);
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(404).send('Demo audio not found');
  }
  return res.sendFile(filePath);
});

app.get('/api/admin/demos', requireAdminAuth, (req, res) => {
  const list = loadSubmissions();
  res.json({ success: true, count: list.length, demos: list });
});

app.patch('/api/admin/demos/:id', requireAdminAuth, async (req, res) => {
  const id = String(req.params.id || '');
  const status = ['pending', 'shortlisted', 'reviewed', 'archived'].includes(req.body.status) ? req.body.status : null;
  if (!status) return res.status(400).json({ success: false, error: 'Invalid status' });

  const list = loadSubmissions();
  const target = list.find(d => d.id === id);
  if (!target) return res.status(404).json({ success: false, error: 'Submission not found' });

  target.status = status;
  target.reviewedAt = new Date().toISOString();
  saveSubmissions(list);

  initFirebase();
  if (isFirebaseConnected && firebaseDb) {
    try {
      await firebaseDb.collection('raoprime_demos').doc(id).set({ status, reviewedAt: target.reviewedAt }, { merge: true });
      trackFirestoreOp('write', 1);
    } catch {}
  }

  res.json({ success: true, demo: target });
});

app.delete('/api/admin/demos/:id', requireAdminAuth, async (req, res) => {
  const id = String(req.params.id || '');
  const list = loadSubmissions();
  const idx = list.findIndex(d => d.id === id);
  if (idx === -1) return res.status(404).json({ success: false, error: 'Submission not found' });

  const [removed] = list.splice(idx, 1);
  if (removed?.file?.storedName) {
    const p = resolveSafePath(DEMOS_DIR, removed.file.storedName);
    if (p && fs.existsSync(p)) {
      try { fs.unlinkSync(p); } catch (e) {}
    }
  }
  saveSubmissions(list);

  initFirebase();
  if (isFirebaseConnected && firebaseDb) {
    try {
      await firebaseDb.collection('raoprime_demos').doc(id).delete();
      trackFirestoreOp('delete', 1);
    } catch {}
  }

  res.json({ success: true });
});

// ──────────────────────────────────────────────────────────────
// Official @raoprime YouTube Channel Live Feed API (Cached 15m)
// ──────────────────────────────────────────────────────────────
const RAOPRIME_YT_CHANNEL_ID = 'UCvPDJnGcviiuxluDW1zdBFg';
const MIN_VISIBLE_YT_VIEWS = 1000;

const CURATED_YT_MOST_VIEWED = [
  {
    id: 'kfmYKF_Zil4',
    title: 'Non-Stop Amit Saini Rohtakiya: Rohtak 3, Dhara 302 & More | Official Playlist',
    tag: 'MOST VIEWED',
    published: '5 months ago',
    views: 4100,
    isShort: false,
    thumbnail: 'https://i.ytimg.com/vi/kfmYKF_Zil4/hqdefault.jpg'
  },
  {
    id: '10Q5boSg9cI',
    title: 'Khappar Bharni (System Hang) - Amit Saini Rohtakiya New Song | Haryanvi DJ Hits 2026',
    tag: 'MOST VIEWED',
    published: '5 months ago',
    views: 2800,
    isShort: false,
    thumbnail: 'https://i.ytimg.com/vi/10Q5boSg9cI/hqdefault.jpg'
  },
  {
    id: 'gleUTU1MfcM',
    title: 'अमित सैनी रोहतकिया की असली कहानी 😭 | Mannat, Alto Song, Bhai Sahab & Revolver 2027',
    tag: 'MOST VIEWED',
    published: '2 months ago',
    views: 2000,
    isShort: false,
    thumbnail: 'https://i.ytimg.com/vi/gleUTU1MfcM/hqdefault.jpg'
  },
  {
    id: 'kMKlfygBkO8',
    title: 'Amit Saini Rohtakiya in BHAI SAHAB Web Series (Chaupal) 🔥 | Revolver Movie Exclusive Update',
    tag: 'MOST VIEWED',
    published: '4 months ago',
    views: 1800,
    isShort: false,
    thumbnail: 'https://i.ytimg.com/vi/kMKlfygBkO8/hqdefault.jpg'
  },
  {
    id: '0Jmnusf6IxE',
    title: '2 Murder (Lyrical Video) Amit Saini Rohtakiya | Muskan Thakur | Rao Prime',
    tag: 'MOST VIEWED',
    published: '10 months ago',
    views: 1700,
    isShort: false,
    thumbnail: 'https://i.ytimg.com/vi/0Jmnusf6IxE/hqdefault.jpg'
  },
  {
    id: 'i2NQFPoareY',
    title: 'BLACK (Worldwide Release) | Amit Saini Rohtakiya x Yo Yo Honey Singh | RAOPRIME',
    tag: 'MOST VIEWED',
    published: '6 months ago',
    views: 1600,
    isShort: false,
    thumbnail: 'https://i.ytimg.com/vi/i2NQFPoareY/hqdefault.jpg'
  },
  {
    id: 'b0X_ckGbq4A',
    title: '500 Ka Note (Official Video) | Evi Punjabi | Rao Prime | Haryanvi DJ Hit',
    tag: 'MOST VIEWED',
    published: '11 months ago',
    views: 1500,
    isShort: false,
    thumbnail: 'https://i.ytimg.com/vi/b0X_ckGbq4A/hqdefault.jpg'
  },
  {
    id: 'UPyLU9XqYvM',
    title: 'Amit Saini Rohtakiya नई फिल्म के सेट पर | New Movie Shoot | RAOPRIME',
    tag: 'MOST VIEWED',
    published: '2 months ago',
    views: 1400,
    isShort: false,
    thumbnail: 'https://i.ytimg.com/vi/UPyLU9XqYvM/hqdefault.jpg'
  }
];

const CURATED_YT_VIDEOS = [
  ...CURATED_YT_MOST_VIEWED,
  {
    id: 'YgBO2pRpBdQ',
    title: 'ROHTAK 4 (Official Video) | Amit Saini Rohtakiya',
    tag: 'OFFICIAL VIDEO',
    duration: '3:03',
    views: 435,
    isShort: false,
    thumbnail: 'https://i.ytimg.com/vi/YgBO2pRpBdQ/hqdefault.jpg'
  },
  {
    id: 'fWc-2UZcik4',
    title: 'Amit Saini Rohtakiya Live | Studio Live Session',
    tag: 'STUDIO LIVE',
    duration: '6:43',
    views: 190,
    isShort: false,
    thumbnail: 'https://i.ytimg.com/vi/fWc-2UZcik4/hqdefault.jpg'
  }
];

const CURATED_YT_MOST_VIEWED_SHORTS = [
  {
    id: 'c-k2aNgnpdY',
    title: 'क्या हुआ बताओ 😁',
    tag: '#1 MOST VIEWED',
    duration: 'Short',
    views: 3000000,
    isShort: true,
    thumbnail: 'https://i.ytimg.com/vi/c-k2aNgnpdY/oar2.jpg'
  },
  {
    id: 'xN-MwDYmjOg',
    title: 'Dhuruv Rathee is from Rohtak 🤥',
    tag: 'MOST VIEWED',
    duration: 'Short',
    views: 1300000,
    isShort: true,
    thumbnail: 'https://i.ytimg.com/vi/xN-MwDYmjOg/oar2.jpg'
  },
  {
    id: '2fiiRg7hw8M',
    title: 'Shiva Chaudhary in Chandigarh University 😎',
    tag: 'MOST VIEWED',
    duration: 'Short',
    views: 1200000,
    isShort: true,
    thumbnail: 'https://i.ytimg.com/vi/2fiiRg7hw8M/oar2.jpg'
  },
  {
    id: 'jJM4ZClPOhU',
    title: 'SUBSCRIBE 👊😎',
    tag: 'MOST VIEWED',
    duration: 'Short',
    views: 512000,
    isShort: true,
    thumbnail: 'https://i.ytimg.com/vi/jJM4ZClPOhU/oar2.jpg'
  },
  {
    id: 'xhHQroa1Tk4',
    title: 'Amanraj Gill 😎',
    tag: 'MOST VIEWED',
    duration: 'Short',
    views: 448000,
    isShort: true,
    thumbnail: 'https://i.ytimg.com/vi/xhHQroa1Tk4/oar2.jpg'
  },
  {
    id: '0SMEYEfrpx0',
    title: 'Kaali Gaadi 💥',
    tag: 'MOST VIEWED',
    duration: 'Short',
    views: 418000,
    isShort: true,
    thumbnail: 'https://i.ytimg.com/vi/0SMEYEfrpx0/oar2.jpg'
  },
  {
    id: '5V50kuDBNWY',
    title: 'Emotional 🫠 Aman Jaji with his mother',
    tag: 'MOST VIEWED',
    duration: 'Short',
    views: 400000,
    isShort: true,
    thumbnail: 'https://i.ytimg.com/vi/5V50kuDBNWY/oar2.jpg'
  },
  {
    id: 'dv8uedWfyGc',
    title: '3 October 2026',
    tag: 'MOST VIEWED',
    duration: 'Short',
    views: 299000,
    isShort: true,
    thumbnail: 'https://i.ytimg.com/vi/dv8uedWfyGc/oar2.jpg'
  }
];

const CURATED_YT_SHORTS = [
  ...CURATED_YT_MOST_VIEWED_SHORTS,
  {
    id: 'FSpNsvLyInQ',
    title: 'ANGAD 2 Pan India Film | Amit Saini Rohtakiya',
    tag: 'SHORTS',
    duration: 'Short',
    views: 533,
    isShort: true,
    thumbnail: 'https://i.ytimg.com/vi/FSpNsvLyInQ/oar1.jpg'
  },
  {
    id: 'mrwHyQo9D08',
    title: 'ANGAD 2: THE KHAGAD | Amit Saini Rohtakiya',
    tag: 'SHORTS',
    duration: 'Short',
    views: 575,
    isShort: true,
    thumbnail: 'https://i.ytimg.com/vi/mrwHyQo9D08/oar1.jpg'
  },
  {
    id: 'YGtzhlbuAK0',
    title: 'Africa Tak Pahuncha Haryanvi Song DON! #Shorts',
    tag: 'SHORTS',
    duration: 'Short',
    views: 762,
    isShort: true,
    thumbnail: 'https://i.ytimg.com/vi/YGtzhlbuAK0/oar1.jpg'
  }
];

function decodeYtEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseYoutubeViewCount(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.max(0, Math.round(raw));
  const clean = String(raw || '').toLowerCase().replace(/views?|plays?|,/g, '').trim();
  const match = clean.match(/^([\d.]+)\s*([kmb])?$/i);
  if (!match) return 0;
  const num = parseFloat(match[1]);
  if (!Number.isFinite(num)) return 0;
  const unit = (match[2] || '').toLowerCase();
  if (unit === 'k') return Math.round(num * 1000);
  if (unit === 'm') return Math.round(num * 1000000);
  if (unit === 'b') return Math.round(num * 1000000000);
  return Math.round(num);
}

const CURATED_YT_MUSIC_SONGS = [
  { id: '3XoWYQwEy7w', title: 'Rohtak 4', artist: 'Amit Saini Rohtakiya, Dj Sky & Kanhoriaalashayar', duration: '2:48', plays: 4800000, releaseType: 'Single • 2026', browseId: 'MPREb_CczBA8xNtK1', playlistId: 'OLAK5uy_kJY5xoHd093_GOQc07JpTf3wwWYN17qzI', thumbnail: 'https://yt3.googleusercontent.com/xx4xjNlAkaZdF9Njg_ulUO6ia0rt3MjZxDqZHB3h0R7rP4rRZkW9wAIc_GFWbtoDiFNZ6DtdZRdDtBP3=w544-h544-l90-rj' },
  { id: 'G-EyotCNHfc', title: 'Dhara 30 (feat. Jatin Tyagi)', artist: 'Amit Saini Rohtakiya & Kala Dighal', duration: '2:12', plays: 1400000, releaseType: 'Single • 2026', browseId: 'MPREb_NpaHq6UxuqV', playlistId: 'OLAK5uy_nMaxTsXQQa__ZdAJj-LU8MbgHhAfIp5hU', thumbnail: 'https://yt3.googleusercontent.com/SglHyPhMzHCTDDL9EKoxCFRFmAKrk49_dPvXS_v0mCnr067b0topf0uxcwi2P15hzM8XC0UielL8tUxkNg=w544-h544-l90-rj' },
  { id: 'yRW1TIpEk5w', title: 'Beleda Ke Nishan', artist: 'Amit Saini Rohtakiya', duration: '3:20', plays: 29000000, releaseType: 'Single • 2026', browseId: 'MPREb_gJJoMIQrnsS', playlistId: 'OLAK5uy_nBqvsA8SbmNSZOj103qhhz4wy3TPQEypk', thumbnail: 'https://yt3.googleusercontent.com/Cb1andya09E1FPdYOsjESwMQp1B6KQUDi-kyzetKtHDD0RaO9Pw5_vkGpefFU-BabG9hmpaLGsv1JKYa=w544-h544-l90-rj' },
  { id: 'AGO9SIYQ2Eg', title: 'On Road (From "Movie Angad")', artist: 'Amit Saini Rohtakiya', duration: '3:08', plays: 7800000, releaseType: 'Single • 2026', browseId: 'MPREb_gF7ATQr3qN8', playlistId: 'OLAK5uy_npni54cPYooz2WJmajLPLMCKx5n7M0Lko', thumbnail: 'https://yt3.googleusercontent.com/x1zlLXQpZFYTwKMVMnnccQNG_iiAv8fMq94CLKRpDCtOaRXQiFX8IEw9ZLdD59RdmeN9jbbM-ovt9_EK=w544-h544-l90-rj' },
  { id: 'dd7tE9Dvlj0', title: 'Gandas', artist: 'Amit Saini Rohtakiya', duration: '2:01', plays: 1100000, releaseType: 'Single • 2026', browseId: 'MPREb_iAcUnbUH6wR', playlistId: 'OLAK5uy_npf3Doi2xeu6hOSeIUA7kH6K86TzTfTR8', thumbnail: 'https://yt3.googleusercontent.com/ZLc2Ki-i4DzeNCdHUXf5Ciemu9FkJtkIHQJeg1N7hztPXWm1UGmN-K84gZos_zlVm3E-1X75ZILuIIJu=w544-h544-l90-rj' },
  { id: 'bOcupIcckbs', title: 'Bhai Sahab', artist: 'Amit Saini Rohtakiya', duration: '1:52', plays: 641000, releaseType: 'Single • 2026', browseId: 'MPREb_3n4rjotXA7M', playlistId: 'OLAK5uy_mqQEazifVVEdaPKTGq4VYksPs-9xtd7Pw', thumbnail: 'https://yt3.googleusercontent.com/wJnaoHrMsgGILBRyMYe544WS19Eynq5bkLlzTvfsxPMVnIxVzGcjNbMzqN0wBEdlT_aeM8kDjYKRg4gx=w544-h544-l90-rj' },
  { id: 'PsDUMOTXsJc', title: 'Nazrane (feat. Mahi Dhaka)', artist: 'Amit Saini Rohtakiya & Aditya Lakra', duration: '2:29', plays: 388000, releaseType: 'Single • 2026', browseId: 'MPREb_Wxq07mNauwm', playlistId: 'OLAK5uy_kHSWQ2scsHvip083PNUM1Dqw3YRwNs738', thumbnail: 'https://yt3.googleusercontent.com/hLOAYdQJne-iJQeLuBr0ibIjhJ3k8fP89RnybxN-u1UAZd83Q14qK5U4HlKOdrE5ZR_uvbs3wG5ahb6b=w544-h544-l90-rj' },
  { id: 'i4UrO2bX2vU', title: 'Jind Mein Modi', artist: 'Amit Saini Rohtakiya', duration: '1:29', plays: 99000, releaseType: 'Single • 2026', browseId: 'MPREb_Z4eTTeq3Zsv', playlistId: 'OLAK5uy_lAjRBrjmssPO2n4nfFypwTg0EKkWq8n7o', thumbnail: 'https://yt3.googleusercontent.com/YZfctRP8f2G0FFqNRd-LgQv2gXYoh-GzkQU8h3awXzbYG9f-VzjX43WTXe0bIjT8rD0_sjhqKO8eMw78=w544-h544-l90-rj' },
  { id: 'IyfF08gIagA', title: 'Tandav', artist: 'Kamal Digiya & Amit Saini Rohtakiya', duration: '2:50', plays: 1600000, releaseType: 'Single • 2026', browseId: 'MPREb_nDl0dYGpodl', playlistId: 'OLAK5uy_nSKwk7QfaxG1hKBOR_sICGAIbCQfXVE7Y', thumbnail: 'https://yt3.googleusercontent.com/tKGsGw31ku4Fw2Spc472fSMCzwXZonmqJAw4ox4iUE1HaRR75liVZz9XmOAwxJJOHc35v4qKeN3sd7JD=w544-h544-l90-rj' },
  { id: 'ANM5XHC1Fdw', title: 'Meri Gail-Lofi Version', artist: 'Amit Saini Rohtakiya', duration: '2:58', plays: 2500000, releaseType: 'Single • 2026', browseId: 'MPREb_8zTVQ5uVB8r', playlistId: 'OLAK5uy_mE-gvJC8YFTfPkn8inJaEngh_Qrv9mXt0', thumbnail: 'https://yt3.googleusercontent.com/qanJOyANBd7JOkse3qyWpOBbAoW1olA5DeK_MsfjXGajwqwztieseavmCObnbgDgyq5Uke7e99b-tw5R=w544-h544-l90-rj' },
  { id: 'itw-OsjTXlI', title: 'Jawani', artist: 'Amit Saini Rohtakiya, Bamboo Beats & Maharaaj', duration: '2:46', plays: 4600000, releaseType: 'Single • 2026', browseId: 'MPREb_ySt33HSGhbv', playlistId: 'OLAK5uy_lyXNuCFj63ww05B8OPvp-NClniYcBIoWA', thumbnail: 'https://yt3.googleusercontent.com/KnKhRYMZ-v2hCGz4CA1prXTbM61eLRgqXh1WhLt_sSb4KL0KPApa3F0luIgKDSF7MR0VE2X6R37h15MN=w544-h544-l90-rj' },
  { id: 'uiBFSxSqqME', title: 'Galat Baat-Lofi Version', artist: 'Amit Saini Rohtakiya', duration: '3:48', plays: 7200000, releaseType: 'Single • 2026', browseId: 'MPREb_ksKhWb2nkEJ', playlistId: 'OLAK5uy_me0XSkF-tffE7mlL6IwvO7oUOaLqDsr2o', thumbnail: 'https://yt3.googleusercontent.com/WjNJ0-i-_W2WpXdEDxAzjvfFncChdDPmf8trN8rsik1J9uWxOXdBhRHqD2w-6qPCw-RfoOz18DFYuyA=w544-h544-l90-rj' },
  { id: 'rSsUdbtsoLw', title: 'Khappar Bharni', artist: 'Amit Saini Rohtakiya & Kanhoriaalashayar', duration: '3:14', plays: 6200000, releaseType: 'Single • 2026', browseId: 'MPREb_RVck9XDqpXw', playlistId: 'OLAK5uy_lOSx4_jsfLH6TkhIdqaaej2on7eHenR-Q', thumbnail: 'https://yt3.googleusercontent.com/Sb9Z6bFFE2NpjSXZl2veOL2dcv_-az3iPNmIqouo9gfHW3S8B1ICMzc_Vbkkti_443a1gubwK6svSR5U=w544-h544-l90-rj' },
  { id: 'pNAbXBL9lyc', title: 'Naam Ke Jai Jai Kaar', artist: 'Amit Saini Rohtakiya', duration: '2:19', plays: 1500, releaseType: 'Single • 2026', browseId: 'MPREb_EY9K1sTdC7x', playlistId: 'OLAK5uy_nst-KFMDBgAHUC016o2gnx5pEipmsvE4A', thumbnail: 'https://yt3.googleusercontent.com/mrTm1iLdNdZriwU91DPwpw91DhEAWOVSZLB4hD_bNaNq1BrHdnzKbj3MeNren2_fKzRjo_l2q_YZ_P4f4Q=w544-h544-l90-rj' },
  { id: 'xG0du8EyrGY', title: 'Khokhe', artist: 'Amit Saini Rohtakiya', duration: '2:48', plays: 11000000, releaseType: 'Single • 2026', browseId: 'MPREb_nlzLmySDXH2', playlistId: 'OLAK5uy_lHOIMIcW4gpnCyL0INeEt7M6-IeNM2UZM', thumbnail: 'https://yt3.googleusercontent.com/jZLKIurC8nKR7AYHMkLpi8iBjiTb8Yr1X_awS2CZ3orgmwHHIbf_yWQ1U_5UeHrowWNrn-JCCAEiqLQ=w544-h544-l90-rj' },
  { id: '1ENNJAPUPbs', title: 'Khalnayak', artist: 'Amit Saini Rohtakiya, Gurlez Akhtar & Rk Crew', duration: '3:05', plays: 5000000, releaseType: 'Single • 2026', browseId: 'MPREb_rqJTpjoLrdB', playlistId: 'OLAK5uy_lrc_agwjPtI-NH0L1IGDs89WguU1rSv2w', thumbnail: 'https://yt3.googleusercontent.com/dsMowfX3_ytETQ8Lu3vLoSR65djQpecMtz3fTDsLO1K1SNFsU8mfynJB9Iid80mB1ZoCUwlL0RKK3XjL=w544-h544-l90-rj' },
  { id: 'vWIh5jyXX3s', title: 'Bhagdad (feat. Vaishali Chaudhary)', artist: 'Amit Saini Rohtakiya & Kala Dighal', duration: '2:46', plays: 4000000, releaseType: 'Single • 2026', browseId: 'MPREb_rjBNdxQyGp6', playlistId: 'OLAK5uy_mDpDYhfI9RqGjFJq3hSANm9I9wfFuOey0', thumbnail: 'https://yt3.googleusercontent.com/CcS4J6QcvouTiSqHgAk8L02MfOT15Fc38sPfWF1hE3H0cDPJiTLam88GH3HoiuS-naszMeeMyDI54F_J=w544-h544-l90-rj' },
  { id: 'ECpNSRye-dA', title: 'Golibaaj', artist: 'Amit Saini Rohtakiya, NJ Nindaniya & DJ Sky', duration: '2:18', plays: 1400000, releaseType: 'Single • 2026', browseId: 'MPREb_1bC4F2zy5yH', playlistId: 'OLAK5uy_n8JBUkU5kTLFxW28cYnHPWeNU0PXkXXK4', thumbnail: 'https://yt3.googleusercontent.com/qdClULnODmCxwCsjrcVRUqeB8ijLN_gJ_7cqshR5p1PVrELCi9XdV9F8ZKhtNOCE-N8HfGDNbwFO9_6V=w544-h544-l90-rj' },
  { id: 'L6rE9fgHzkU', title: 'Dudh Ke Dhoye', artist: 'Amit Saini Rohtakiya', duration: '2:50', plays: 37000000, releaseType: 'Single • 2026', browseId: 'MPREb_nfuHljBtsd8', playlistId: 'OLAK5uy_maiN_IqZm5BnxDi_teZ0YoBLeiU7pV9wI', thumbnail: 'https://yt3.googleusercontent.com/7eJOfZ5b-MiNbRdE9A9jnzXTZzsy6Vx7hegHRPrnGw9U-1QO1lxscJMSxHQvxpH7KkgIJe-1igaI8892Eg=w544-h544-l90-rj' },
  { id: 'en0Sz5cFyt8', title: 'Ram Ravan', artist: 'Amit Saini Rohtakiya', duration: '2:48', plays: 3000000, releaseType: 'Single • 2026', browseId: 'MPREb_qz64Jne3Eq2', playlistId: 'OLAK5uy_mGSInt858nE4ROKeMj2XYtxVnNbVK-nuA', thumbnail: 'https://yt3.googleusercontent.com/Zk-A-jWCEqgpPAe7Y2O0SxvVFshKuEAjJKrVebul9MwITkpgxxST9Hvf1QppomEU9k4p-T7-BaqBMihyeg=w544-h544-l90-rj' },
];

const CURATED_YT_MUSIC_ALBUMS = [
  {
    browseId: 'MPREb_wNxfwGu2z0D',
    playlistId: 'OLAK5uy_m4yZ8j8ojdc21O3kKBW0AXMNWzpth9zZ8',
    title: 'Jaat Route Mix',
    artist: 'Khasa Aala Chahar, Bintu Pabra & Amit Saini Rohtakiya',
    sub: 'Album • 2026',
    thumbnail: 'https://yt3.googleusercontent.com/RMZoDRhJpgc-V0pCwp6EDKVj64bTqSZE10aRmx6FjQJ7LOTO6cqjvpSfte40UKhmzuavrimphLgy6iFu=w544-h544-l90-rj',
    tracks: [
      { id: 're7lNVjsfUQ', title: 'Top Things', artist: 'Khasa Aala Chahar & Shiva Choudhary', duration: '2:36', plays: 4600000 },
      { id: 'w5FscocHVpU', title: 'Old Money', artist: 'Khasa Aala Chahar & Manya Yadav', duration: '3:07', plays: 29000000 },
      { id: 'u4lIBKBZ2sQ', title: 'Aawas', artist: 'Bintu Pabra, Shiva Choudhary & Sihag Muzik', duration: '3:13', plays: 20000000 },
      { id: '-7FZ8goEGGY', title: 'Satyanashi', artist: 'Masoom Sharma, Shiva Choudhary & Gold E Gill', duration: '2:39', plays: 6000000 },
      { id: '8Rd-v00EW5M', title: 'Yaar Kaleshi', artist: 'Masoom Sharma & Gold E Gill', duration: '2:28', plays: 5400000 },
      { id: 'MXsqQm6y_jc', title: 'Bahu Bhateri', artist: 'Amit Saini Rohtakiya, GR Music & Sumit Balambiya', duration: '2:52', plays: 4700000 },
    ],
  },
  {
    browseId: 'MPREb_mVm7M8CT3XW',
    playlistId: 'OLAK5uy_m2zpFgk5cepdZvD-1qAsH81tWCWwXAEwY',
    title: 'Haryanvi Viral Vibes',
    artist: 'Bintu Pabra, Amit Saini Rohtakiya & Masoom Sharma',
    sub: 'Album • 2026',
    thumbnail: 'https://yt3.googleusercontent.com/xOf5JKwv104IkjgkteDJPEeEUVF42WTCQGMw0d64cgo1c9Ue6j_oKwtob8JKegTvPJxdOUVJe1Ar37BHcA=w544-h544-l90-rj',
    tracks: [
      { id: 'al1pyITTxFA', title: 'Aawas', artist: 'Bintu Pabra, Shiva Choudhary & Sihag Muzik', duration: '3:13', plays: 20000000 },
      { id: 'd_2wWkGEyNc', title: 'Khappar Bharni', artist: 'Amit Saini Rohtakiya & Kanhoriaalashayar', duration: '3:14', plays: 6300000 },
      { id: 'nYxOTfAIygo', title: 'Satyanashi', artist: 'Masoom Sharma, Shiva Choudhary & Gold E Gill', duration: '2:39', plays: 6000000 },
      { id: 'gDSGn2RoCO4', title: 'Classic Connection', artist: 'Khasa Aala Chahar & Anjali 99', duration: '2:58', plays: 11000000 },
      { id: 'LREjZPK5q-0', title: 'Bahu Bhateri', artist: 'Amit Saini Rohtakiya, GR Music & Sumit Balambiya', duration: '2:52', plays: 4700000 },
      { id: 'C9vHh1oXNCM', title: 'Naqaab', artist: 'GR Music & Amit Saini Rohtakiya', duration: '4:23', plays: 24000000 },
    ],
  },
];

function decorateYtMusicSong(item, rank = null) {
  const numericPlays = parseYoutubeViewCount(item.plays);
  const showPlays = numericPlays >= MIN_VISIBLE_YT_VIEWS;
  const thumb = item.thumbnail || `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`;
  return {
    id: item.id,
    title: decodeYtEntities(item.title || 'Untitled Release'),
    artist: decodeYtEntities(item.artist || 'Raoprime'),
    duration: item.duration || '',
    plays: numericPlays,
    showPlays,
    playsLabel: showPlays ? formatYtViewsCompact(numericPlays).replace(/views?$/i, 'plays') : null,
    rank,
    isMostPlayed: rank !== null && showPlays,
    releaseType: item.releaseType || 'Single · 2026',
    browseId: item.browseId || null,
    playlistId: item.playlistId || null,
    thumbnail: thumb,
    ytMusicUrl: `https://music.youtube.com/watch?v=${encodeURIComponent(item.id)}${item.playlistId ? `&list=${encodeURIComponent(item.playlistId)}` : ''}`,
    youtubeUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(item.id)}`,
  };
}

async function ytmBrowseRequest(browseId, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const r = await fetch('https://music.youtube.com/youtubei/v1/browse?prettyPrint=false', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
      body: JSON.stringify({
        context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20260101.01.00', hl: 'en', gl: 'IN' } },
        browseId,
      }),
    });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractYtmReleaseTracks(data, fallbackArtist, fallbackThumb, browseId, playlistId) {
  if (!data) return { artist: fallbackArtist, tracks: [] };
  const hdr = data?.contents?.twoColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents?.[0]?.musicResponsiveHeaderRenderer;
  const headerArtist = hdr?.straplineTextOne?.runs?.map((r) => r.text).join('') || fallbackArtist;
  const tracks = [];
  const walk = (n) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(walk); return; }
    if (n.musicResponsiveListItemRenderer) {
      const it = n.musicResponsiveListItemRenderer;
      const vid = it.playlistItemData?.videoId
        || it.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId;
      const cols = (it.flexColumns || [])
        .map((c) => c.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.map((r) => r.text).join(''))
        .filter(Boolean);
      const dur = it.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer?.text?.runs?.map((r) => r.text).join('') || '';
      const playsCol = cols.find((c) => /plays|views/i.test(c)) || '';
      const artistCol = cols[1] && !/plays|views/i.test(cols[1]) ? cols[1] : headerArtist;
      if (vid && cols[0]) {
        tracks.push({
          id: vid,
          title: cols[0],
          artist: artistCol,
          duration: dur,
          plays: playsCol,
          browseId,
          playlistId,
          thumbnail: fallbackThumb,
        });
      }
    }
    Object.values(n).forEach(walk);
  };
  walk(data);
  return { artist: headerArtist, tracks };
}

const YTM_PRIMARY_ARTIST_ID = 'UCjQBwogDQpqaFnS7e_qNYSQ';
const YTM_TOP_SONGS_PLAYLIST_ID = 'VLOLAK5uy_kp7ZKL4ck3fzaohzeyjPpx6BbVYkFKd7o';
let ytMusicCache = { fetchedAt: 0, payload: null };

function extractDirectYtmItems(data, defaultArtist) {
  const songs = [];
  const releases = [];
  if (!data) return { songs, releases };
  const walk = (n) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(walk); return; }
    if (n.musicResponsiveListItemRenderer) {
      const it = n.musicResponsiveListItemRenderer;
      const vid = it.playlistItemData?.videoId
        || it.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId;
      const cols = (it.flexColumns || [])
        .map((c) => c.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.map((r) => r.text).join(''))
        .filter(Boolean);
      const dur = it.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer?.text?.runs?.map((r) => r.text).join('') || '';
      const thumb = it.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url;
      const playsCol = cols.find((c) => /plays|views/i.test(c)) || '';
      const artistCol = cols[1] && !/plays|views/i.test(cols[1]) ? cols[1] : defaultArtist;
      if (vid && cols[0] && !/#shorts?\b/i.test(cols[0])) {
        songs.push({ id: vid, title: cols[0], artist: artistCol, duration: dur, plays: playsCol, thumbnail: thumb });
      }
    }
    if (n.musicTwoRowItemRenderer) {
      const it = n.musicTwoRowItemRenderer;
      const bid = it.navigationEndpoint?.browseEndpoint?.browseId;
      const vid = it.navigationEndpoint?.watchEndpoint?.videoId;
      const pid = it.thumbnailOverlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchPlaylistEndpoint?.playlistId;
      const title = it.title?.runs?.map((r) => r.text).join('');
      const sub = it.subtitle?.runs?.map((r) => r.text).join('');
      const thumb = it.thumbnailRenderer?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url;
      if (vid && title && !/#shorts?\b/i.test(title)) {
        const subParts = String(sub || '').split('•').map((s) => s.trim());
        const viewsStr = subParts.find((p) => /views?|plays?/i.test(p)) || '';
        const artStr = subParts[0] && !/views?|plays?/i.test(subParts[0]) ? subParts[0] : defaultArtist;
        songs.push({ id: vid, title, artist: artStr, duration: '', plays: viewsStr, releaseType: 'Channel Music', thumbnail: thumb });
      } else if (bid && title) {
        releases.push({ browseId: bid, playlistId: pid, title, sub, thumbnail: thumb });
      }
    }
    Object.values(n).forEach(walk);
  };
  walk(data);
  return { songs, releases };
}

async function fetchYoutubeMusicCatalog(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && ytMusicCache.payload && (now - ytMusicCache.fetchedAt < 10 * 60 * 1000)) {
    return ytMusicCache.payload;
  }

  const songMap = new Map();
  const albumMap = new Map();
  const latestOrderIds = [];

  try {
    // Query BOTH Raoprime's own YTM uploads, Artist channel, Top Songs playlist & Releases in parallel
    const [raoprimeBrowse, artistBrowse, topSongsBrowse, releasesBrowse] = await Promise.all([
      ytmBrowseRequest(RAOPRIME_YT_CHANNEL_ID, 5200),
      ytmBrowseRequest(YTM_PRIMARY_ARTIST_ID, 5200),
      ytmBrowseRequest(YTM_TOP_SONGS_PLAYLIST_ID, 5200),
      ytmBrowseRequest('MPAD' + YTM_PRIMARY_ARTIST_ID, 5200),
    ]);

    const rpDirect = extractDirectYtmItems(raoprimeBrowse, 'Raoprime');
    const artistDirect = extractDirectYtmItems(artistBrowse, 'Amit Saini Rohtakiya');
    const topDirect = extractDirectYtmItems(topSongsBrowse, 'Amit Saini Rohtakiya');
    const relDirect = extractDirectYtmItems(releasesBrowse, 'Amit Saini Rohtakiya');

    // Prioritize fresh live @raoprime channel songs + live top songs
    for (const s of [...rpDirect.songs, ...topDirect.songs, ...artistDirect.songs]) {
      if (!s?.id || songMap.has(s.id)) continue;
      latestOrderIds.push(s.id);
      songMap.set(s.id, s);
    }

    // Merge unique album/single releases from both artist overview & MPAD releases shelf
    const relMap = new Map();
    for (const rel of [...artistDirect.releases, ...relDirect.releases]) {
      if (rel?.browseId && rel.browseId.startsWith('MPREb_') && !relMap.has(rel.browseId)) {
        relMap.set(rel.browseId, rel);
      }
    }
    const uniqueReleases = Array.from(relMap.values()).slice(0, 18);
    const resolved = await Promise.all(uniqueReleases.map(async (rel) => {
      const detail = await ytmBrowseRequest(rel.browseId, 4200);
      const parsed = extractYtmReleaseTracks(detail, 'Raoprime', rel.thumbnail, rel.browseId, rel.playlistId);
      return { rel, parsed };
    }));

    for (const { rel, parsed } of resolved) {
      if (!parsed.tracks.length) continue;
      if (parsed.tracks.length === 1 && !/album/i.test(rel.sub || '')) {
        const s = parsed.tracks[0];
        if (!songMap.has(s.id)) {
          latestOrderIds.push(s.id);
          songMap.set(s.id, { ...s, releaseType: rel.sub || 'Single • 2026' });
        }
      } else {
        const tracksClean = parsed.tracks.map((t) => decorateYtMusicSong({ ...t, releaseType: rel.title }, null));
        albumMap.set(rel.browseId, {
          browseId: rel.browseId,
          playlistId: rel.playlistId,
          title: rel.title,
          artist: parsed.artist,
          sub: rel.sub || 'Album • 2026',
          thumbnail: rel.thumbnail,
          trackCount: tracksClean.length,
          tracks: tracksClean,
          ytMusicUrl: rel.playlistId ? `https://music.youtube.com/playlist?list=${encodeURIComponent(rel.playlistId)}` : `https://music.youtube.com/browse/${encodeURIComponent(rel.browseId)}`,
        });
        for (const t of parsed.tracks) {
          if (!songMap.has(t.id)) {
            songMap.set(t.id, { ...t, releaseType: `${rel.title} (${rel.sub || 'Album'})` });
          }
        }
      }
    }
  } catch {}

  for (const fallback of CURATED_YT_MUSIC_SONGS) {
    if (!songMap.has(fallback.id)) {
      latestOrderIds.push(fallback.id);
      songMap.set(fallback.id, fallback);
    }
  }
  for (const alb of CURATED_YT_MUSIC_ALBUMS) {
    if (!albumMap.has(alb.browseId)) {
      albumMap.set(alb.browseId, {
        ...alb,
        trackCount: alb.tracks.length,
        tracks: alb.tracks.map((t) => decorateYtMusicSong({ ...t, thumbnail: alb.thumbnail, browseId: alb.browseId, playlistId: alb.playlistId, releaseType: alb.title }, null)),
        ytMusicUrl: alb.playlistId ? `https://music.youtube.com/playlist?list=${encodeURIComponent(alb.playlistId)}` : `https://music.youtube.com/browse/${encodeURIComponent(alb.browseId)}`,
      });
    }
  }

  const allRaw = Array.from(songMap.values());
  const mostPlayed = allRaw
    .map((s) => decorateYtMusicSong(s, null))
    .filter((s) => s.plays >= MIN_VISIBLE_YT_VIEWS)
    .sort((a, b) => b.plays - a.plays)
    .slice(0, 16)
    .map((s, idx) => decorateYtMusicSong(s, idx + 1));

  const latestList = [];
  const seenLatest = new Set();
  for (const id of latestOrderIds) {
    if (seenLatest.has(id) || !songMap.has(id)) continue;
    seenLatest.add(id);
    latestList.push(decorateYtMusicSong(songMap.get(id), null));
  }
  for (const s of allRaw) {
    if (seenLatest.has(s.id)) continue;
    seenLatest.add(s.id);
    latestList.push(decorateYtMusicSong(s, null));
  }

  const combined = new Map();
  for (const s of [...latestList, ...mostPlayed]) {
    if (!combined.has(s.id)) combined.set(s.id, s);
  }

  const payload = {
    success: true,
    channelUrl: 'https://music.youtube.com/channel/' + RAOPRIME_YT_CHANNEL_ID,
    syncedAt: new Date(now).toISOString(),
    directAudioAvailable: await checkHostDirectAudioSupport(),
    songsMostPlayed: mostPlayed,
    songsLatest: latestList,
    songs: Array.from(combined.values()),
    albums: Array.from(albumMap.values()),
  };
  ytMusicCache = { fetchedAt: now, payload };
  return payload;
}

function formatYtViewsCompact(count) {
  const n = Number(count || 0);
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M views`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K views`;
  return `${n} views`;
}

function extractYtLockupVideos(obj, out = []) {
  if (!obj || typeof obj !== 'object') return out;
  if (obj.lockupViewModel?.contentId) {
    const lm = obj.lockupViewModel;
    const title = decodeYtEntities(lm.metadata?.lockupMetadataViewModel?.title?.content || '');
    const rows = lm.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows || [];
    const texts = rows.flatMap((r) => (r.metadataParts || []).map((p) => p.text?.content)).filter(Boolean);
    const viewStr = texts.find((t) => /view/i.test(t) || /^[\d.,]+[kmb]?$/i.test(t)) || '';
    const ageStr = texts.find((t) => /\bago\b/i.test(t)) || '';
    const views = parseYoutubeViewCount(viewStr);
    if (lm.contentId && title) {
      out.push({
        id: lm.contentId,
        title,
        views,
        published: ageStr,
        isShort: false,
        tag: views >= MIN_VISIBLE_YT_VIEWS ? 'MOST VIEWED' : 'NEW RELEASE',
        thumbnail: `https://i.ytimg.com/vi/${lm.contentId}/hqdefault.jpg`,
      });
    }
  } else if (obj.videoRenderer?.videoId) {
    const vr = obj.videoRenderer;
    const title = decodeYtEntities(vr.title?.runs?.map((r) => r.text).join('') || vr.title?.simpleText || '');
    const views = parseYoutubeViewCount(vr.viewCountText?.simpleText || '');
    const dur = vr.lengthText?.simpleText || undefined;
    const ageStr = vr.publishedTimeText?.simpleText || '';
    if (vr.videoId && title) {
      out.push({
        id: vr.videoId,
        title,
        views,
        duration: dur,
        published: ageStr,
        isShort: false,
        tag: views >= MIN_VISIBLE_YT_VIEWS ? 'MOST VIEWED' : 'NEW RELEASE',
        thumbnail: `https://i.ytimg.com/vi/${vr.videoId}/hqdefault.jpg`,
      });
    }
  }
  if (Array.isArray(obj)) {
    for (const item of obj) extractYtLockupVideos(item, out);
  } else {
    for (const v of Object.values(obj)) extractYtLockupVideos(v, out);
  }
  return out;
}

function extractYtShortsLockups(obj, out = []) {
  if (!obj || typeof obj !== 'object') return out;
  if (obj.shortsLockupViewModel) {
    const sl = obj.shortsLockupViewModel;
    const vid = sl.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId || '';
    const title = decodeYtEntities(sl.overlayMetadata?.primaryText?.content || '');
    const viewsText = sl.overlayMetadata?.secondaryText?.content || '';
    const views = parseYoutubeViewCount(viewsText);
    if (vid && title) {
      out.push({
        id: vid,
        title,
        views,
        duration: 'Short',
        isShort: true,
        tag: views >= MIN_VISIBLE_YT_VIEWS ? 'MOST VIEWED' : 'SHORTS',
        thumbnail: `https://i.ytimg.com/vi/${vid}/oar2.jpg`,
      });
    }
  } else if (obj.reelItemRenderer?.videoId) {
    const ri = obj.reelItemRenderer;
    const title = decodeYtEntities(ri.headline?.simpleText || '');
    const views = parseYoutubeViewCount(ri.viewCountText?.simpleText || '');
    if (ri.videoId && title) {
      out.push({
        id: ri.videoId,
        title,
        views,
        duration: 'Short',
        isShort: true,
        tag: views >= MIN_VISIBLE_YT_VIEWS ? 'MOST VIEWED' : 'SHORTS',
        thumbnail: `https://i.ytimg.com/vi/${ri.videoId}/oar2.jpg`,
      });
    }
  }
  if (Array.isArray(obj)) {
    for (const item of obj) extractYtShortsLockups(item, out);
  } else {
    for (const v of Object.values(obj)) extractYtShortsLockups(v, out);
  }
  return out;
}

async function fetchYoutubeTabWithPopular(tabUrl, isShortsTab) {
  const result = { latest: [], popular: [], subscribers: null, videoCount: null };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const htmlRes = await fetch(tabUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    clearTimeout(timer);
    if (!htmlRes.ok) return result;
    const html = await htmlRes.text();
    const subM = html.match(/([\d.,]+[KMB]?)\s+subscribers/i);
    const vidM = html.match(/([\d.,]+[KMB]?)\s+videos/i);
    if (subM?.[1]) result.subscribers = subM[1].replace(/\+?$/, '+');
    if (vidM?.[1]) result.videoCount = vidM[1].replace(/\+?$/, '+');

    const apiKey = (html.match(/"INNERTUBE_API_KEY":"([^"]+)"/) || [])[1];
    const initMatch = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
    if (!initMatch) return result;
    const initData = JSON.parse(initMatch[1]);
    const extractor = isShortsTab ? extractYtShortsLockups : extractYtLockupVideos;
    result.latest = extractor(initData);

    const popToken = findYtPopularChipToken(initData);
    if (apiKey && popToken) {
      const c2 = new AbortController();
      const t2 = setTimeout(() => c2.abort(), 4000);
      const popRes = await fetch(`https://www.youtube.com/youtubei/v1/browse?key=${apiKey}`, {
        method: 'POST',
        signal: c2.signal,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128.0.0.0 Safari/537.36',
        },
        body: JSON.stringify({
          context: { client: { clientName: 'WEB', clientVersion: '2.20250101.00.00', hl: 'en', gl: 'IN' } },
          continuation: popToken,
        }),
      });
      clearTimeout(t2);
      if (popRes.ok) {
        const popData = await popRes.json();
        result.popular = extractor(popData);
      }
    }
  } catch {}
  return result;
}

function findYtPopularChipToken(obj) {
  if (!obj || typeof obj !== 'object') return null;
  if (obj.chipViewModel?.text === 'Popular') {
    return obj.chipViewModel?.tapCommand?.innertubeCommand?.continuationCommand?.token || null;
  }
  if (obj.chipCloudChipRenderer?.text?.simpleText === 'Popular') {
    return obj.chipCloudChipRenderer?.navigationEndpoint?.continuationCommand?.token || null;
  }
  const values = Array.isArray(obj) ? obj : Object.values(obj);
  for (const child of values) {
    const found = findYtPopularChipToken(child);
    if (found) return found;
  }
  return null;
}

function decorateYtItem(item, rank = null) {
  const numericViews = parseYoutubeViewCount(item.views);
  const showViews = numericViews >= MIN_VISIBLE_YT_VIEWS;
  return {
    ...item,
    views: numericViews,
    showViews,
    viewsLabel: showViews ? formatYtViewsCompact(numericViews) : null,
    rank,
    isMostViewed: rank !== null && showViews,
  };
}

let ytFeedCache = { fetchedAt: 0, payload: null };

app.get('/api/youtube/videos', async (req, res) => {
  const now = Date.now();
  const forceRefresh = req.query.refresh === '1' || req.query.sync === '1';
  res.setHeader('Cache-Control', forceRefresh ? 'no-cache' : 'public, max-age=180');
  if (!forceRefresh && ytFeedCache.payload && (now - ytFeedCache.fetchedAt < 10 * 60 * 1000)) {
    return res.json(ytFeedCache.payload);
  }

  let latestFromRss = [];
  const rssPromise = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const rssRes = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${RAOPRIME_YT_CHANNEL_ID}`, {
        signal: controller.signal
      });
      clearTimeout(timer);
      if (rssRes.ok) {
        const xml = await rssRes.text();
        const blocks = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
        latestFromRss = blocks.map(entryXml => {
          const id = (entryXml.match(/<yt:videoId>([^<]+)<\/yt:videoId>/) || [])[1] || '';
          const rawTitle = (entryXml.match(/<title>([^<]+)<\/title>/) || [])[1] || '';
          const href = (entryXml.match(/<link rel="alternate" href="([^"]+)"/) || [])[1] || '';
          const published = (entryXml.match(/<published>([^<]+)<\/published>/) || [])[1] || '';
          const views = Number((entryXml.match(/<media:statistics views="([^"]+)"/) || [])[1] || 0);
          if (!id) return null;
          const title = decodeYtEntities(rawTitle);
          const isShort = /\/shorts\//i.test(href) || /#shorts?\b/i.test(title);
          return {
            id,
            title,
            published: published ? published.slice(0, 10) : '',
            views,
            isShort,
            tag: isShort ? 'SHORTS' : (views >= MIN_VISIBLE_YT_VIEWS ? 'MOST VIEWED' : 'NEW RELEASE'),
            duration: isShort ? 'Short' : undefined,
            thumbnail: isShort
              ? `https://i.ytimg.com/vi/${id}/oar2.jpg`
              : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
          };
        }).filter(Boolean).slice(0, 15);
      }
    } catch {}
  })();

  const [videosTab, shortsTab, ytmCatalog] = await Promise.all([
    fetchYoutubeTabWithPopular('https://www.youtube.com/@raoprime/videos', false),
    fetchYoutubeTabWithPopular('https://www.youtube.com/@raoprime/shorts', true),
    fetchYoutubeMusicCatalog(forceRefresh),
    rssPromise,
  ]);

  const liveSubscribers = videosTab.subscribers || shortsTab.subscribers || '5.97K+';
  const liveVideoCount = videosTab.videoCount || shortsTab.videoCount || '633+';

  // Build Long Videos Most Viewed + Latest (clean dedup & sorting)
  const longPopPool = new Map();
  for (const item of [...videosTab.popular, ...videosTab.latest.filter(v => v.views >= MIN_VISIBLE_YT_VIEWS), ...latestFromRss.filter(v => !v.isShort && v.views >= MIN_VISIBLE_YT_VIEWS), ...CURATED_YT_MOST_VIEWED]) {
    if (!item?.id) continue;
    const prev = longPopPool.get(item.id);
    if (!prev || item.views > prev.views) longPopPool.set(item.id, item);
  }
  const longVideosMostViewed = Array.from(longPopPool.values())
    .filter(v => v.views >= MIN_VISIBLE_YT_VIEWS && !v.isShort)
    .sort((a, b) => b.views - a.views)
    .slice(0, 10)
    .map((v, idx) => decorateYtItem({ ...v, tag: idx === 0 ? 'POPULAR' : 'MOST VIEWED' }, null));

  const longPopIds = new Set(longVideosMostViewed.map(v => v.id));
  const longLatestMap = new Map();
  for (const item of [...videosTab.latest, ...latestFromRss.filter(v => !v.isShort), ...CURATED_YT_VIDEOS.filter(v => v.views < MIN_VISIBLE_YT_VIEWS)]) {
    if (!item?.id || longPopIds.has(item.id)) continue;
    if (!longLatestMap.has(item.id)) longLatestMap.set(item.id, decorateYtItem({ ...item, isShort: false }, null));
  }
  const longVideosLatest = Array.from(longLatestMap.values());

  // Build Shorts Most Viewed (3M, 1.3M, 1.2M...) + Latest Shorts (low views hidden)
  const shortsPopPool = new Map();
  for (const item of [...shortsTab.popular, ...shortsTab.latest.filter(s => s.views >= MIN_VISIBLE_YT_VIEWS), ...latestFromRss.filter(s => s.isShort && s.views >= MIN_VISIBLE_YT_VIEWS), ...CURATED_YT_MOST_VIEWED_SHORTS]) {
    if (!item?.id) continue;
    const prev = shortsPopPool.get(item.id);
    if (!prev || item.views > prev.views) shortsPopPool.set(item.id, { ...item, isShort: true });
  }
  const shortsMostViewed = Array.from(shortsPopPool.values())
    .filter(s => s.views >= MIN_VISIBLE_YT_VIEWS)
    .sort((a, b) => b.views - a.views)
    .slice(0, 12)
    .map((s) => decorateYtItem({ ...s, isShort: true, tag: 'POPULAR' }, null));

  const shortsPopIds = new Set(shortsMostViewed.map(s => s.id));
  const shortsLatestMap = new Map();
  for (const item of [...shortsTab.latest, ...latestFromRss.filter(s => s.isShort), ...CURATED_YT_SHORTS.filter(s => s.views < MIN_VISIBLE_YT_VIEWS)]) {
    if (!item?.id || shortsPopIds.has(item.id)) continue;
    if (!shortsLatestMap.has(item.id)) shortsLatestMap.set(item.id, decorateYtItem({ ...item, isShort: true }, null));
  }
  const shortsLatest = Array.from(shortsLatestMap.values());

  const videoMap = new Map();
  for (const v of [...longVideosMostViewed, ...longVideosLatest]) {
    if (!videoMap.has(v.id)) videoMap.set(v.id, v);
  }
  const shortMap = new Map();
  for (const s of [...shortsMostViewed, ...shortsLatest]) {
    if (!shortMap.has(s.id)) shortMap.set(s.id, s);
  }

  const payload = {
    success: true,
    minVisibleViews: MIN_VISIBLE_YT_VIEWS,
    channel: {
      handle: '@raoprime',
      name: 'Raoprime',
      url: 'https://www.youtube.com/@raoprime',
      subscribers: liveSubscribers,
      videoCount: liveVideoCount,
    },
    mostViewed: longVideosMostViewed,
    longVideosMostViewed,
    longVideosLatest,
    shortsMostViewed,
    shortsLatest,
    featured: longVideosMostViewed,
    videos: Array.from(videoMap.values()),
    shorts: Array.from(shortMap.values()),
    latest: longVideosLatest.length ? longVideosLatest : latestFromRss.map(v => decorateYtItem(v, null)),
    musicMostPlayed: ytmCatalog.songsMostPlayed,
    musicLatest: ytmCatalog.songsLatest,
    musicSongs: ytmCatalog.songs,
    musicAlbums: ytmCatalog.albums,
    musicChannelUrl: ytmCatalog.channelUrl,
    syncedAt: ytmCatalog.syncedAt || new Date(now).toISOString(),
    directAudioAvailable: Boolean(ytmCatalog.directAudioAvailable),
  };
  ytFeedCache = { fetchedAt: now, payload };
  res.json(payload);
});

app.get('/api/youtube/music', async (req, res) => {
  const forceRefresh = req.query.refresh === '1' || req.query.sync === '1';
  res.setHeader('Cache-Control', forceRefresh ? 'no-cache' : 'public, max-age=180');
  const catalog = await fetchYoutubeMusicCatalog(forceRefresh);
  res.json(catalog);
});

app.get('/api/youtube/music/album/:browseId', async (req, res) => {
  const browseId = String(req.params.browseId || '').trim();
  if (!/^MPREb_[A-Za-z0-9_-]{4,40}$/.test(browseId)) {
    return res.status(400).json({ success: false, error: 'Invalid album id' });
  }
  const detail = await ytmBrowseRequest(browseId, 5000);
  const parsed = extractYtmReleaseTracks(detail, 'Raoprime', null, browseId, null);
  return res.json({
    success: true,
    browseId,
    artist: parsed.artist,
    tracks: parsed.tracks.map((t) => decorateYtMusicSong(t, null)),
  });
});

// Dedicated Audio-Only Stream Proxy for Music Player (supports HTTP 206 Seeking & Background Playback)
const YT_IOS_USER_AGENT = 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_1 like Mac OS X;)';
const ytAudioStreamCache = new Map();
let hostAudioProbeCache = { checkedAt: 0, available: false };

async function checkHostDirectAudioSupport() {
  const now = Date.now();
  if (hostAudioProbeCache.checkedAt && now - hostAudioProbeCache.checkedAt < 15 * 60 * 1000) {
    return hostAudioProbeCache.available;
  }
  try {
    const res = await resolveYoutubeAudioOnlyUrl('3XoWYQwEy7w');
    const available = Boolean(res?.url);
    hostAudioProbeCache = { checkedAt: now, available };
    return available;
  } catch {
    hostAudioProbeCache = { checkedAt: now, available: false };
    return false;
  }
}

async function resolveYoutubeAudioOnlyUrl(videoId) {
  const cached = ytAudioStreamCache.get(videoId);
  if (cached && cached.expiresAt > Date.now()) return cached;

  const res = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_1 like Mac OS X;)',
    },
    body: JSON.stringify({
      videoId,
      context: {
        client: {
          clientName: 'IOS',
          clientVersion: '20.10.4',
          deviceMake: 'Apple',
          deviceModel: 'iPhone16,2',
          osName: 'iOS',
          osVersion: '18.3.1',
          hl: 'en',
          gl: 'IN',
        },
      },
    }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (data?.playabilityStatus?.status !== 'OK') return null;
  const formats = Array.isArray(data?.streamingData?.adaptiveFormats) ? data.streamingData.adaptiveFormats : [];
  const mp4Audio = formats
    .filter((f) => f?.url && String(f.mimeType || '').includes('audio/mp4'))
    .sort((a, b) => Number(b.bitrate || 0) - Number(a.bitrate || 0));
  const picked = mp4Audio[0] || formats.find((f) => f?.url && String(f.mimeType || '').startsWith('audio/'));
  if (!picked?.url) return null;

  const entry = {
    url: picked.url,
    mimeType: String(picked.mimeType || 'audio/mp4').split(';')[0].trim(),
    durationSec: picked.approxDurationMs ? Math.round(Number(picked.approxDurationMs) / 1000) : null,
    expiresAt: Date.now() + 2 * 60 * 60 * 1000,
  };
  ytAudioStreamCache.set(videoId, entry);
  if (ytAudioStreamCache.size > 120) {
    const oldestKey = ytAudioStreamCache.keys().next().value;
    if (oldestKey) ytAudioStreamCache.delete(oldestKey);
  }
  return entry;
}

app.get('/api/youtube/audio/:videoId', async (req, res) => {
  try {
    const videoId = String(req.params.videoId || '').trim();
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
      return res.status(400).json({ success: false, error: 'Invalid video ID' });
    }
    const resolved = await resolveYoutubeAudioOnlyUrl(videoId);
    if (!resolved?.url) {
      return res.status(404).json({ success: false, error: 'Audio stream unavailable' });
    }
    const headers = { 'User-Agent': YT_IOS_USER_AGENT };
    if (req.headers.range) headers.Range = req.headers.range;
    const upstream = await fetch(resolved.url, { headers });
    if (!upstream.ok && upstream.status !== 206) {
      ytAudioStreamCache.delete(videoId);
      return res.status(502).json({ success: false, error: 'Audio upstream failed' });
    }
    res.status(upstream.status);
    res.setHeader('Content-Type', upstream.headers.get('content-type') || resolved.mimeType || 'audio/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    const cl = upstream.headers.get('content-length');
    const cr = upstream.headers.get('content-range');
    if (cl) res.setHeader('Content-Length', cl);
    if (cr) res.setHeader('Content-Range', cr);

    if (!upstream.body) return res.end();
    const { Readable } = require('stream');
    Readable.fromWeb(upstream.body).pipe(res);
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: 'Audio proxy error' });
    }
  }
});

// ──────────────────────────────────────────────────────────────
// Studio Support Concierge & Priority Ticket Engine
// ──────────────────────────────────────────────────────────────
const ALLOWED_SUPPORT_CATEGORIES = new Set([
  'Audio & Stems',
  'Demo Upload',
  'Room Sync & Chat',
  'Account & Verification',
  'Bug Report',
]);
const ALLOWED_SUPPORT_PRIORITIES = new Set(['standard', 'urgent']);
const ALLOWED_SUPPORT_STATUSES = new Set(['open', 'in_progress', 'resolved']);

function loadSupportTickets() {
  try {
    if (fs.existsSync(SUPPORT_TICKETS_FILE)) {
      const raw = JSON.parse(fs.readFileSync(SUPPORT_TICKETS_FILE, 'utf8'));
      return Array.isArray(raw) ? raw : [];
    }
  } catch (e) {
    console.warn('Notice reading support tickets:', e.message);
  }
  return [];
}

function saveSupportTickets(list) {
  try {
    writeJsonAtomicSync(SUPPORT_TICKETS_FILE, list);
  } catch (e) {
    console.warn('Notice saving support tickets:', e.message);
  }
}

async function persistSupportTicket(ticket) {
  const list = loadSupportTickets();
  const idx = list.findIndex((t) => t.id === ticket.id);
  if (idx >= 0) {
    list[idx] = ticket;
  } else {
    list.unshift(ticket);
  }
  saveSupportTickets(list);

  initFirebase();
  if (isFirebaseConnected && firebaseDb) {
    try {
      await firebaseDb.collection('raoprime_support_tickets').doc(ticket.id).set(ticket, { merge: true });
    } catch (fbErr) {
      console.warn('Firebase support ticket notice:', fbErr.message);
    }
  }

  for (const [ws, meta] of wsClients.entries()) {
    if (ws.readyState === WebSocket.OPEN && !isClientMeta(meta)) {
      try { ws.send(JSON.stringify({ event: 'support:ticket-updated', ticket })); } catch (e) {}
    }
  }
}

app.get('/api/support/diagnostics', (req, res) => {
  let manifest = { latestVersion: '4.0.0', latestVersionCode: 15 };
  try {
    if (fs.existsSync(RELEASE_MANIFEST_PATH)) {
      manifest = { ...manifest, ...JSON.parse(fs.readFileSync(RELEASE_MANIFEST_PATH, 'utf8')) };
    }
  } catch {}
  initFirebase();
  const ytPayload = ytFeedCache.payload;
  const videosCount = Array.isArray(ytPayload?.videos) ? ytPayload.videos.length : CURATED_YT_VIDEOS.length;
  const shortsCount = Array.isArray(ytPayload?.shorts) ? ytPayload.shorts.length : CURATED_YT_SHORTS.length;

  res.setHeader('Cache-Control', 'no-cache');
  res.json({
    success: true,
    status: 'operational',
    service: 'raoprime-studio',
    uptimeSec: Math.round(process.uptime()),
    deskOnline: true,
    responseSla: 'Under 2 hrs',
    latestAppVersion: manifest.latestVersion,
    latestVersionCode: manifest.latestVersionCode,
    maxDemoSizeMb: 50,
    maxChatUploadMb: Math.round(MAX_CHAT_UPLOAD_BYTES / 1048576),
    youtubeCacheReady: Boolean(ytPayload),
    youtubeCounts: { videos: videosCount, shorts: shortsCount },
    firestoreEnabled: Boolean(isFirebaseConnected && firebaseDb),
    objectStorageMode: objectStorage.isConfigured() ? 's3' : 'local',
    wsClientsActive: wsClients.size,
    checkedAt: new Date().toISOString(),
  });
});

// Zero-Cost Resource, Quota & Bandwidth Usage Monitor (Admin Protected)
function measureDirBytes(dirPath) {
  let total = 0;
  try {
    for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
      const full = path.join(dirPath, entry.name);
      if (entry.isDirectory()) total += measureDirBytes(full);
      else if (entry.isFile()) total += fs.statSync(full).size;
    }
  } catch {}
  return total;
}

app.get('/api/admin/usage', requireAdminAuth, (req, res) => {
  rotateUsageWindowIfNeeded();
  const vaultBytes = measureDirBytes(VAULT_DIR);
  const demosBytes = measureDirBytes(DEMOS_DIR);
  const jsonBytes = measureDirBytes(BASE_STORAGE) - vaultBytes - demosBytes;
  const mem = ensureMemoryStore();
  const totalMessages = Object.values(mem).reduce((acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0), 0);
  const renderMonthlyLimitBytes = 5 * 1024 * 1024 * 1024;
  const egressPct = Math.round((usageMetrics.estimatedEgressBytesMonth / renderMonthlyLimitBytes) * 1000) / 10;

  return res.json({
    success: true,
    window: { day: usageMetrics.dayKey, month: usageMetrics.monthKey },
    compute: {
      uptimeSec: Math.round(process.uptime()),
      memoryRssMb: Math.round((process.memoryUsage().rss / 1048576) * 10) / 10,
      wsClientsActive: wsClients.size,
    },
    firestore: {
      enabled: Boolean(isFirebaseConnected && firebaseDb),
      readsToday: usageMetrics.firestoreReadsToday,
      readsDailyQuota: 50000,
      writesToday: usageMetrics.firestoreWritesToday,
      writesDailyQuota: 20000,
      deletesToday: usageMetrics.firestoreDeletesToday,
    },
    storage: {
      mode: objectStorage.isConfigured() ? 's3-compatible' : 'local-disk',
      vaultBytes,
      demosBytes,
      jsonBytes,
      totalBytes: vaultBytes + demosBytes + jsonBytes,
      budgetBytes: 10 * 1024 * 1024 * 1024,
      roomsCount: Object.keys(mem).length,
      totalMessages,
      demosCount: loadSubmissions().length,
      supportTicketsCount: loadSupportTickets().length,
    },
    bandwidth: {
      estimatedEgressBytesToday: usageMetrics.estimatedEgressBytesToday,
      estimatedEgressBytesMonth: usageMetrics.estimatedEgressBytesMonth,
      renderFreeCapBytesMonth: renderMonthlyLimitBytes,
      renderFreeCapUsedPct: egressPct,
      apkOffloadConfigured: Boolean((process.env.APK_DOWNLOAD_URL || '').trim()),
    },
  });
});

// Full Encrypted/JSON Backup Export Endpoint (Admin Protected)
app.get('/api/admin/backup', requireAdminAuth, (req, res) => {
  const payload = {
    exportedAt: new Date().toISOString(),
    version: '1.0',
    chats: ensureMemoryStore(),
    verifications: verificationsStore,
    demos: loadSubmissions(),
    supportTickets: loadSupportTickets(),
    endedChats: Array.from(endedChatsSet),
  };
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="raoprime-backup-${new Date().toISOString().slice(0, 10)}.json"`);
  return res.send(JSON.stringify(payload, null, 2));
});

// Self-Service User Room Data Export (Rule 14)
app.get('/api/me/export', (req, res) => {
  const rl = checkRateLimit('export', getClientIp(req), 6, 60 * 60 * 1000);
  if (!rl.allowed) {
    return res.status(429).json({ success: false, error: `Export limit reached. Retry in ${rl.retryAfterSec}s` });
  }
  const rawRoom = String(req.query.chatId || '').trim();
  if (!rawRoom || rawRoom.length < 2) {
    return res.status(400).json({ success: false, error: 'chatId required' });
  }
  const chatId = normalizeChatId(rawRoom);
  const messages = getChatMessages(chatId);
  const profile = verificationsStore[chatId] || null;
  const demos = loadSubmissions().filter((d) => String(d.chatId || '').trim().toLowerCase() === chatId.toLowerCase());
  const tickets = loadSupportTickets().filter((t) => normalizeChatId(t.chatId || '') === chatId);

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="raoprime-${sanitizeFilename(chatId)}-export.json"`);
  return res.send(JSON.stringify({ exportedAt: new Date().toISOString(), chatId, profile, messages, demos, tickets }, null, 2));
});

app.get('/api/support/tickets', async (req, res) => {
  const rawRoom = String(req.query.chatId || '').trim();
  const normRoom = rawRoom ? normalizeChatId(rawRoom) : '';
  const adminToken = req.headers['x-admin-token'];
  const isAdmin = adminToken && activeAdminSessions.has(adminToken);

  if (!isAdmin && (!normRoom || normRoom.length < 2)) {
    return res.json({ success: true, tickets: [] });
  }

  let list = loadSupportTickets();
  if (list.length === 0) {
    initFirebase();
    if (isFirebaseConnected && firebaseDb) {
      try {
        const snap = await firebaseDb.collection('raoprime_support_tickets').get();
        if (!snap.empty) {
          list = snap.docs.map((d) => d.data()).filter(Boolean);
          list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          saveSupportTickets(list);
        }
      } catch (fbErr) {
        console.warn('Firebase support read notice:', fbErr.message);
      }
    }
  }

  const scoped = isAdmin
    ? list
    : list.filter((t) => normalizeChatId(t.chatId || '') === normRoom);

  res.setHeader('Cache-Control', 'no-cache');
  res.json({
    success: true,
    tickets: scoped.slice(0, 30),
  });
});

app.post('/api/support/tickets', async (req, res) => {
  try {
    const rawRoom = String(req.body.chatId || '').trim();
    const chatId = rawRoom ? normalizeChatId(rawRoom) : 'studio';
    const rawCat = String(req.body.category || 'Audio & Stems').trim();
    const category = ALLOWED_SUPPORT_CATEGORIES.has(rawCat) ? rawCat : 'Audio & Stems';
    const rawPriority = String(req.body.priority || 'standard').toLowerCase().trim();
    const priority = ALLOWED_SUPPORT_PRIORITIES.has(rawPriority) ? rawPriority : 'standard';
    const subject = String(req.body.subject || '').trim().slice(0, 140);
    const description = String(req.body.description || '').trim().slice(0, 2000);
    const contact = String(req.body.contact || '').trim().slice(0, 140);
    const escalateToChat = req.body.escalateToChat !== false;
    const rawDiag = req.body.diagnostics && typeof req.body.diagnostics === 'object' ? req.body.diagnostics : {};
    const diagnostics = {
      platform: String(rawDiag.platform || 'unknown').slice(0, 24),
      appVersion: String(rawDiag.appVersion || '4.0.0').slice(0, 24),
      serverMode: String(rawDiag.serverMode || 'production').slice(0, 24),
      wsStatus: String(rawDiag.wsStatus || 'unknown').slice(0, 24),
    };

    if (subject.length < 3 || description.length < 6) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a concise subject (3+ chars) and issue description (6+ chars).',
      });
    }

    const nowIso = new Date().toISOString();
    const ticketCode = 'RP-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    const ticket = {
      id: 'sup_' + Date.now() + '_' + crypto.randomBytes(2).toString('hex'),
      ticketCode,
      chatId,
      category,
      priority,
      subject,
      description,
      contact: contact || null,
      diagnostics,
      escalateToChat,
      status: 'open',
      createdAt: nowIso,
      updatedAt: nowIso,
      timeline: [
        { event: 'Support ticket logged', by: 'Artist', at: nowIso },
        ...(escalateToChat && rawRoom ? [{ event: 'Escalated to Producer Desk chat', by: 'System', at: nowIso }] : []),
      ],
    };

    await persistSupportTicket(ticket);

    if (escalateToChat && rawRoom && !endedChatsSet.has(chatId)) {
      const priorityLabel = priority === 'urgent' ? 'URGENT' : 'STANDARD';
      const msgText =
        `[Studio Support · #${ticketCode}] (${priorityLabel} · ${category})\n` +
        `${subject}\n${description}` +
        (contact ? `\nContact: ${contact}` : '');
      const chatMsg = {
        id: 'msg_sup_' + Date.now() + '_' + crypto.randomBytes(2).toString('hex'),
        sender: 'Client',
        type: 'text',
        text: msgText.slice(0, 2000),
        status: 'delivered',
        timestamp: nowIso,
      };
      await saveChatMessage(chatId, chatMsg);
    }

    return res.json({ success: true, ticket });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

app.all('/api/support/tickets/:id/status', async (req, res) => {
  if (req.method !== 'PATCH' && req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
  const id = String(req.params.id || '').trim();
  const nextStatus = String(req.body.status || '').toLowerCase().trim();
  const rawRoom = String(req.body.chatId || '').trim();
  const adminToken = req.headers['x-admin-token'];
  const isAdmin = adminToken && activeAdminSessions.has(adminToken);

  if (!ALLOWED_SUPPORT_STATUSES.has(nextStatus)) {
    return res.status(400).json({ success: false, error: 'Invalid ticket status' });
  }

  const list = loadSupportTickets();
  const target = list.find((t) => t.id === id);
  if (!target) {
    return res.status(404).json({ success: false, error: 'Support ticket not found' });
  }
  if (!isAdmin && (!rawRoom || normalizeChatId(rawRoom) !== normalizeChatId(target.chatId || ''))) {
    return res.status(403).json({ success: false, error: 'Unauthorized for this support ticket' });
  }

  const nowIso = new Date().toISOString();
  target.status = nextStatus;
  target.updatedAt = nowIso;
  if (!Array.isArray(target.timeline)) target.timeline = [];
  target.timeline.push({
    event: nextStatus === 'resolved' ? 'Marked as resolved' : nextStatus === 'in_progress' ? 'Producer reviewing ticket' : 'Reopened ticket',
    by: isAdmin ? 'Producer' : 'Artist',
    at: nowIso,
  });

  await persistSupportTicket(target);
  return res.json({ success: true, ticket: target });
});

// ──────────────────────────────────────────────────────────────
// In-App Community Comments API (Backed by Atomic JSON + Optional Firestore)
// ──────────────────────────────────────────────────────────────
function loadMediaCommentsStore() {
  try {
    if (fs.existsSync(MEDIA_COMMENTS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(MEDIA_COMMENTS_FILE, 'utf8'));
      return parsed && typeof parsed === 'object' ? parsed : {};
    }
  } catch (e) {
    console.warn('Notice reading media comments:', e.message);
  }
  return {};
}

let mediaCommentsStore = loadMediaCommentsStore();

function saveMediaCommentsStore() {
  try {
    writeJsonAtomicSync(MEDIA_COMMENTS_FILE, mediaCommentsStore);
  } catch (e) {
    console.warn('Notice saving media comments:', e.message);
  }
}

app.get('/api/media/:mediaId/comments', async (req, res) => {
  const mediaId = String(req.params.mediaId || '').trim();
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(mediaId)) {
    return res.status(400).json({ success: false, error: 'Invalid media ID' });
  }
  let list = Array.isArray(mediaCommentsStore[mediaId]) ? mediaCommentsStore[mediaId] : null;
  if (!list) {
    initFirebase();
    if (isFirebaseConnected && firebaseDb) {
      try {
        const doc = await firebaseDb.collection('raoprime_media_comments').doc(mediaId).get();
        if (doc.exists && Array.isArray(doc.data()?.comments)) {
          list = doc.data().comments;
          mediaCommentsStore[mediaId] = list;
        }
      } catch {}
    }
  }
  const comments = Array.isArray(list) ? list : [];
  return res.json({
    success: true,
    mediaId,
    count: comments.length,
    comments,
  });
});

app.post('/api/media/:mediaId/comments', async (req, res) => {
  try {
    const mediaId = String(req.params.mediaId || '').trim();
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(mediaId)) {
      return res.status(400).json({ success: false, error: 'Invalid media ID' });
    }
    const ip = getClientIp(req);
    const rl = checkRateLimit('media_comment', ip, 25, 5 * 60 * 1000);
    if (!rl.allowed) {
      return res.status(429).json({ success: false, error: `Slow down — retry in ${rl.retryAfterSec}s` });
    }

    const token = extractUserTokenFromRequest(req);
    const authUser = token ? await verifyUserSessionToken(token) : null;

    const rawText = String(req.body?.text || '').replace(/\r\n/g, '\n').trim();
    if (!rawText || rawText.length > 400) {
      return res.status(400).json({ success: false, error: 'Comment must be 1–400 characters.' });
    }

    const cleanChatId = req.body?.chatId ? normalizeChatId(String(req.body.chatId)) : (authUser?.chatId || 'guest');
    const ver = verificationsStore[cleanChatId] || {};
    const authorName = authUser
      ? (authUser.displayName || `@${authUser.username}`)
      : (String(req.body?.authorName || ver.name || '').trim().slice(0, 48) || 'Listener');

    const comment = {
      id: `cmt_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      mediaId,
      authorName,
      username: authUser?.username || null,
      chatId: cleanChatId,
      verified: Boolean(authUser?.verified || ver.verified),
      photoUrl: authUser?.photoUrl || ver.photoUrl || null,
      text: rawText,
      createdAt: new Date().toISOString(),
    };

    const current = Array.isArray(mediaCommentsStore[mediaId]) ? mediaCommentsStore[mediaId] : [];
    const next = [comment, ...current].slice(0, 120);
    mediaCommentsStore[mediaId] = next;
    saveMediaCommentsStore();

    initFirebase();
    if (isFirebaseConnected && firebaseDb) {
      try {
        await firebaseDb.collection('raoprime_media_comments').doc(mediaId).set(
          { mediaId, comments: next, updatedAt: comment.createdAt },
          { merge: true },
        );
      } catch {}
    }

    return res.status(201).json({
      success: true,
      comment,
      comments: next,
    });
  } catch (err) {
    console.error('media comment post error:', err);
    return res.status(500).json({ success: false, error: 'Could not post comment.' });
  }
});

app.delete('/api/media/:mediaId/comments/:commentId', async (req, res) => {
  try {
    const mediaId = String(req.params.mediaId || '').trim();
    const commentId = String(req.params.commentId || '').trim();
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(mediaId) || !commentId) {
      return res.status(400).json({ success: false, error: 'Invalid parameters' });
    }

    const current = Array.isArray(mediaCommentsStore[mediaId]) ? mediaCommentsStore[mediaId] : [];
    const target = current.find((c) => c.id === commentId);
    if (!target) {
      return res.status(404).json({ success: false, error: 'Comment not found' });
    }

    const isAdmin = Boolean(req.headers['x-admin-token'] && activeAdminSessions.has(req.headers['x-admin-token']));
    const token = extractUserTokenFromRequest(req);
    const authUser = token ? await verifyUserSessionToken(token) : null;
    const reqChatId = req.body?.chatId || req.query?.chatId ? normalizeChatId(String(req.body?.chatId || req.query?.chatId)) : null;

    const ownsByUser = Boolean(authUser && target.username && authUser.username === target.username);
    const ownsByRoom = Boolean(!target.username && reqChatId && target.chatId && reqChatId === target.chatId);
    if (!isAdmin && !ownsByUser && !ownsByRoom) {
      return res.status(403).json({ success: false, error: 'Not authorized to remove this comment' });
    }

    const next = current.filter((c) => c.id !== commentId);
    mediaCommentsStore[mediaId] = next;
    saveMediaCommentsStore();

    initFirebase();
    if (isFirebaseConnected && firebaseDb) {
      try {
        await firebaseDb.collection('raoprime_media_comments').doc(mediaId).set(
          { mediaId, comments: next, updatedAt: new Date().toISOString() },
          { merge: true },
        );
      } catch {}
    }

    return res.json({ success: true, comments: next });
  } catch (err) {
    console.error('media comment delete error:', err);
    return res.status(500).json({ success: false, error: 'Could not delete comment.' });
  }
});

// Safe HTTPS YouTube player wrapper for Android In-App Watch, Shorts & Audio Bridge WebViews
app.get('/embed/:videoId', (req, res) => {
  const videoId = String(req.params.videoId || '').trim();
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
    return res.status(400).send('Invalid video ID');
  }
  const muted = req.query.mute === '1' ? '1' : '0';
  const loop = req.query.loop === '1' ? `&loop=1&playlist=${videoId}` : '';
  const isBridge = req.query.bridge === '1';
  const origin = `${req.protocol}://${req.get('host') || 'raoprime.onrender.com'}`;
  if (isBridge) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/><style>*{margin:0;padding:0;box-sizing:border-box}html,body,#p{width:100%;height:100%;background:#08080A;overflow:hidden}</style></head><body><div id="p"></div><script>
      var ytPlayer=null,curId=${JSON.stringify(videoId)},timer=null;
      function emit(ev,extra){
        var payload=JSON.stringify(Object.assign({type:'yt-bridge',event:ev},extra||{}));
        try{if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(payload);}catch(e){}
        try{if(window.parent&&window.parent!==window)window.parent.postMessage(payload,'*');}catch(e){}
      }
      window.__rpCmd=function(cmd,val){
        if(!ytPlayer)return;
        try{
          if(cmd==='play'){if(val&&val!==curId){curId=val;ytPlayer.loadVideoById(val);}else{ytPlayer.playVideo();}}
          else if(cmd==='pause'){ytPlayer.pauseVideo();}
          else if(cmd==='seek'){ytPlayer.seekTo(Number(val||0),true);}
          else if(cmd==='mute'){ytPlayer.mute();}
          else if(cmd==='unmute'){ytPlayer.unMute();}
          else if(cmd==='rate'){if(ytPlayer.setPlaybackRate)ytPlayer.setPlaybackRate(Number(val||1));}
        }catch(e){}
      };
      window.addEventListener('message',function(e){try{var d=typeof e.data==='string'?JSON.parse(e.data):e.data;if(d&&d.rpCmd)window.__rpCmd(d.rpCmd,d.val);}catch(err){}});
      window.onYouTubeIframeAPIReady=function(){
        ytPlayer=new YT.Player('p',{
          width:'100%',height:'100%',videoId:curId,
          playerVars:{autoplay:1,controls:0,playsinline:1,rel:0,modestbranding:1,iv_load_policy:3,enablejsapi:1,origin:${JSON.stringify(origin)}},
          events:{
            onReady:function(e){emit('ready');try{if(${muted === '1' ? 'true' : 'false'})e.target.mute();e.target.playVideo();}catch(err){}},
            onStateChange:function(e){
              var d=0,t=0;try{d=ytPlayer.getDuration()||0;t=ytPlayer.getCurrentTime()||0;}catch(err){}
              emit('state',{state:e.data,currentTime:t,duration:d});
            },
            onError:function(e){emit('error',{code:e.data});}
          }
        });
        timer=setInterval(function(){
          if(!ytPlayer||typeof ytPlayer.getCurrentTime!=='function')return;
          try{emit('tick',{state:ytPlayer.getPlayerState(),currentTime:ytPlayer.getCurrentTime()||0,duration:ytPlayer.getDuration()||0});}catch(e){}
        },500);
      };
      var sc=document.createElement('script');sc.src='https://www.youtube.com/iframe_api';document.head.appendChild(sc);
    </script></body></html>`);
  }
  const src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&enablejsapi=1&origin=${encodeURIComponent(origin)}&mute=${muted}${loop}`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/><style>*{margin:0;padding:0;box-sizing:border-box}html,body{width:100%;height:100%;background:#08080A;overflow:hidden}iframe{width:100%;height:100%;border:0}</style></head><body><iframe id="p" src="${src}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><script>var p=document.getElementById('p');p.addEventListener('load',function(){try{window.ReactNativeWebView&&window.ReactNativeWebView.postMessage('yt-ready')}catch(e){}});</script></body></html>`);
});

// Dedicated Studio Collaboration Lounge Routes
app.get(['/chat', '/studio', '/lounge'], (req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'public', 'chat.html'));
});

// Admin Route
app.get('/admin', (req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'public', 'admin.html'));
});

// Homepage & Deep-Link Compatibility Fallback
app.get('/', (req, res) => {
  if (req.query.chat || req.query.chatId || req.query.client || req.query.room || req.query.id) {
    const qs = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
    return res.redirect(302, '/chat' + qs);
  }
  res.sendFile(path.join(ROOT_DIR, 'public', 'index.html'));
});

// Fallback to index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'public', 'index.html'));
});

// Start Server locally if not on Vercel (HTTP + WebSocket)
if (!isVercel) {
  server.listen(PORT, () => {
    console.log(`=====================================================`);
    console.log(`💬 RAOPRIME ONLINE ON PORT ${PORT} (WebSocket Engine Active)`);
    console.log(`🌐 Client Chat: http://localhost:${PORT}`);
    console.log(`🛡️ Admin Portal: http://localhost:${PORT}/admin`);
    console.log(`=====================================================`);
  });

  // Graceful Process Lifecycle & Signal Handling (Node.js Best Practices)
  const gracefulShutdown = (signal) => {
    console.log(`\n🛑 Received ${signal}, closing server and WebSockets gracefully...`);
    for (const [ws] of wsClients.entries()) {
      try { ws.close(1001, 'Server shutting down'); } catch (e) {}
    }
    server.close(() => {
      console.log('✅ HTTP & WebSocket engine closed.');
      process.exit(0);
    });
    setTimeout(() => {
      console.error('⚠️ Forcefully terminating after timeout');
      process.exit(1);
    }, 5000).unref();
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

process.on('unhandledRejection', (reason, promise) => {
  console.warn('[Server notice] Unhandled Rejection at:', promise, 'reason:', reason);
});

module.exports = app;
