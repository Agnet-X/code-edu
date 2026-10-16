import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';

export interface ExecutionRequest {
  language: string;
  code: string;
  stdin?: string;
  timeoutMs?: number;
}

export interface ExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  executionTimeMs: number;
  memoryUsedKb?: number;
  status: 'success' | 'runtime_error' | 'compile_error' | 'timeout' | 'system_error';
}

// ─── Piston API (cloud execution, works on Vercel) ───────────────────────────
const PISTON_API = 'https://emkc.org/api/v2/piston/execute';

// Maps our language keys → Piston language + version
const PISTON_LANG_MAP: Record<string, { language: string; version: string; filename: string }> = {
  python:     { language: 'python',     version: '3.10.0',  filename: 'main.py'  },
  python3:    { language: 'python',     version: '3.10.0',  filename: 'main.py'  },
  javascript: { language: 'javascript', version: '18.15.0', filename: 'main.js'  },
  js:         { language: 'javascript', version: '18.15.0', filename: 'main.js'  },
  typescript: { language: 'typescript', version: '5.0.3',   filename: 'main.ts'  },
  ts:         { language: 'typescript', version: '5.0.3',   filename: 'main.ts'  },
  cpp:        { language: 'c++',        version: '10.2.0',  filename: 'main.cpp' },
  'c++':      { language: 'c++',        version: '10.2.0',  filename: 'main.cpp' },
  php:        { language: 'php',        version: '8.2.3',   filename: 'main.php' },
};

async function executeViaPiston(request: ExecutionRequest): Promise<ExecutionResult> {
  const { language, code, stdin = '', timeoutMs = 5000 } = request;
  const startTime = Date.now();

  const pistonLang = PISTON_LANG_MAP[language.toLowerCase()];
  if (!pistonLang) {
    return {
      stdout: '',
      stderr: `اللغة غير مدعومة: ${language}. اللغات المدعومة: python, javascript, typescript, cpp, php`,
      exitCode: 1,
      executionTimeMs: 0,
      status: 'system_error',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs + 3000); // extra 3s for network

  try {
    const response = await fetch(PISTON_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        language: pistonLang.language,
        version: pistonLang.version,
        files: [{ name: pistonLang.filename, content: code }],
        stdin,
        run_timeout: timeoutMs,
        compile_timeout: 8000,
      }),
    });

    clearTimeout(timer);
    const executionTimeMs = Date.now() - startTime;

    if (!response.ok) {
      const text = await response.text();
      return {
        stdout: '',
        stderr: `خطأ في خدمة التنفيذ (${response.status}): ${text}`,
        exitCode: 1,
        executionTimeMs,
        status: 'system_error',
      };
    }

    const data = await response.json() as {
      run: { stdout: string; stderr: string; code: number | null; signal?: string };
      compile?: { stdout: string; stderr: string; code: number | null };
      message?: string;
    };

    // Handle Piston-level error
    if (data.message) {
      return {
        stdout: '',
        stderr: `خطأ: ${data.message}`,
        exitCode: 1,
        executionTimeMs,
        status: 'system_error',
      };
    }

    // Compilation error (for compiled languages)
    if (data.compile && data.compile.code !== 0 && data.compile.stderr) {
      return {
        stdout: data.compile.stdout || '',
        stderr: `خطأ أثناء الترجمة (Compilation Error):\n${data.compile.stderr}`,
        exitCode: data.compile.code,
        executionTimeMs,
        status: 'compile_error',
      };
    }

    const run = data.run;
    const isTimeout = run.signal === 'SIGKILL' || run.signal === 'SIGTERM';

    if (isTimeout) {
      return {
        stdout: run.stdout || '',
        stderr: 'تجاوز الكود المهلة المحددة للتشغيل (Time Limit Exceeded). تأكد من عدم وجود حلقات لا نهائية.',
        exitCode: 124,
        executionTimeMs,
        status: 'timeout',
      };
    }

    return {
      stdout: run.stdout || '',
      stderr: run.stderr || '',
      exitCode: run.code,
      executionTimeMs,
      status: run.code === 0 ? 'success' : 'runtime_error',
    };
  } catch (err: any) {
    clearTimeout(timer);
    const executionTimeMs = Date.now() - startTime;

    if (err.name === 'AbortError') {
      return {
        stdout: '',
        stderr: 'انتهت مهلة الاتصال بخدمة التنفيذ. حاول مجدداً.',
        exitCode: 1,
        executionTimeMs,
        status: 'timeout',
      };
    }

    return {
      stdout: '',
      stderr: `تعذّر الاتصال بخدمة التنفيذ السحابية: ${err.message}`,
      exitCode: 1,
      executionTimeMs,
      status: 'system_error',
    };
  }
}

// ─── Local execution (dev only, Windows/Linux compatible) ─────────────────────
const MAX_OUTPUT_LENGTH = 64 * 1024;
const IS_WINDOWS = os.platform() === 'win32';

function runSpawn(
  command: string,
  args: string[],
  cwd: string,
  stdin: string,
  timeoutMs: number,
  startTime: number
): Promise<ExecutionResult> {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let isTimeout = false;

    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, PYTHONUNBUFFERED: '1' },
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: IS_WINDOWS,
    });

    const timer = setTimeout(() => {
      isTimeout = true;
      try {
        if (IS_WINDOWS) {
          spawn('taskkill', ['/pid', String(child.pid), '/f', '/t']);
        } else {
          child.kill('SIGKILL');
        }
      } catch {}
    }, timeoutMs);

    if (stdin) { try { child.stdin.write(stdin); child.stdin.end(); } catch {} }
    else        { try { child.stdin.end(); } catch {} }

    child.stdout.on('data', (data) => {
      if (stdout.length < MAX_OUTPUT_LENGTH) stdout += data.toString('utf-8');
    });
    child.stderr.on('data', (data) => {
      if (stderr.length < MAX_OUTPUT_LENGTH) stderr += data.toString('utf-8');
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({
        stdout, stderr: stderr || err.message,
        exitCode: 1,
        executionTimeMs: Date.now() - startTime,
        status: 'system_error',
      });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (isTimeout) {
        resolve({ stdout, stderr: 'Time Limit Exceeded', exitCode: 124, executionTimeMs: Date.now() - startTime, status: 'timeout' });
      } else {
        resolve({ stdout, stderr, exitCode: code, executionTimeMs: Date.now() - startTime, status: code === 0 ? 'success' : 'runtime_error' });
      }
    });
  });
}

async function runWithFallback(candidates: string[], args: string[], cwd: string, stdin: string, timeoutMs: number, startTime: number): Promise<ExecutionResult> {
  for (let i = 0; i < candidates.length; i++) {
    const result = await runSpawn(candidates[i], args, cwd, stdin, timeoutMs, startTime);
    if (result.status !== 'system_error' || i === candidates.length - 1) return result;
    const isNotFound = result.stderr.toLowerCase().includes('enoent') || result.stderr.includes('not found') || result.stderr.includes('تعذّر');
    if (!isNotFound) return result;
  }
  return runSpawn(candidates[candidates.length - 1], args, cwd, stdin, timeoutMs, startTime);
}

async function executeLocally(request: ExecutionRequest): Promise<ExecutionResult> {
  const { language, code, stdin = '', timeoutMs = 5000 } = request;
  const tempId = crypto.randomBytes(6).toString('hex');
  const tempDir = path.join(os.tmpdir(), `code_run_${tempId}`);

  try {
    fs.mkdirSync(tempDir, { recursive: true });
    const startTime = Date.now();
    const lang = language.toLowerCase();

    if (lang === 'python' || lang === 'python3') {
      const fp = path.join(tempDir, 'main.py');
      fs.writeFileSync(fp, code, 'utf-8');
      return await runWithFallback(IS_WINDOWS ? ['python', 'python3'] : ['python3', 'python'], [fp], tempDir, stdin, timeoutMs, startTime);
    }
    if (lang === 'javascript' || lang === 'js') {
      const fp = path.join(tempDir, 'main.cjs');
      fs.writeFileSync(fp, code, 'utf-8');
      return await runSpawn('node', [fp], tempDir, stdin, timeoutMs, startTime);
    }
    if (lang === 'typescript' || lang === 'ts') {
      const fp = path.join(tempDir, 'main.ts');
      fs.writeFileSync(fp, code, 'utf-8');
      const localTsx = path.resolve('node_modules', '.bin', IS_WINDOWS ? 'tsx.cmd' : 'tsx');
      const cmd = fs.existsSync(localTsx) ? localTsx : 'npx';
      const args = cmd === 'npx' ? ['tsx', fp] : [fp];
      return await runSpawn(cmd, args, tempDir, stdin, timeoutMs, startTime);
    }
    if (lang === 'cpp' || lang === 'c++') {
      const src = path.join(tempDir, 'main.cpp');
      const bin = path.join(tempDir, IS_WINDOWS ? 'main.exe' : 'main.out');
      fs.writeFileSync(src, code, 'utf-8');
      const compile = await runWithFallback(['g++', 'clang++'], ['-O2', src, '-o', bin], tempDir, '', 8000, startTime);
      if (compile.exitCode !== 0) return { ...compile, status: 'compile_error', stderr: `خطأ في الترجمة:\n${compile.stderr}` };
      return await runSpawn(bin, [], tempDir, stdin, timeoutMs, Date.now());
    }
    if (lang === 'php') {
      const fp = path.join(tempDir, 'main.php');
      fs.writeFileSync(fp, code, 'utf-8');
      return await runSpawn('php', [fp], tempDir, stdin, timeoutMs, startTime);
    }

    return { stdout: '', stderr: `اللغة غير مدعومة: ${language}`, exitCode: 1, executionTimeMs: 0, status: 'system_error' };
  } catch (err: any) {
    return { stdout: '', stderr: err.message, exitCode: 1, executionTimeMs: 0, status: 'system_error' };
  } finally {
    try { if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
  }
}

// ─── Main entry point ─────────────────────────────────────────────────────────
const IS_PRODUCTION = process.env.NODE_ENV === 'production' || !!process.env.VERCEL;

export async function executeCode(request: ExecutionRequest): Promise<ExecutionResult> {
  // Always use Piston in production (Vercel), local spawn in development
  if (IS_PRODUCTION) {
    return executeViaPiston(request);
  }

  // In dev: try local first, fall back to Piston if local runtime missing
  const local = await executeLocally(request);
  if (local.status === 'system_error' && (local.stderr.includes('ENOENT') || local.stderr.includes('تعذّر'))) {
    console.log('[codeRunner] Local runtime not found, falling back to Piston API...');
    return executeViaPiston(request);
  }
  return local;
}
