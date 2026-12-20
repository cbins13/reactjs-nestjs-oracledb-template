import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

const MAX_USERNAME_LENGTH = 255;

/**
 * Rate limits credential-guessing routes per account, not per client address.
 *
 * Sign-in requests are made by the Next.js server on behalf of every browser, so the backend
 * sees one IP for all users; a per-IP limit would lock everyone out after a few mistakes.
 * Login is therefore keyed on the username being tried, and authenticated routes (password
 * change) on the signed-in user. The address is only a last resort for malformed requests.
 *
 * Counters live in this process's memory: they reset on restart and are not shared between
 * instances. Use a shared store (for example Redis) before running several API instances.
 */
@Injectable()
export class AuthThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    if (typeof req.user?.userId === 'number') return `user:${req.user.userId}`;
    const username: unknown = req.body?.username;
    if (typeof username === 'string' && username.trim()) {
      return `login:${username.trim().toLowerCase().slice(0, MAX_USERNAME_LENGTH)}`;
    }
    return `ip:${req.ip}`;
  }
}
