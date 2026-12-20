import type { Request } from 'express';

/** Who made the request and from where; stored on each audit row. */
export interface AuditContext {
  /** The signed-in user performing the action, if any. */
  userId?: number;
  ipAddress?: string;
  userAgent?: string;
  url?: string;
}

export function auditContext(req: Request): AuditContext {
  // request.user is set by JwtStrategy (see JwtUser); it is absent on public routes.
  const user = req.user as { userId?: number } | undefined;
  return {
    userId: user?.userId,
    ipAddress: req.ip,
    userAgent: req.get('user-agent'),
    url: req.originalUrl,
  };
}
