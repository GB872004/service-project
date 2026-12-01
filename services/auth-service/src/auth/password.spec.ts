import { generateRefreshToken, hashPassword, hashRefreshToken, verifyPassword } from './password';

describe('password & token helpers', () => {
  it('hashes and verifies a password with random salts', async () => {
    const h1 = await hashPassword('Passw0rd!');
    const h2 = await hashPassword('Passw0rd!');

    expect(h1).not.toBe(h2);
    expect(await verifyPassword('Passw0rd!', h1)).toBe(true);
    expect(await verifyPassword('WrongPass!', h1)).toBe(false);
    expect(await verifyPassword('Passw0rd!', 'malformed')).toBe(false);
  });

  it('generates opaque refresh tokens with deterministic SHA-256 hashes', () => {
    const { token, tokenHash } = generateRefreshToken();
    expect(token.length).toBeGreaterThan(32);
    expect(hashRefreshToken(token)).toBe(tokenHash);
  });
});
