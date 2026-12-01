import { createHash, randomBytes, scrypt, timingSafeEqual } from 'crypto';
import { promisify } from 'util';

const scryptAsync = promisify(scrypt);
const KEY_LEN = 64;

/** Hashes a password with a per-user random 16-byte salt using scrypt. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = (await scryptAsync(password, salt, KEY_LEN)) as Buffer;
  return `${salt}:${derived.toString('hex')}`;
}

/** Verifies a plaintext password against a stored `salt:hash` string in constant time. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hexHash] = stored.split(':');
  if (!salt || !hexHash) return false;
  const expected = Buffer.from(hexHash, 'hex');
  if (expected.length !== KEY_LEN) return false;
  const derived = (await scryptAsync(password, salt, KEY_LEN)) as Buffer;
  return timingSafeEqual(expected, derived);
}

/** Generates a random opaque refresh token and its SHA-256 storage digest. */
export function generateRefreshToken(): { token: string; tokenHash: string } {
  const token = randomBytes(48).toString('base64url');
  return { token, tokenHash: hashRefreshToken(token) };
}

/** Computes the SHA-256 hex digest of an opaque refresh token. */
export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
