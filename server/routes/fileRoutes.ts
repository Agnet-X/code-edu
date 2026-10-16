import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { db, UPLOADS_DIR } from '../db.ts';
import { requireAuth, requireAdmin, getClientIp } from '../auth.ts';

export const fileRouter = Router();

try {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
} catch (e) {
  console.warn('Upload directory notice:', e);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = crypto.randomBytes(12).toString('hex') + ext;
    cb(null, safeName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB max
  fileFilter: (req, file, cb) => {
    const allowedExtensions = [
      '.pdf',
      '.pptx',
      '.ppt',
      '.docx',
      '.doc',
      '.xlsx',
      '.xls',
      '.png',
      '.jpg',
      '.jpeg',
      '.webp',
      '.gif',
      '.svg',
      '.zip',
      '.rar',
      '.7z',
      '.py',
      '.cpp',
      '.js',
      '.ts',
      '.html',
      '.css',
      '.txt',
      '.mp4',
      '.webm',
      '.mov',
      '.mkv'
    ];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExtensions.includes(ext) || file.mimetype.startsWith('video/') || file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('نوع الملف غير مدعوم'));
    }
  }
});

// Upload endpoint
fileRouter.post('/upload', requireAuth, upload.single('file'), (req: Request, res: Response) => {
  if (!req.file) {
    return res.status(400).json({ success: false, error: 'لم يتم إرفاق أي ملف' });
  }

  let file_base64: string | undefined;
  try {
    // If file is under 1MB, persist base64 to ensure permanence across cloud container sleep
    if (req.file.size <= 1024 * 1024) {
      file_base64 = fs.readFileSync(req.file.path).toString('base64');
    }
  } catch (err) {
    console.warn('Could not read uploaded file base64:', err);
  }

  const newFile = db.addUploadedFile({
    filename: req.file.filename,
    original_name: req.file.originalname,
    mime_type: req.file.mimetype,
    size: req.file.size,
    uploaded_by: req.auth!.role === 'admin' ? 'المشرف العام' : (req.auth!.student?.full_name || 'طالب'),
    file_base64
  });

  db.addAuditLog({
    actor_type: req.auth!.role,
    actor_id: req.auth!.userId,
    actor_name: req.auth!.role === 'admin' ? 'المشرف العام' : (req.auth!.student?.full_name || 'طالب'),
    action: 'FILE_UPLOADED',
    details: `رفع ملف جديد: ${req.file.originalname} (${Math.round(req.file.size / 1024)} KB)`,
    ip_address: getClientIp(req)
  });

  res.json({
    success: true,
    data: {
      ...newFile,
      url: `/api/files/download/${newFile.filename}`
    }
  });
});

// Download / View File
fileRouter.get('/download/:filename', (req: Request, res: Response) => {
  const { filename } = req.params;
  const safeFilename = path.basename(filename);
  const filePath = path.resolve(UPLOADS_DIR, safeFilename);

  if (!fs.existsSync(filePath)) {
    // Attempt auto-restore from Firestore base64 if container restarted
    const fileMeta = db.getUploadedFiles().find(f => f.filename === safeFilename);
    if (fileMeta && fileMeta.file_base64) {
      try {
        fs.writeFileSync(filePath, Buffer.from(fileMeta.file_base64, 'base64'));
        return res.sendFile(filePath);
      } catch (e) {
        console.error('Failed to auto-restore file from base64:', e);
      }
    }
    return res.status(404).json({ success: false, error: 'الملف غير موجود' });
  }

  res.sendFile(filePath);
});

// Admin Files List
fileRouter.get('/', requireAdmin, (req: Request, res: Response) => {
  const files = db.getUploadedFiles().map(f => ({
    ...f,
    url: `/api/files/download/${f.filename}`
  }));
  res.json({ success: true, data: files });
});

// Admin Delete File
fileRouter.delete('/:id', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const deleted = db.deleteUploadedFile(id);
  if (!deleted) {
    return res.status(404).json({ success: false, error: 'الملف غير موجود' });
  }
  res.json({ success: true, message: 'تم حذف الملف بنجاح' });
});

// Admin Bulk Delete Files
fileRouter.post('/bulk-delete', requireAdmin, (req: Request, res: Response) => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ success: false, error: 'يرجى تحديد الملفات المراد حذفها' });
  }

  let deletedCount = 0;
  for (const id of ids) {
    if (db.deleteUploadedFile(id)) {
      deletedCount++;
    }
  }

  res.json({
    success: true,
    deleted_count: deletedCount,
    message: `تم حذف ${deletedCount} ملف بنجاح`
  });
});
