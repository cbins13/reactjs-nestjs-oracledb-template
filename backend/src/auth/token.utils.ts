import { createHash, randomBytes } from 'crypto';

export function generateOpaqueRefreshToken(): string {
  return randomBytes(48).toString('base64url');
}

export function hashRefreshToken(raw: string): string {
  return createHash('sha256').update(raw, 'utf8').digest('hex');
}

/** Parses e.g. 15m, 7d, 24h into milliseconds */
export function parseDurationToMs(spec: string): number {
  const m = /^(\d+)([dhms])$/i.exec(spec.trim());
  if (!m) return 7 * 24 * 60 * 60 * 1000;
  const n = parseInt(m[1], 10);
  switch (m[2].toLowerCase()) {
    case 'd':
      return n * 86400000;
    case 'h':
      return n * 3600000;
    case 'm':
      return n * 60000;
    case 's':
      return n * 1000;
    default:
      return 7 * 86400000;
  }
}
