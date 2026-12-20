import type { ConfigService } from '@nestjs/config';
import { getJwtSecret } from './jwt-secret';

const config = (values: Record<string, string>) => ({ get: (key: string) => values[key] }) as unknown as ConfigService;

describe('getJwtSecret', () => {
  it('refuses to start when JWT_SECRET is missing', () => {
    expect(() => getJwtSecret(config({}))).toThrow('JWT_SECRET is not set');
  });

  it('treats a blank secret as missing', () => {
    expect(() => getJwtSecret(config({ JWT_SECRET: '   ' }))).toThrow('JWT_SECRET is not set');
  });

  it('accepts a short secret outside production', () => {
    expect(getJwtSecret(config({ JWT_SECRET: 'dev-secret' }))).toBe('dev-secret');
  });

  it('rejects a short secret in production', () => {
    expect(() => getJwtSecret(config({ JWT_SECRET: 'short', NODE_ENV: 'production' }))).toThrow('at least 32');
  });

  it('rejects the .env.example placeholder in production', () => {
    const placeholder = 'change-this-to-a-long-random-string-in-production-min-32-chars';
    expect(() => getJwtSecret(config({ JWT_SECRET: placeholder, NODE_ENV: 'production' }))).toThrow('placeholder');
  });

  it('accepts a long random secret in production', () => {
    const secret = 'k'.repeat(48);
    expect(getJwtSecret(config({ JWT_SECRET: secret, NODE_ENV: 'production' }))).toBe(secret);
  });
});
