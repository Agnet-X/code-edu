import express from 'express';
import cookieParser from 'cookie-parser';
import { authMiddleware } from '../server/auth.ts';
import { authRouter } from '../server/routes/authRoutes.ts';
import { studentRouter } from '../server/routes/studentRoutes.ts';
import { adminRouter } from '../server/routes/adminRoutes.ts';
import { codeRouter } from '../server/routes/codeRoutes.ts';
import { fileRouter } from '../server/routes/fileRoutes.ts';

import { db } from '../server/db.ts';

const app = express();

let cloudInitialized = false;
let cloudInitPromise: Promise<void> | null = null;

async function ensureCloudInit() {
  if (cloudInitialized) return;
  if (!cloudInitPromise) {
    cloudInitPromise = db.initFromCloud().then(() => {
      cloudInitialized = true;
    }).catch(err => {
      console.warn('[Vercel] Cloud init notice:', err);
      cloudInitialized = true;
    });
  }
  return cloudInitPromise;
}

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());
app.use(async (_req, _res, next) => {
  await ensureCloudInit();
  next();
});
app.use(authMiddleware);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString(), env: 'vercel-serverless' });
});
app.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString(), env: 'vercel-serverless' });
});

// Support both with /api and without /api prefix
app.use('/api/auth', authRouter);
app.use('/auth', authRouter);

app.use('/api/student', studentRouter);
app.use('/student', studentRouter);

app.use('/api/admin', adminRouter);
app.use('/admin', adminRouter);

app.use('/api/code', codeRouter);
app.use('/code', codeRouter);

app.use('/api/files', fileRouter);
app.use('/files', fileRouter);

export default app;
