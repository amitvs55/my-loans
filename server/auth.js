import { Router } from 'express';
import { randomBytes, randomInt, scrypt, createHash, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { pool } from './db.js';

const scryptAsync = promisify(scrypt);

const SESSION_COOKIE = 'sid';
const SESSION_DAYS = 90;
const MIN_PASSWORD_LENGTH = 6;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const isProduction = process.env.NODE_ENV === 'production';

async function hashSecret(secret) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(secret, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

async function verifySecret(secret, stored) {
  const [saltHex, hashHex] = stored.split(':');
  const expected = Buffer.from(hashHex, 'hex');
  const actual = await scryptAsync(secret, Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(actual, expected);
}

// A fixed hash to compare against when the email is unknown, so response time doesn't reveal which emails exist.
const dummyHashPromise = hashSecret('not-a-real-password');

const normalizeEmail = (email) => String(email ?? '').trim().toLowerCase();
const normalizeRecoveryCode = (code) => String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

function generateRecoveryCode() {
  const chars = Array.from({ length: 20 }, () => RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)]);
  return chars.join('').match(/.{5}/g).join('-');
}

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

function readCookie(req, name) {
  const header = req.headers.cookie ?? '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

async function startSession(res, userId) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await pool.query(
    'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
    [hashToken(token), userId, expiresAt]
  );
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    expires: expiresAt,
    path: '/',
  });
}

export async function requireUser(req, res, next) {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return res.status(401).json({ error: 'Not signed in' });
  const { rows } = await pool.query(
    `SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [hashToken(token)]
  );
  if (rows.length === 0) return res.status(401).json({ error: 'Not signed in' });
  req.user = rows[0];
  next();
}

// Small in-memory limiter for the password/recovery endpoints; resets when the server restarts.
const attempts = new Map();
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = 20;

function rateLimit(req, res, next) {
  const now = Date.now();
  const entry = attempts.get(req.ip);
  if (!entry || entry.resetAt < now) {
    attempts.set(req.ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return next();
  }
  entry.count += 1;
  if (entry.count > RATE_MAX) {
    return res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes and try again.' });
  }
  next();
}

function validateCredentials(email, password) {
  if (!EMAIL_PATTERN.test(email)) return 'Please enter a valid email address.';
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  return null;
}

export const authRouter = Router();

authRouter.post('/signup', rateLimit, async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  const invalid = validateCredentials(email, password);
  if (invalid) return res.status(400).json({ error: invalid });

  const recoveryCode = generateRecoveryCode();
  const [passwordHash, recoveryHash] = await Promise.all([
    hashSecret(password),
    hashSecret(normalizeRecoveryCode(recoveryCode)),
  ]);
  const { rows } = await pool.query(
    `INSERT INTO users (email, password_hash, recovery_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING RETURNING id`,
    [email, passwordHash, recoveryHash]
  );
  if (rows.length === 0) {
    return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
  }
  await startSession(res, rows[0].id);
  res.status(201).json({ email, recoveryCode });
});

authRouter.post('/login', rateLimit, async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = String(req.body?.password ?? '');
  const { rows } = await pool.query('SELECT id, password_hash FROM users WHERE email = $1', [email]);
  const user = rows[0];
  const ok = await verifySecret(password, user?.password_hash ?? (await dummyHashPromise));
  if (!user || !ok) return res.status(401).json({ error: 'Incorrect email or password.' });
  await startSession(res, user.id);
  res.json({ email });
});

authRouter.post('/recover', rateLimit, async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const code = normalizeRecoveryCode(req.body?.recoveryCode);
  const newPassword = req.body?.newPassword;
  const invalid = validateCredentials(email, newPassword);
  if (invalid) return res.status(400).json({ error: invalid });

  const { rows } = await pool.query('SELECT id, recovery_hash FROM users WHERE email = $1', [email]);
  const user = rows[0];
  const ok = await verifySecret(code, user?.recovery_hash ?? (await dummyHashPromise));
  if (!user || !ok) return res.status(401).json({ error: 'Incorrect email or recovery code.' });

  const recoveryCode = generateRecoveryCode();
  const [passwordHash, recoveryHash] = await Promise.all([
    hashSecret(newPassword),
    hashSecret(normalizeRecoveryCode(recoveryCode)),
  ]);
  await pool.query('UPDATE users SET password_hash = $1, recovery_hash = $2 WHERE id = $3', [
    passwordHash,
    recoveryHash,
    user.id,
  ]);
  await pool.query('DELETE FROM sessions WHERE user_id = $1', [user.id]);
  await startSession(res, user.id);
  res.json({ email, recoveryCode });
});

authRouter.post('/recovery-code', rateLimit, requireUser, async (req, res) => {
  const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  const ok = await verifySecret(String(req.body?.password ?? ''), rows[0].password_hash);
  if (!ok) return res.status(401).json({ error: 'Incorrect password.' });

  const recoveryCode = generateRecoveryCode();
  await pool.query('UPDATE users SET recovery_hash = $1 WHERE id = $2', [
    await hashSecret(normalizeRecoveryCode(recoveryCode)),
    req.user.id,
  ]);
  res.json({ recoveryCode });
});

authRouter.post('/password', rateLimit, requireUser, async (req, res) => {
  const newPassword = req.body?.newPassword;
  if (typeof newPassword !== 'string' || newPassword.length < MIN_PASSWORD_LENGTH) {
    return res.status(400).json({ error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters.` });
  }
  const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  const ok = await verifySecret(String(req.body?.currentPassword ?? ''), rows[0].password_hash);
  if (!ok) return res.status(401).json({ error: 'Current password is incorrect.' });

  await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await hashSecret(newPassword), req.user.id]);
  // Sign out every other device; this one stays signed in.
  await pool.query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [
    req.user.id,
    hashToken(readCookie(req, SESSION_COOKIE)),
  ]);
  res.json({ ok: true });
});

authRouter.post('/logout', async (req, res) => {
  const token = readCookie(req, SESSION_COOKIE);
  if (token) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.json({ ok: true });
});

authRouter.get('/me', requireUser, (req, res) => {
  res.json({ email: req.user.email });
});
