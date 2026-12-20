import type { ConfigService } from '@nestjs/config';

const MIN_PRODUCTION_LENGTH = 32;
/** The value shipped in .env.example; it is public, so it must never sign production tokens. */
const PLACEHOLDER_PREFIX = 'change-this';

/**
 * The secret that signs and verifies access tokens. There is deliberately no built-in
 * fallback: a default would be public, and anyone could forge a super-admin token with it.
 * The API refuses to start when the secret is missing, and in production also when it is
 * short or still the example placeholder.
 */
export function getJwtSecret(config: ConfigService): string {
  const secret = config.get<string>('JWT_SECRET')?.trim();
  if (!secret) {
    throw new Error('JWT_SECRET is not set. Set it in .env to a long random string (see .env.example).');
  }
  if (config.get<string>('NODE_ENV') === 'production') {
    if (secret.length < MIN_PRODUCTION_LENGTH) {
      throw new Error(`JWT_SECRET must be at least ${MIN_PRODUCTION_LENGTH} characters in production.`);
    }
    if (secret.startsWith(PLACEHOLDER_PREFIX)) {
      throw new Error('JWT_SECRET is still the example placeholder. Set a unique random value in production.');
    }
  }
  return secret;
}
