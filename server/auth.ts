import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { db, Student } from './db.js';

export const SESSION_COOKIE_NAME = 'edu_session_token';
export const SESSION_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

// Rate limiting store for login endpoints
const loginAttempts: Map<string, { count: number; lockedUntil: number }> = new Map();
const MAX_ATTEMPTS = 6;
const LOCKOUT_PERIOD_MS = 5 * 60 * 1000; // 5 minutes

export function checkRateLimit(ip: string): { allowed: boolean; retryAfterSeconds?: number } {
  const record = loginAttempts.get(ip);
  if (!record) return { allowed: true };

  if (record.lockedUntil > Date.now()) {
    const retryAfterSeconds = Math.ceil((record.lockedUntil - Date.now()) / 1000);
    return { allowed: false, retryAfterSeconds };
  }

  if (record.lockedUntil > 0 && record.lockedUntil <= Date.now()) {
    loginAttempts.delete(ip);
    return { allowed: true };
  }

  return { allowed: true };
}

export function recordFailedAttempt(ip: string) {
  const record = loginAttempts.get(ip) || { count: 0, lockedUntil: 0 };
  record.count += 1;
  if (record.count >= MAX_ATTEMPTS) {
    record.lockedUntil = Date.now() + LOCKOUT_PERIOD_MS;
  }
  loginAttempts.set(ip, record);
}

export function clearFailedAttempts(ip: string) {
  loginAttempts.delete(ip);
}

export interface AuthContext {
  role: 'admin' | 'student';
  userId: string;
  student?: Student;
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || '127.0.0.1';
}

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[SESSION_COOKIE_NAME] || (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null);

  if (!token) {
    return next();
  }

  const session = db.getSession(token);
  if (!session) {
    return next();
  }

  if (session.role === 'admin') {
    req.auth = {
      role: 'admin',
      userId: 'admin',
      sessionId: session.id
    };
    return next();
  }

  if (session.role === 'student') {
    const student = db.getStudentById(session.user_id);
    if (student && student.status === 'active') {
      req.auth = {
        role: 'student',
        userId: student.id,
        student,
        sessionId: session.id
      };
    }
  }

  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.auth) {
    return res.status(401).json({ success: false, error: 'غير مصرح لك بالوصول. يرجى تسجيل الدخول أولاً.' });
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.auth || req.auth.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'عذراً، هذه العملية تتطلب صلاحيات المشرف العام.' });
  }
  next();
}

export function requireStudent(req: Request, res: Response, next: NextFunction) {
  if (!req.auth) {
    return res.status(401).json({ success: false, error: 'عذراً، يرجى تسجيل الدخول أولاً.' });
  }
  // Allow admins to preview student pages and routes
  if (req.auth.role === 'admin') {
    if (!req.auth.student) {
      req.auth.student = {
        id: 'admin_preview',
        student_id: 'ADMIN',
        full_name: 'معاينة المشرف العام',
        phone: '01000000000',
        parent_phone: '01000000000',
        pin_hash: '',
        status: 'active',
        created_at: new Date().toISOString()
      };
    }
    return next();
  }
  if (req.auth.role !== 'student' || !req.auth.student) {
    return res.status(403).json({ success: false, error: 'عذراً، هذا القسم مخصص للطلاب المسجلين فقط.' });
  }
  next();
}

export function setSessionCookie(res: Response, sessionId: string) {
  res.cookie(SESSION_COOKIE_NAME, sessionId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SESSION_MAX_AGE_MS,
    path: '/'
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/'
  });
}
