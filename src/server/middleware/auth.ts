import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { UserPublicProfile, UserRole } from '../../shared/types.js';
import { env } from '../config/env.js';
import { toPublicUser, userRepository } from '../repositories/userRepository.js';

export const SESSION_COOKIE_NAME = 'offertrust_session';

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  authUser?: UserPublicProfile;
}

export function signSessionToken(user: UserPublicProfile): string {
  const payload: AuthTokenPayload = {
    sub: user.id,
    role: user.role,
    email: user.email,
  };
  return jwt.sign(payload, env.jwtSecret, { expiresIn: '24h' });
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '');
  const isHttps = req.secure || forwardedProto.split(',')[0].trim() === 'https';
  const maxAgeMs = 24 * 60 * 60 * 1000;

  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${Math.floor(maxAgeMs / 1000)}; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
      maxAge: maxAgeMs,
    });
  }
}

export function clearSessionCookie(req: Request, res: Response): void {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '');
  const isHttps = req.secure || forwardedProto.split(',')[0].trim() === 'https';

  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    });
  }
}

export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  const customHeader = req.headers['x-requested-with'];
  if (customHeader === 'XMLHttpRequest') {
    next();
    return;
  }

  const origin = req.headers.origin;
  const hostHeader = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin && hostHeader) {
    try {
      const originHost = new URL(origin).host;
      const expectedHost = String(hostHeader).split(',')[0].trim();
      if (originHost === expectedHost) {
        next();
        return;
      }
    } catch {
      // fall through to reject
    }
  }

  res.status(403).json({
    error: 'Forbidden: Missing CSRF verification header or matching origin.',
  });
}

export function attachAuthIfPresent(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const token = cookieToken || bearerToken;

  if (!token) {
    next();
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret) as AuthTokenPayload;
    const user = userRepository.findById(decoded.sub);
    if (user) {
      req.authUser = toPublicUser(user);
    }
  } catch {
    // invalid or expired token -> remain unauthenticated
  }
  next();
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
      return;
    }
    next();
  };
}
