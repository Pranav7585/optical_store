import crypto from 'node:crypto';
import type { StaffPermissions, StaffRole } from '../../../shared/types';

export const STAFF_COOKIE_NAME = 'ko_staff_session';
export const CUSTOMER_COOKIE_NAME = 'ko_customer_session';

const SCRYPT_KEYLEN = 64;
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
    const key = Buffer.from(keyHex, 'hex');
    if (derived.length !== key.length) return false;
    return crypto.timingSafeEqual(derived, key);
  } catch {
    return false;
  }
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateLookupCode(): string {
  // 8-char unambiguous uppercase lookup token
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const buf = crypto.randomBytes(8);
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += chars[buf[i] % chars.length];
  }
  return out;
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

export function getSessionExpiry(): Date {
  return new Date(Date.now() + SESSION_TTL_MS);
}

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const pair of cookieHeader.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key) {
      out[key] = decodeURIComponent(val);
    }
  }
  return out;
}

function isSecureCookie(req: Request): boolean {
  const proto = req.headers.get('x-forwarded-proto');
  if (proto === 'https') return true;
  try {
    return new URL(req.url).protocol === 'https:';
  } catch {
    return process.env.CONTEXT === 'production' || process.env.CONTEXT === 'deploy-preview';
  }
}

export function buildSetCookie(
  req: Request,
  name: string,
  value: string,
  maxAgeSeconds = Math.floor(SESSION_TTL_MS / 1000),
): string {
  const attrs = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isSecureCookie(req)) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

export function buildClearCookie(req: Request, name: string): string {
  const attrs = [
    `${name}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isSecureCookie(req)) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

export function defaultPermissionsForRole(role: StaffRole): StaffPermissions {
  if (role === 'owner') {
    return {
      canEditOrders: true,
      canEditPrices: true,
      canEditDates: true,
      canManageProducts: true,
      canAdjustInventory: true,
      canViewReports: true,
      canManageCustomers: true,
      canManageSettings: true,
    };
  }
  return {
    canEditOrders: true,
    canEditPrices: false,
    canEditDates: false,
    canManageProducts: true,
    canAdjustInventory: true,
    canViewReports: false,
    canManageCustomers: true,
    canManageSettings: false,
  };
}
