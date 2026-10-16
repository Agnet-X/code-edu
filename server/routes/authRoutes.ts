import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../db.ts';
import {
  checkRateLimit,
  recordFailedAttempt,
  clearFailedAttempts,
  getClientIp,
  setSessionCookie,
  clearSessionCookie,
  SESSION_MAX_AGE_MS
} from '../auth.ts';

export const authRouter = Router();

// Get public platform settings and branding
authRouter.get('/settings', (req: Request, res: Response) => {
  const settings = db.getSettings();
  res.json({ success: true, data: settings });
});

// Current user profile & session
authRouter.get('/me', (req: Request, res: Response) => {
  if (!req.auth) {
    return res.json({ success: true, data: { authenticated: false, role: null } });
  }

  if (req.auth.role === 'admin') {
    return res.json({
      success: true,
      data: {
        authenticated: true,
        role: 'admin',
        user: {
          id: 'admin',
          full_name: db.getSettings().instructor_name || 'المشرف العام',
          email: db.getSettings().contact_email
        }
      }
    });
  }

  if (req.auth.role === 'student' && req.auth.student) {
    const { pin_hash, ...safeStudent } = req.auth.student;
    return res.json({
      success: true,
      data: {
        authenticated: true,
        role: 'student',
        user: safeStudent
      }
    });
  }

  res.json({ success: true, data: { authenticated: false, role: null } });
});

// Verify unified access code (Admin secret code or Student access code)
const GateSchema = z.object({
  access_code: z.string().min(1, 'يرجى إدخال رمز الدخول')
});

authRouter.post('/student-gate', (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const rateLimit = checkRateLimit(ip);
  if (!rateLimit.allowed) {
    return res.status(429).json({
      success: false,
      error: `تم تجاوز عدد المحاولات المسموح بها. يرجى المحاولة بعد ${rateLimit.retryAfterSeconds} ثانية.`
    });
  }

  const parsed = GateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, error: parsed.error.issues[0]?.message });
  }

  const inputCode = parsed.data.access_code.trim();
  const security = db.getSecurity();

  // 1. Check if the code is the Admin Master Code
  const isAdminValid = bcrypt.compareSync(inputCode, security.admin_code_hash);
  if (isAdminValid) {
    clearFailedAttempts(ip);

    // Create admin session immediately
    const session = db.createSession({
      user_id: 'admin',
      role: 'admin',
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + SESSION_MAX_AGE_MS).toISOString(),
      ip,
      user_agent: req.headers['user-agent'] || 'unknown'
    });

    db.addAuditLog({
      actor_type: 'admin',
      actor_id: 'admin',
      actor_name: db.getSettings().instructor_name || 'المشرف العام',
      action: 'ADMIN_LOGIN_SUCCESS',
      details: 'تسجيل دخول فوري للمشرف عبر رمز الدخول الرئيسي',
      ip_address: ip
    });

    setSessionCookie(res, session.id);

    return res.json({
      success: true,
      role: 'admin',
      message: 'تم تسجيل دخول المشرف العام بنجاح',
      data: {
        role: 'admin',
        token: session.id,
        user: {
          id: 'admin',
          full_name: db.getSettings().instructor_name,
          email: db.getSettings().contact_email
        }
      }
    });
  }

  // 2. Check if the code is the Student Shared Code
  const isStudentGateValid = bcrypt.compareSync(inputCode, security.student_code_hash);
  if (isStudentGateValid) {
    clearFailedAttempts(ip);
    return res.json({
      success: true,
      role: 'student_gate',
      message: 'رمز دخول الطلاب صحيح',
      data: { passed: true, role: 'student_gate' }
    });
  }

  // 3. Invalid code
  recordFailedAttempt(ip);
  db.addAuditLog({
    actor_type: 'system',
    actor_id: 'guest',
    actor_name: 'زائر',
    action: 'FAILED_ACCESS_CODE',
    details: `محاولة إدخال رمز دخول غير صحيح من العنوان: ${ip}`,
    ip_address: ip
  });

  return res.status(401).json({ success: false, error: 'رمز الدخول المدخل غير صحيح' });
});

// Admin Dedicated Login
authRouter.post('/admin-login', (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const rateLimit = checkRateLimit(ip);
  if (!rateLimit.allowed) {
    return res.status(429).json({
      success: false,
      error: `تم تجاوز عدد المحاولات المسموح بها. يرجى المحاولة بعد ${rateLimit.retryAfterSeconds} ثانية.`
    });
  }

  const { admin_code } = req.body || {};
  if (!admin_code) {
    return res.status(400).json({ success: false, error: 'يرجى إدخال الرمز السري للمشرف' });
  }

  const security = db.getSecurity();
  const isAdminValid = bcrypt.compareSync(admin_code.trim(), security.admin_code_hash);
  if (isAdminValid) {
    clearFailedAttempts(ip);
    const session = db.createSession({
      user_id: 'admin',
      role: 'admin',
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + SESSION_MAX_AGE_MS).toISOString(),
      ip,
      user_agent: req.headers['user-agent'] || 'unknown'
    });

    setSessionCookie(res, session.id);

    return res.json({
      success: true,
      role: 'admin',
      token: session.id,
      message: 'تم تسجيل دخول المشرف العام بنجاح',
      data: {
        role: 'admin',
        token: session.id,
        user: {
          id: 'admin',
          full_name: db.getSettings().instructor_name || 'المشرف العام',
          email: db.getSettings().contact_email
        }
      }
    });
  }

  recordFailedAttempt(ip);
  return res.status(401).json({ success: false, error: 'الرمز السري للمشرف غير صحيح' });
});

// Student Login (using Phone or Student ID + Individual PIN)
const StudentLoginSchema = z.object({
  identifier: z.string().min(3, 'يرجى إدخال رقم الهاتف أو الرقم التعريفي للطالب'),
  pin: z.string().min(4, 'كلمة المرور / الرمز السري يجب ألا يقل عن 4 خانات'),
  access_code: z.string().optional()
});

authRouter.post('/student-login', (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const rateLimit = checkRateLimit(ip);
  if (!rateLimit.allowed) {
    return res.status(429).json({
      success: false,
      error: `تم قفل محاولات الدخول مؤقتاً. يرجى الانتظار ${rateLimit.retryAfterSeconds} ثانية.`
    });
  }

  const parsed = StudentLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, error: parsed.error.issues[0]?.message });
  }

  const { identifier, pin, access_code } = parsed.data;

  // If shared access code is provided, verify it first
  if (access_code) {
    const security = db.getSecurity();
    const isValidGate = bcrypt.compareSync(access_code.trim(), security.student_code_hash);
    if (!isValidGate) {
      recordFailedAttempt(ip);
      return res.status(401).json({ success: false, error: 'رمز الدخول العام للطلاب غير صحيح' });
    }
  }

  const cleanId = identifier.trim();
  const student = db.getStudentByPhone(cleanId) || db.getStudentByStudentId(cleanId);

  if (!student) {
    recordFailedAttempt(ip);
    return res.status(404).json({
      success: false,
      error: 'لم يتم العثور على حساب طالب بهذه البيانات. يمكنك التسجيل كطالب جديد أولاً.'
    });
  }

  if (student.status === 'suspended' || student.status === 'inactive') {
    return res.status(403).json({
      success: false,
      error: 'حساب الطالب معطل أو موقوف مؤقتاً. يرجى مراجعة إدارة المنصة.'
    });
  }

  const isPinValid = bcrypt.compareSync(pin.trim(), student.pin_hash);
  if (!isPinValid) {
    recordFailedAttempt(ip);
    db.addAuditLog({
      actor_type: 'student',
      actor_id: student.id,
      actor_name: student.full_name,
      action: 'FAILED_LOGIN_PIN',
      details: `فشل التحقق من كلمة المرور للطالب (${student.student_id})`,
      ip_address: ip
    });
    return res.status(401).json({ success: false, error: 'كلمة المرور / الرمز السري غير صحيح' });
  }

  clearFailedAttempts(ip);

  // Create session
  const session = db.createSession({
    user_id: student.id,
    role: 'student',
    created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + SESSION_MAX_AGE_MS).toISOString(),
    ip,
    user_agent: req.headers['user-agent'] || 'unknown'
  });

  db.updateStudent(student.id, { last_login_at: new Date().toISOString() });

  db.addAuditLog({
    actor_type: 'student',
    actor_id: student.id,
    actor_name: student.full_name,
    action: 'STUDENT_LOGIN_SUCCESS',
    details: `تسجيل دخول ناجح للطالب (${student.student_id})`,
    ip_address: ip
  });

  setSessionCookie(res, session.id);

  const { pin_hash, ...safeStudent } = student;
  res.json({
    success: true,
    message: `مرحباً بك مجدداً يا ${student.full_name}`,
    data: {
      token: session.id,
      role: 'student',
      user: safeStudent
    }
  });
});

// Student Registration
const StudentRegisterSchema = z.object({
  access_code: z.string().min(1, 'يرجى إدخال رمز الدخول المشترك للطلاب'),
  full_name: z.string().min(3, 'يرجى كتابة الاسم الثلاثي للطالب بالكامل'),
  phone: z.string().min(8, 'رقم هاتف الطالب غير صحيح'),
  parent_phone: z.string().min(8, 'رقم هاتف ولي الأمر غير صحيح'),
  email: z.string().email('البريد الإلكتروني غير صحيح').optional().or(z.literal('')),
  pin: z.string().min(4, 'يرجى اختيار كلمة مرور / رمز سري لا يقل عن 4 خانات'),
  avatar: z.string().optional(),
  agree_terms: z.boolean().refine(val => val === true, 'يجب الموافقة على سياسة الخصوصية وشروط الاستخدام')
});

authRouter.post('/student-register', (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const settings = db.getSettings();

  if (!settings.allow_registrations) {
    return res.status(403).json({ success: false, error: 'التسجيل مغلق حالياً بقرار من إدارة المنصة' });
  }

  const parsed = StudentRegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, error: parsed.error.issues[0]?.message });
  }

  const { access_code, full_name, phone, parent_phone, email, pin, avatar } = parsed.data;

  // Validate student access code
  const security = db.getSecurity();
  const isValidGate = bcrypt.compareSync(access_code.trim(), security.student_code_hash);
  if (!isValidGate) {
    recordFailedAttempt(ip);
    return res.status(401).json({ success: false, error: 'رمز الدخول المشترك للطلاب غير صحيح' });
  }

  // Check existing phone
  const existingPhone = db.getStudentByPhone(phone.trim());
  if (existingPhone) {
    return res.status(400).json({
      success: false,
      error: 'رقم هاتف الطالب مسجل مسبقاً في المنصة. يرجى تسجيل الدخول مباشرة.'
    });
  }

  // Generate unique Student ID: STD-2026-XXX
  const currentCount = db.getStudents().length + 1;
  const studentId = `STD-2026-${String(currentCount).padStart(3, '0')}`;

  const pinHash = bcrypt.hashSync(pin.trim(), 10);

  const newStudent = db.createStudent({
    student_id: studentId,
    full_name: full_name.trim(),
    phone: phone.trim(),
    parent_phone: parent_phone.trim(),
    email: email ? email.trim() : undefined,
    avatar: avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(studentId)}`,
    pin_hash: pinHash,
    status: 'active',
    last_login_at: new Date().toISOString()
  });

  // Create session
  const session = db.createSession({
    user_id: newStudent.id,
    role: 'student',
    created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + SESSION_MAX_AGE_MS).toISOString(),
    ip,
    user_agent: req.headers['user-agent'] || 'unknown'
  });

  db.addAuditLog({
    actor_type: 'student',
    actor_id: newStudent.id,
    actor_name: newStudent.full_name,
    action: 'STUDENT_REGISTERED',
    details: `تسجيل طالب جديد بنجاح (${studentId}) برقم هاتف ${phone}`,
    ip_address: ip
  });

  setSessionCookie(res, session.id);

  const { pin_hash, ...safeStudent } = newStudent;
  res.status(201).json({
    success: true,
    message: `تم إنشاء حسابك بنجاح! رقمك التعريفي هو ${studentId}`,
    data: {
      token: session.id,
      role: 'student',
      user: safeStudent
    }
  });
});

// Admin Login
const AdminLoginSchema = z.object({
  admin_code: z.string().min(1, 'يرجى إدخال الرمز السري للإدارة')
});

authRouter.post('/admin-login', (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const rateLimit = checkRateLimit(ip);
  if (!rateLimit.allowed) {
    return res.status(429).json({
      success: false,
      error: `تم قفل محاولات الدخول الإدارية مؤقتاً. يرجى المحاولة بعد ${rateLimit.retryAfterSeconds} ثانية.`
    });
  }

  const parsed = AdminLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, error: parsed.error.issues[0]?.message });
  }

  const { admin_code } = parsed.data;
  const security = db.getSecurity();
  const isValid = bcrypt.compareSync(admin_code.trim(), security.admin_code_hash);

  if (!isValid) {
    recordFailedAttempt(ip);
    db.addAuditLog({
      actor_type: 'system',
      actor_id: 'admin',
      actor_name: 'محاولة إدارية',
      action: 'FAILED_ADMIN_LOGIN',
      details: `محاولة دخول إدارية فاشلة بكلمة مرور خاطئة من العنوان: ${ip}`,
      ip_address: ip
    });
    return res.status(401).json({ success: false, error: 'الرمز السري لإدارة المنصة غير صحيح' });
  }

  clearFailedAttempts(ip);

  // Create admin session
  const session = db.createSession({
    user_id: 'admin',
    role: 'admin',
    created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + SESSION_MAX_AGE_MS).toISOString(),
    ip,
    user_agent: req.headers['user-agent'] || 'unknown'
  });

  db.addAuditLog({
    actor_type: 'admin',
    actor_id: 'admin',
    actor_name: db.getSettings().instructor_name || 'المشرف العام',
    action: 'ADMIN_LOGIN_SUCCESS',
    details: 'تسجيل دخول ناجح إلى لوحة التحكم الإدارية',
    ip_address: ip
  });

  setSessionCookie(res, session.id);

  res.json({
    success: true,
    message: 'تم تسجيل الدخول الإداري بنجاح',
    data: {
      token: session.id,
      role: 'admin',
      user: {
        id: 'admin',
        full_name: db.getSettings().instructor_name,
        email: db.getSettings().contact_email
      }
    }
  });
});

// Logout
authRouter.post('/logout', (req: Request, res: Response) => {
  if (req.auth) {
    db.deleteSession(req.auth.sessionId);
    db.addAuditLog({
      actor_type: req.auth.role,
      actor_id: req.auth.userId,
      actor_name: req.auth.role === 'admin' ? 'المشرف العام' : (req.auth.student?.full_name || 'طالب'),
      action: 'USER_LOGOUT',
      details: 'تسجيل الخروج من الجلسة',
      ip_address: getClientIp(req)
    });
  }

  clearSessionCookie(res);
  res.json({ success: true, message: 'تم تسجيل الخروج بنجاح' });
});
