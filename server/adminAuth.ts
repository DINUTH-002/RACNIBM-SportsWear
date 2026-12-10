import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');

const EPHEMERAL_SESSION_KEY = crypto.randomBytes(32);

function getSessionSecret(): Buffer {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return crypto.createHash('sha256').update(configured).digest();
  }
  return EPHEMERAL_SESSION_KEY;
}

interface StoredAdminCredential {
  email: string;
  passwordHash: string;
  claimedAt: string;
}

const revokedTokenDigests = new Set<string>();

function readStoredAdmin(): StoredAdminCredential | null {
  try {
    if (!fs.existsSync(AUTH_FILE)) return null;
    const raw = fs.readFileSync(AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminCredential>;
    if (
      typeof parsed.email === 'string' &&
      typeof parsed.passwordHash === 'string' &&
      parsed.passwordHash.startsWith('scrypt:')
    ) {
      return {
        email: parsed.email.trim().toLowerCase(),
        passwordHash: parsed.passwordHash,
        claimedAt: typeof parsed.claimedAt === 'string' ? parsed.claimedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyScryptHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

function safeEqualStrings(a: string, b: string): boolean {
  const aHash = crypto.createHash('sha256').update(a).digest();
  const bHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

export interface AdminAuthStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'unconfigured';
  defaultEmail: string;
}

export function getAdminAuthStatus(): AdminAuthStatus {
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() || 'admin@racnibm.lk';
  if (envPass) {
    return {
      configured: true,
      source: 'env',
      defaultEmail: envEmail,
    };
  }
  const stored = readStoredAdmin();
  if (stored) {
    return {
      configured: true,
      source: 'claimed',
      defaultEmail: stored.email,
    };
  }
  return {
    configured: false,
    source: 'unconfigured',
    defaultEmail: envEmail,
  };
}

export function bootstrapAdminCredential(params: {
  email: string;
  password: string;
}): { ok: true; email: string } | { ok: false; status: number; error: string } {
  const status = getAdminAuthStatus();
  if (status.configured) {
    return {
      ok: false,
      status: 409,
      error: 'Admin credentials are already configured. Sign in instead.',
    };
  }

  const email = params.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, status: 400, error: 'Enter a valid admin email address.' };
  }
  if (params.password.length < 6 || params.password.length > 128) {
    return {
      ok: false,
      status: 400,
      error: 'Admin password must be between 6 and 128 characters.',
    };
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const record: StoredAdminCredential = {
    email,
    passwordHash: hashPasswordScrypt(params.password),
    claimedAt: new Date().toISOString(),
  };

  try {
    fs.writeFileSync(AUTH_FILE, JSON.stringify(record, null, 2), {
      encoding: 'utf8',
      flag: 'wx',
      mode: 0o600,
    });
  } catch (err) {
    if (err instanceof Error && 'code' in err && (err as NodeJS.ErrnoException).code === 'EEXIST') {
      return {
        ok: false,
        status: 409,
        error: 'Admin credentials were already claimed.',
      };
    }
    throw err;
  }

  return { ok: true, email };
}

export function verifyAdminLogin(params: {
  email: string;
  password: string;
}): { ok: true; email: string } | { ok: false; error: string } {
  const email = params.email.trim().toLowerCase();
  const password = params.password;

  const envPass = process.env.ADMIN_PASSWORD?.trim();
  const envEmail = (process.env.ADMIN_EMAIL?.trim() || 'admin@racnibm.lk').toLowerCase();

  if (envPass) {
    const emailMatch = safeEqualStrings(email, envEmail);
    const passMatch = safeEqualStrings(password, envPass);
    if (emailMatch && passMatch) {
      return { ok: true, email: envEmail };
    }
    return { ok: false, error: 'Invalid admin email or password.' };
  }

  const stored = readStoredAdmin();
  if (!stored) {
    return {
      ok: false,
      error: 'Admin account has not been claimed yet. Complete first-run setup first.',
    };
  }

  const emailMatch = safeEqualStrings(email, stored.email);
  const passMatch = verifyScryptHash(password, stored.passwordHash);
  if (emailMatch && passMatch) {
    return { ok: true, email: stored.email };
  }
  return { ok: false, error: 'Invalid admin email or password.' };
}

export function issueAdminToken(email: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + 12 * 60 * 60 * 1000;
  const payload = Buffer.from(
    JSON.stringify({
      sub: email.toLowerCase(),
      role: 'admin',
      exp: expiresAt,
      jti: crypto.randomBytes(12).toString('hex'),
    }),
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

export function verifyAdminBearerHeader(authHeader: string | undefined): {
  valid: boolean;
  email?: string;
} {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { valid: false };
  }
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 1024) return { valid: false };

  const tokenDigest = crypto.createHash('sha256').update(token).digest('hex');
  if (revokedTokenDigests.has(tokenDigest)) {
    return { valid: false };
  }

  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return { valid: false };

  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payload || !sig) return { valid: false };

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false };
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      role?: string;
      exp?: number;
    };
    if (
      decoded.role !== 'admin' ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.exp !== 'number' ||
      decoded.exp < Date.now()
    ) {
      return { valid: false };
    }
    return { valid: true, email: decoded.sub };
  } catch {
    return { valid: false };
  }
}

export function revokeAdminBearerHeader(authHeader: string | undefined): void {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return;
  const token = authHeader.slice(7).trim();
  if (!token) return;
  const digest = crypto.createHash('sha256').update(token).digest('hex');
  revokedTokenDigests.add(digest);
}
