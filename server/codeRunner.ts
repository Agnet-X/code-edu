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

const MAX_OUTPUT_LENGTH = 64 * 1024; // 64KB output limit
const DEFAULT_TIMEOUT_MS = 5000;
const IS_WINDOWS = os.platform() === 'win32';

export async function executeCode(request: ExecutionRequest): Promise<ExecutionResult> {
  const { language, code, stdin = '', timeoutMs = DEFAULT_TIMEOUT_MS } = request;
  const tempId = crypto.randomBytes(6).toString('hex');
  const tempDir = path.join(os.tmpdir(), `code_run_${tempId}`);

  try {
    fs.mkdirSync(tempDir, { recursive: true });
    const startTime = Date.now();

    if (language === 'python' || language === 'python3') {
      return await runPython(code, stdin, timeoutMs, tempDir, startTime);
    } else if (language === 'javascript' || language === 'js') {
      return await runJavaScript(code, stdin, timeoutMs, tempDir, startTime);
    } else if (language === 'typescript' || language === 'ts') {
      return await runTypeScript(code, stdin, timeoutMs, tempDir, startTime);
    } else if (language === 'cpp' || language === 'c++') {
      return await runCpp(code, stdin, timeoutMs, tempDir, startTime);
    } else if (language === 'php') {
      return await runPhp(code, stdin, timeoutMs, tempDir, startTime);
    } else {
      return {
        stdout: '',
        stderr: `اللغة غير مدعومة حالياً: ${language}. اللغات المدعومة: python, javascript, typescript, cpp, php`,
        exitCode: 1,
        executionTimeMs: 0,
        status: 'system_error'
      };
    }
  } catch (err: any) {
    return {
      stdout: '',
      stderr: `خطأ في بيئة التشغيل: ${err.message || String(err)}`,
      exitCode: 1,
      executionTimeMs: 0,
      status: 'system_error'
    };
  } finally {
    try {
      if (fs.existsSync(tempDir)) {
        fs.rmSync(tempDir, { recursive: true, force: true });
      }
    } catch {
      // ignore cleanup errors
    }
  }
}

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
      env: { ...process.env, PYTHONUNBUFFERED: '1', NODE_OPTIONS: '--max-old-space-size=128' },
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: IS_WINDOWS // on Windows, use shell to resolve commands from PATH
    });

    const timer = setTimeout(() => {
      isTimeout = true;
      try {
        // On Windows, SIGKILL is not available; use taskkill to force-terminate the process tree
        if (IS_WINDOWS) {
          spawn('taskkill', ['/pid', String(child.pid), '/f', '/t']);
        } else {
          child.kill('SIGKILL');
        }
      } catch {}
    }, timeoutMs);

    if (stdin) {
      try {
        child.stdin.write(stdin);
        child.stdin.end();
      } catch {}
    } else {
      try {
        child.stdin.end();
      } catch {}
    }

    child.stdout.on('data', (data) => {
      if (stdout.length < MAX_OUTPUT_LENGTH) {
        stdout += data.toString('utf-8');
      } else if (!stdout.endsWith('\n[تم تقليص المخرجات لتجاوز الحد الأقصى]')) {
        stdout += '\n[تم تقليص المخرجات لتجاوز الحد الأقصى]';
      }
    });

    child.stderr.on('data', (data) => {
      if (stderr.length < MAX_OUTPUT_LENGTH) {
        stderr += data.toString('utf-8');
      }
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      const executionTimeMs = Date.now() - startTime;

      // Provide a helpful error message when the command is not found
      const isNotFound =
        (err as any).code === 'ENOENT' ||
        err.message.toLowerCase().includes('enoent') ||
        err.message.toLowerCase().includes('not found');

      let friendlyMsg = stderr || err.message;
      if (isNotFound) {
        friendlyMsg = `تعذّر تشغيل الأمر "${command}".\n\nتأكد من تثبيته على الجهاز وإضافته إلى متغيّر البيئة PATH.\n\nالخطأ الأصلي: ${err.message}`;
      }

      resolve({
        stdout,
        stderr: friendlyMsg,
        exitCode: 1,
        executionTimeMs,
        status: 'system_error'
      });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      const executionTimeMs = Date.now() - startTime;
      if (isTimeout) {
        resolve({
          stdout,
          stderr: 'تجاوز الكود المهلة المحددة للتشغيل (Time Limit Exceeded - 5 ثوانٍ). تأكد من عدم وجود حلقات لا نهائية (Infinite Loops).',
          exitCode: 124,
          executionTimeMs,
          status: 'timeout'
        });
      } else {
        const isSuccess = code === 0;
        resolve({
          stdout,
          stderr,
          exitCode: code,
          executionTimeMs,
          status: isSuccess ? 'success' : 'runtime_error'
        });
      }
    });
  });
}

/**
 * Tries a list of candidate commands in order and returns the first one that resolves.
 * Falls back to the last candidate if none succeed (so the error message is meaningful).
 */
async function runWithFallback(
  candidates: string[],
  args: string[],
  cwd: string,
  stdin: string,
  timeoutMs: number,
  startTime: number
): Promise<ExecutionResult> {
  for (let i = 0; i < candidates.length; i++) {
    const cmd = candidates[i];
    const result = await runSpawn(cmd, args, cwd, stdin, timeoutMs, startTime);
    // If the error is NOT a "command not found" issue, return immediately
    if (result.status !== 'system_error' || i === candidates.length - 1) {
      return result;
    }
    // Heuristic: if stderr mentions ENOENT / "not found" it means the binary isn't installed
    const isNotFound =
      result.stderr.toLowerCase().includes('enoent') ||
      result.stderr.includes('تعذّر تشغيل الأمر');
    if (!isNotFound) {
      return result;
    }
    // Otherwise, try the next candidate
  }
  // Should never reach here
  return runSpawn(candidates[candidates.length - 1], args, cwd, stdin, timeoutMs, startTime);
}

async function runPython(
  code: string,
  stdin: string,
  timeoutMs: number,
  tempDir: string,
  startTime: number
): Promise<ExecutionResult> {
  const filePath = path.join(tempDir, 'main.py');
  fs.writeFileSync(filePath, code, 'utf-8');
  // On Windows the command is usually "python", on Linux/Mac it's "python3"
  const candidates = IS_WINDOWS ? ['python', 'python3'] : ['python3', 'python'];
  return await runWithFallback(candidates, [filePath], tempDir, stdin, timeoutMs, startTime);
}

async function runJavaScript(
  code: string,
  stdin: string,
  timeoutMs: number,
  tempDir: string,
  startTime: number
): Promise<ExecutionResult> {
  const filePath = path.join(tempDir, 'main.cjs');
  fs.writeFileSync(filePath, code, 'utf-8');
  return await runSpawn('node', [filePath], tempDir, stdin, timeoutMs, startTime);
}

async function runTypeScript(
  code: string,
  stdin: string,
  timeoutMs: number,
  tempDir: string,
  startTime: number
): Promise<ExecutionResult> {
  const filePath = path.join(tempDir, 'main.ts');
  fs.writeFileSync(filePath, code, 'utf-8');
  // Prefer local tsx (from node_modules/.bin); fall back to npx tsx
  const localTsx = path.resolve('node_modules', '.bin', IS_WINDOWS ? 'tsx.cmd' : 'tsx');
  const tsxCmd = fs.existsSync(localTsx) ? localTsx : 'npx';
  const tsxArgs = tsxCmd === 'npx' ? ['tsx', filePath] : [filePath];
  return await runSpawn(tsxCmd, tsxArgs, tempDir, stdin, timeoutMs, startTime);
}

async function runCpp(
  code: string,
  stdin: string,
  timeoutMs: number,
  tempDir: string,
  startTime: number
): Promise<ExecutionResult> {
  const srcPath = path.join(tempDir, 'main.cpp');
  const binPath = path.join(tempDir, IS_WINDOWS ? 'main.exe' : 'main.out');
  fs.writeFileSync(srcPath, code, 'utf-8');

  // Step 1: Compile — try g++ then clang++
  const compileResult = await runWithFallback(
    ['g++', 'clang++'],
    ['-O2', srcPath, '-o', binPath],
    tempDir,
    '',
    8000,
    startTime
  );
  if (compileResult.exitCode !== 0) {
    return {
      ...compileResult,
      status: 'compile_error',
      stderr: `خطأ أثناء الترجمة (Compilation Error):\n${compileResult.stderr}`
    };
  }

  // Step 2: Execute compiled binary
  return await runSpawn(binPath, [], tempDir, stdin, timeoutMs, Date.now());
}

async function runPhp(
  code: string,
  stdin: string,
  timeoutMs: number,
  tempDir: string,
  startTime: number
): Promise<ExecutionResult> {
  const filePath = path.join(tempDir, 'main.php');
  fs.writeFileSync(filePath, code, 'utf-8');
  return await runSpawn('php', [filePath], tempDir, stdin, timeoutMs, startTime);
}
