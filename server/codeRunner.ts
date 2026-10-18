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

import https from 'https';

// ─── Judge0 CE (cloud execution, open & free, works on Vercel) ───────────────
const JUDGE0_LANG_MAP: Record<string, number> = {
  python:     92,  // Python 3.11.2
  python3:    92,
  py:         92,
  javascript: 93,  // Node.js 18.15.0
  js:         93,
  node:       93,
  typescript: 94,  // TypeScript 5.0.3
  ts:         94,
  cpp:        105, // C++ (GCC 14.1.0)
  'c++':      105,
  c:          103, // C (GCC 14.1.0)
  php:        98,  // PHP 8.3.11
  java:       91,  // Java (JDK 17.0.6)
  csharp:     51,  // C# (Mono 6.6.0)
  'c#':       51,
  cs:         51,
  rust:       108, // Rust 1.85.0
  go:         107, // Go 1.23.5
};

async function executeViaJudge0(request: ExecutionRequest): Promise<ExecutionResult> {
  const { language, code, stdin = '', timeoutMs = 5000 } = request;
  const startTime = Date.now();
  const langKey = language.toLowerCase();
  const languageId = JUDGE0_LANG_MAP[langKey];

  if (!languageId) {
    return {
      stdout: '',
      stderr: `اللغة غير مدعومة: ${language}. اللغات المدعومة: Python, JavaScript, TypeScript, C++, PHP, Java, C, Rust, Go`,
      exitCode: 1,
      executionTimeMs: 0,
      status: 'system_error',
    };
  }

  const cpuTimeLimit = Math.max(2, Math.ceil(timeoutMs / 1000));

  return new Promise((resolve) => {
    let finished = false;
    const finish = (res: ExecutionResult) => {
      if (!finished) {
        finished = true;
        resolve(res);
      }
    };

    const postData = JSON.stringify({
      language_id: languageId,
      source_code: code,
      stdin: stdin || '',
      cpu_time_limit: cpuTimeLimit,
    });

    const endpoint = process.env.JUDGE0_API_URL || 'https://ce.judge0.com/submissions?base64_encoded=false&wait=true';
    const targetUrl = new URL(endpoint);

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Content-Length': String(Buffer.byteLength(postData)),
    };

    if (process.env.JUDGE0_API_KEY) {
      headers['X-RapidAPI-Key'] = process.env.JUDGE0_API_KEY;
    }

    const req = https.request(targetUrl, {
      method: 'POST',
      headers,
      family: 4,
      timeout: timeoutMs + 5000,
    }, (res) => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => {
        const executionTimeMs = Date.now() - startTime;
        if (res.statusCode && res.statusCode >= 400) {
          return finish({
            stdout: '',
            stderr: `خطأ في خدمة التنفيذ (${res.statusCode}): ${body}`,
            exitCode: 1,
            executionTimeMs,
            status: 'system_error',
          });
        }

        try {
          const data = JSON.parse(body);
          const statusId = data.status?.id;

          // 6 = Compilation Error
          if (statusId === 6) {
            return finish({
              stdout: data.stdout || '',
              stderr: `خطأ أثناء الترجمة (Compilation Error):\n${data.compile_output || data.stderr || ''}`,
              exitCode: 1,
              executionTimeMs,
              memoryUsedKb: data.memory,
              status: 'compile_error',
            });
          }

          // 5 = Time Limit Exceeded
          if (statusId === 5) {
            return finish({
              stdout: data.stdout || '',
              stderr: 'تجاوز الكود المهلة المحددة للتشغيل (Time Limit Exceeded). تأكد من عدم وجود حلقات لا نهائية.',
              exitCode: 124,
              executionTimeMs,
              memoryUsedKb: data.memory,
              status: 'timeout',
            });
          }

          // 3 = Accepted (Success)
          if (statusId === 3) {
            return finish({
              stdout: data.stdout || '',
              stderr: data.stderr || '',
              exitCode: 0,
              executionTimeMs,
              memoryUsedKb: data.memory,
              status: 'success',
            });
          }

          // Runtime errors (11 NZEC, 7 SIGSEGV, 8 SIGXFSZ, etc.)
          return finish({
            stdout: data.stdout || '',
            stderr: data.stderr || data.message || (data.status?.description ? `خطأ أثناء التشغيل: ${data.status.description}` : 'Runtime Error'),
            exitCode: 1,
            executionTimeMs,
            memoryUsedKb: data.memory,
            status: 'runtime_error',
          });
        } catch (e: any) {
          return finish({
            stdout: '',
            stderr: `خطأ في معالجة استجابة خدمة التنفيذ: ${e.message}`,
            exitCode: 1,
            executionTimeMs,
            status: 'system_error',
          });
        }
      });
    });

    req.on('timeout', () => {
      req.destroy();
      finish({
        stdout: '',
        stderr: 'انتهت مهلة الاتصال بخدمة التنفيذ (Timeout). حاول مجدداً.',
        exitCode: 124,
        executionTimeMs: Date.now() - startTime,
        status: 'timeout',
      });
    });

    req.on('error', (err) => {
      finish({
        stdout: '',
        stderr: `تعذّر الاتصال بخدمة التنفيذ: ${err.message}`,
        exitCode: 1,
        executionTimeMs: Date.now() - startTime,
        status: 'system_error',
      });
    });

    req.write(postData);
    req.end();
  });
}

// ─── Piston API (secondary cloud execution / self-hosted fallback) ───────────
const PISTON_API = process.env.PISTON_API_URL || 'https://emkc.org/api/v2/piston/execute';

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
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (process.env.PISTON_API_KEY) {
      headers['Authorization'] = process.env.PISTON_API_KEY;
    }

    const response = await fetch(PISTON_API, {
      method: 'POST',
      headers,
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
  const cleanRequest: ExecutionRequest = {
    ...request,
    stdin: typeof request.stdin === 'string' ? request.stdin : ''
  };

  // Determine execution strategy:
  //   1. Local  → if runtime available (dev only)
  //   2. Piston → fast, free, no-key-required cloud API
  //   3. Judge0 → fallback (requires API key for reliable usage)

  if (IS_PRODUCTION) {
    // Production: Piston first, then Judge0
    console.log('[codeRunner] Production mode → trying Piston API...');
    const pistonResult = await executeViaPiston(cleanRequest);
    if (pistonResult.status !== 'system_error') return pistonResult;

    console.log('[codeRunner] Piston failed, falling back to Judge0...');
    return executeViaJudge0(cleanRequest);
  }

  // Development: try local execution first
  const local = await executeLocally(cleanRequest);
  const localRuntimeMissing =
    local.status === 'system_error' &&
    (local.stderr.includes('ENOENT') ||
      local.stderr.includes('not found') ||
      local.stderr.includes('is not recognized') ||
      local.stderr.includes('تعذّر'));

  if (!localRuntimeMissing) return local;

  // Local runtime missing → try Piston
  console.log('[codeRunner] Local runtime not found, trying Piston API...');
  const pistonResult = await executeViaPiston(cleanRequest);
  if (pistonResult.status !== 'system_error') return pistonResult;

  // Last resort: Judge0
  console.log('[codeRunner] Piston failed, falling back to Judge0...');
  return executeViaJudge0(cleanRequest);
}

