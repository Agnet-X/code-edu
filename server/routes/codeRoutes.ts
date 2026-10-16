import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { executeCode } from '../codeRunner.ts';
import { requireAuth, getClientIp } from '../auth.ts';
import { db } from '../db.ts';

export const codeRouter = Router();

const ExecuteCodeSchema = z.object({
  language: z.string().min(1, 'اللغة مطلوبة'),
  code: z.string().min(1, 'الكود البرمجي فارغ'),
  stdin: z.string().optional().default(''),
  timeoutMs: z.number().optional().default(5000)
});

// Execute code in isolated sandbox
codeRouter.post('/execute', requireAuth, async (req: Request, res: Response) => {
  const parsed = ExecuteCodeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, error: parsed.error.issues[0]?.message });
  }

  const { language, code, stdin, timeoutMs } = parsed.data;

  // Sanitize timeout (max 7000ms)
  const safeTimeout = Math.min(Math.max(timeoutMs, 1000), 7000);

  const result = await executeCode({
    language: language.toLowerCase(),
    code,
    stdin,
    timeoutMs: safeTimeout
  });

  if (req.auth) {
    db.addAuditLog({
      actor_type: req.auth.role,
      actor_id: req.auth.userId,
      actor_name: req.auth.role === 'admin' ? 'المشرف' : (req.auth.student?.full_name || 'طالب'),
      action: 'CODE_EXECUTED',
      details: `تنفيذ كود بلغة (${language}) - النتيجة: ${result.status} (${result.executionTimeMs}ms)`,
      ip_address: getClientIp(req)
    });
  }

  res.json({
    success: true,
    data: result
  });
});
