import { generateOpaqueRefreshToken, hashRefreshToken, parseDurationToMs } from './token.utils';

describe('token utils', () => {
  it('generates unique, URL-safe refresh tokens', () => {
    const a = generateOpaqueRefreshToken();
    const b = generateOpaqueRefreshToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('hashes deterministically to 64 hex characters and never returns the raw token', () => {
    const raw = generateOpaqueRefreshToken();
    expect(hashRefreshToken(raw)).toBe(hashRefreshToken(raw));
    expect(hashRefreshToken(raw)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashRefreshToken(raw)).not.toContain(raw);
  });

  it.each([
    ['15m', 15 * 60_000],
    ['7d', 7 * 86_400_000],
    ['24h', 24 * 3_600_000],
    ['30s', 30_000],
    [' 5M ', 5 * 60_000],
  ])('parses %s', (spec, ms) => {
    expect(parseDurationToMs(spec)).toBe(ms);
  });

  it('falls back to 7 days for an unparseable value', () => {
    expect(parseDurationToMs('soon')).toBe(7 * 86_400_000);
  });
});
