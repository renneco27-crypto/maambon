const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '127.0.0.1';
const ROOT = path.resolve(__dirname);

const SESSION_COOKIE = 'td_session';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const MAX_FAILED_ATTEMPTS = 3;
const LOCKOUT_MS = 5 * 60 * 1000; // 5 minutes
const MAX_BODY_BYTES = 16 * 1024; // 16 KB
const SCRYPT_KEYLEN = 64;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

// Blocked from static serving (defense-in-depth)
const BLOCKED_FILES = new Set(['server.js', 'README.md']);

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return { salt, hash: derived };
}

function verifyPassword(password, user) {
  const candidate = crypto.scryptSync(String(password || ''), user.salt, SCRYPT_KEYLEN);
  const stored = Buffer.from(user.hash, 'hex');
  if (candidate.length !== stored.length) return false;
  return crypto.timingSafeEqual(candidate, stored);
}

// Server-side salted scrypt password hashes (env-overridable, never sent to clients)
const USERS = new Map([
  [
    'admin',
    {
      username: 'admin',
      role: 'Admin',
      displayName: 'Operations',
      ...hashPassword(process.env.TD_ADMIN_PASS || 'desk2026'),
    },
  ],
  [
    'cashier',
    {
      username: 'cashier',
      role: 'Cashier',
      displayName: 'Front Desk',
      ...hashPassword(process.env.TD_CASHIER_PASS || 'shift2026'),
    },
  ],
]);

// Opaque server-side session store: Map<token, { username, role, displayName, createdAt, expiresAt }>
const sessions = new Map();

// Rate limiter / lockout store: Map<key, { count, lockUntil }>
const loginAttempts = new Map();

// Periodically prune expired sessions and stale lockouts
setInterval(() => {
  const now = Date.now();
  for (const [token, sess] of sessions) {
    if (sess.expiresAt <= now) sessions.delete(token);
  }
  for (const [key, entry] of loginAttempts) {
    if (entry.lockUntil && entry.lockUntil <= now) loginAttempts.delete(key);
  }
}, 60 * 1000).unref();

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    cookies[k] = decodeURIComponent(v);
  }
  return cookies;
}

function getSession(req) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const sess = sessions.get(token);
  if (!sess) return null;
  if (sess.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  return { token, ...sess };
}

function isSecureRequest(req) {
  return process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https';
}

function buildCookie(token, maxAgeSec, req) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isSecureRequest(req)) parts.push('Secure');
  return parts.join('; ');
}

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function isSameOriginPost(req) {
  const secFetchSite = req.headers['sec-fetch-site'];
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return false;
  }
  const origin = req.headers.origin;
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== req.headers.host) return false;
    } catch {
      return false;
    }
  }
  return true;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(Object.assign(new Error('Invalid JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function getAttemptKey(req, username) {
  const ip = req.socket.remoteAddress || 'unknown';
  return `${ip}:${String(username || '').toLowerCase()}`;
}

function getActiveLockout(key) {
  const entry = loginAttempts.get(key);
  if (!entry || !entry.lockUntil) return 0;
  const remainingMs = entry.lockUntil - Date.now();
  if (remainingMs <= 0) {
    loginAttempts.delete(key);
    return 0;
  }
  return Math.ceil(remainingMs / 1000);
}

function recordFailedAttempt(key) {
  const now = Date.now();
  const prev = loginAttempts.get(key) || { count: 0, lockUntil: 0 };
  if (prev.lockUntil && prev.lockUntil <= now) {
    prev.count = 0;
    prev.lockUntil = 0;
  }
  prev.count += 1;
  if (prev.count >= MAX_FAILED_ATTEMPTS) {
    prev.lockUntil = now + LOCKOUT_MS;
    loginAttempts.set(key, prev);
    return { locked: true, remaining: 0, retryAfterSec: Math.ceil(LOCKOUT_MS / 1000) };
  }
  loginAttempts.set(key, prev);
  return { locked: false, remaining: MAX_FAILED_ATTEMPTS - prev.count, retryAfterSec: 0 };
}

function serveFile(res, filePath, cacheControl = 'public, max-age=300') {
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': cacheControl,
  });
  fs.createReadStream(filePath).pipe(res);
}

function isDashboardRoute(cleanUrl) {
  const lower = cleanUrl.toLowerCase();
  return lower === '/dashboard' || lower === '/dashboard/' || lower.startsWith('/dashboard/');
}

function isSafeStaticPath(filePath) {
  const rel = path.relative(ROOT, filePath);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return false;
  const segments = rel.split(path.sep);
  if (segments.some((s) => s.startsWith('.'))) return false;
  if (BLOCKED_FILES.has(rel.replace(/\\/g, '/'))) return false;
  return true;
}

const server = http.createServer(async (req, res) => {
  setSecurityHeaders(res);

  const method = (req.method || 'GET').toUpperCase();
  const cleanUrl = (req.url || '/').split('?')[0];

  // --- Auth API ---
  if (cleanUrl === '/api/me' && method === 'GET') {
    const sess = getSession(req);
    if (!sess) {
      return sendJson(res, 401, { error: 'Not authenticated' });
    }
    return sendJson(res, 200, {
      user: { username: sess.username, role: sess.role, displayName: sess.displayName },
    });
  }

  if (cleanUrl === '/api/login' && method === 'POST') {
    if (!isSameOriginPost(req)) {
      return sendJson(res, 403, { error: 'Cross-origin request denied' });
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return sendJson(res, err.status || 400, { error: err.message });
    }

    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    const attemptKey = getAttemptKey(req, username);

    const retryAfter = getActiveLockout(attemptKey);
    if (retryAfter > 0) {
      return sendJson(
        res,
        429,
        { error: `Security Alert: Account locked. Try again in ${retryAfter}s.`, retryAfter },
        { 'Retry-After': String(retryAfter) }
      );
    }

    if (!username || !password) {
      return sendJson(res, 400, { error: 'Username and password are required.' });
    }

    const user = USERS.get(username);
    const ok = user ? verifyPassword(password, user) : false;

    if (!ok) {
      const outcome = recordFailedAttempt(attemptKey);
      if (outcome.locked) {
        return sendJson(
          res,
          429,
          {
            error: `Security Alert: Too many failed attempts (3/3). Locked for ${Math.ceil(outcome.retryAfterSec / 60)} minute(s).`,
            locked: true,
            retryAfter: outcome.retryAfterSec,
          },
          { 'Retry-After': String(outcome.retryAfterSec) }
        );
      }
      return sendJson(res, 401, {
        error: `Invalid credentials. ${outcome.remaining} attempt(s) remaining.`,
        remaining: outcome.remaining,
      });
    }

    loginAttempts.delete(attemptKey);

    // Rotate session ID on login to prevent session fixation
    const existing = getSession(req);
    if (existing) sessions.delete(existing.token);

    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, {
      username: user.username,
      role: user.role,
      displayName: user.displayName,
      createdAt: Date.now(),
      expiresAt: Date.now() + SESSION_TTL_MS,
    });

    return sendJson(
      res,
      200,
      { user: { username: user.username, role: user.role, displayName: user.displayName } },
      { 'Set-Cookie': buildCookie(token, Math.floor(SESSION_TTL_MS / 1000), req) }
    );
  }

  if (cleanUrl === '/api/logout' && method === 'POST') {
    if (!isSameOriginPost(req)) {
      return sendJson(res, 403, { error: 'Cross-origin request denied' });
    }
    const sess = getSession(req);
    if (sess) sessions.delete(sess.token);
    return sendJson(
      res,
      200,
      { ok: true },
      { 'Set-Cookie': buildCookie('', 0, req) }
    );
  }

  // --- Protected Dashboard Route (server-side gate) ---
  if (isDashboardRoute(cleanUrl)) {
    const sess = getSession(req);
    if (!sess) {
      res.writeHead(302, {
        Location: '/',
        'Cache-Control': 'no-store',
      });
      res.end();
      return;
    }

    const dashFile = path.join(ROOT, 'dashboard', 'index.html');
    if (!fs.existsSync(dashFile)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    return serveFile(res, dashFile, 'no-store');
  }

  // --- Static Assets ---
  let rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
  let filePath = path.resolve(ROOT, rel);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  if (!isSafeStaticPath(filePath) || !fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const isHtml = path.extname(filePath).toLowerCase() === '.html';
  serveFile(res, filePath, isHtml ? 'no-store' : 'public, max-age=300');
});

server.listen(PORT, HOST, () => {
  console.log(`TicketDesk running at http://localhost:${PORT}`);
});
