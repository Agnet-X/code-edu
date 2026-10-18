import React, { useState, useRef, useEffect } from 'react';
import { api } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { usePlatform } from '../context/PlatformContext.tsx';
import {
  Play,
  Copy,
  RotateCcw,
  Save,
  Terminal as TerminalIcon,
  Check,
  Maximize2,
  Minimize2,
  Clock,
  Sparkles,
  AlertTriangle,
  FileCode2
} from 'lucide-react';

interface CodeEditorProps {
  initialCode?: string;
  initialLanguage?: string;
  height?: string;
  onCodeChange?: (code: string) => void;
  allowSaveDraft?: boolean;
}

const STARTER_TEMPLATES: Record<string, string> = {
  python: `# حل مسألة بلغة بايثون 3
def solve():
    name = input("ما اسمك؟ ") if False else "طالب كود إديو"
    print(f"أهلاً بك يا {name} في بيئة بايثون المتقدمة!")
    
    # حساب مجموع الأرقام من 1 إلى 10
    total = sum(range(1, 11))
    print(f"مجموع الأعداد من 1 إلى 10 هو: {total}")

solve()
`,
  javascript: `// تنفيذ كود بلغة جافاسكريبت (Node.js)
function main() {
  const language = "JavaScript";
  console.log(\`مرحباً بك في تشغيل كود \${language} على الخادم!\`);
  
  const numbers = [10, 20, 30, 40, 50];
  const doubled = numbers.map(n => n * 2);
  console.log("المصفوفة المضاعفة:", doubled);
}

main();
`,
  typescript: `// تشغيل كود بلغة TypeScript
interface Student {
  name: string;
  score: number;
  passed: boolean;
}

const student: Student = {
  name: "أحمد",
  score: 95,
  passed: true
};

console.log(\`الطالب: \${student.name} - النتيجة: \${student.score}%\`);
`,
  cpp: `// كود بلغة ++C (C++17 / GCC)
#include <iostream>
#include <vector>
#include <numeric>

using namespace std;

int main() {
    cout << "مرحباً بك في بيئة C++ التنافسية!" << endl;
    
    vector<int> v = {1, 2, 3, 4, 5};
    int sum = accumulate(v.begin(), v.end(), 0);
    
    cout << "مجموع عناصر المصفوفة = " << sum << endl;
    return 0;
}
`,
  php: `<?php
// تنفيذ كود بلغة PHP
echo "مرحباً بك في بيئة PHP التعليمية!\n";
$arr = ["بايثون", "++C", "جافاسكريبت", "PHP"];
echo "لغات البرمجة المتاحة: " . implode(" - ", $arr) . "\n";
?>`
};

export const CodeEditor: React.FC<CodeEditorProps> = ({
  initialCode,
  initialLanguage = 'python',
  height = 'h-[500px]',
  onCodeChange,
  allowSaveDraft = true
}) => {
  const [language, setLanguage] = useState(initialLanguage);
  const [code, setCode] = useState(initialCode || STARTER_TEMPLATES[initialLanguage] || STARTER_TEMPLATES.python);
  const [stdin, setStdin] = useState('');
  const [showStdin, setShowStdin] = useState(false);
  const [output, setOutput] = useState('');
  const [errorOutput, setErrorOutput] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [executionStats, setExecutionStats] = useState<{ timeMs: number; status: string; exitCode: number | null } | null>(null);
  const [copied, setCopied] = useState(false);
  const [draftTitle, setDraftTitle] = useState('كود تدريبي');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const { role } = useAuth();
  const { toast } = usePlatform();

  useEffect(() => {
    if (initialCode) {
      setCode(initialCode);
    }
  }, [initialCode]);

  const handleLanguageChange = (newLang: string) => {
    setLanguage(newLang);
    const template = STARTER_TEMPLATES[newLang] || '';
    setCode(template);
    if (onCodeChange) onCodeChange(template);
  };

  const handleCodeChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setCode(val);
    if (onCodeChange) onCodeChange(val);
  };

  // Sync scrolling of line numbers with textarea
  const handleScroll = () => {
    if (textareaRef.current && lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  // Handle Tab key inside textarea
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = e.currentTarget.selectionStart;
      const end = e.currentTarget.selectionEnd;
      const newCode = code.substring(0, start) + '    ' + code.substring(end);
      setCode(newCode);
      if (onCodeChange) onCodeChange(newCode);
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + 4;
        }
      }, 0);
    }
  };

  const [pendingPrompts, setPendingPrompts] = useState<string[]>([]);
  const [userInputs, setUserInputs] = useState<Record<number, string>>({});
  const [waitingForInput, setWaitingForInput] = useState(false);

  const lines = code.split('\n');

  const extractPrompts = (src: string, lang: string): string[] => {
    const l = (lang || '').toLowerCase();
    const list: string[] = [];
    if (l.includes('python') || l.includes('py')) {
      const matches = [...src.matchAll(/input\s*\(\s*(?:(['"`])([\s\S]*?)\1)?\s*\)/g)];
      for (let i = 0; i < matches.length; i++) {
        const p = matches[i][2] !== undefined ? matches[i][2].trim() : '';
        list.push(p || `Enter value ${i + 1}:`);
      }
    } else if (l.includes('cpp') || l.includes('c++')) {
      const cinMatches = [...src.matchAll(/cin\s*>>\s*([a-zA-Z0-9_]+)/g)];
      for (let i = 0; i < cinMatches.length; i++) {
        list.push(`Enter ${cinMatches[i][1]}:`);
      }
    }
    return list;
  };

  const codeRequiresInput = extractPrompts(code, language).length > 0;

  const formatTerminalOutput = (rawStdout: string, prompts: string[], inputs: Record<number, string>): string => {
    if (!prompts || prompts.length === 0 || !rawStdout) return rawStdout;

    let remaining = rawStdout;
    let formatted = '';

    for (let i = 0; i < prompts.length; i++) {
      const p = prompts[i];
      const val = inputs[i] || '';
      const idx = remaining.indexOf(p);

      if (idx !== -1) {
        formatted += remaining.substring(0, idx + p.length) + ' ' + val + '\n';
        remaining = remaining.substring(idx + p.length).trimStart();
      } else {
        formatted += p + ' ' + val + '\n';
      }
    }

    formatted += remaining;
    return formatted;
  };

  const runExecution = async (inputData: string) => {
    setIsRunning(true);
    setWaitingForInput(false);
    setOutput('');
    setErrorOutput('');
    setExecutionStats(null);

    const res = await api.executeCode(language, code, inputData !== undefined ? inputData : stdin);
    setIsRunning(false);

    if (res.success && res.data) {
      const finalStdout = (pendingPrompts.length > 0 && res.data.stdout)
        ? formatTerminalOutput(res.data.stdout, pendingPrompts, userInputs)
        : (res.data.stdout || '');

      setOutput(finalStdout);
      setErrorOutput(res.data.stderr || '');
      setExecutionStats({
        timeMs: res.data.executionTimeMs,
        status: res.data.status,
        exitCode: res.data.exitCode
      });
    } else {
      setErrorOutput(res.error || 'فشل في تشغيل الكود');
    }
  };

  const handleRun = async () => {
    const prompts = extractPrompts(code, language);

    // If code asks for input: prompt the user right in the terminal!
    if (prompts.length > 0) {
      setPendingPrompts(prompts);
      setWaitingForInput(true);
      setOutput('');
      setErrorOutput('');
      setExecutionStats(null);
      return;
    }

    // If no input is requested: run immediately like a standard compiler!
    await runExecution('');
  };

  const handleInteractiveSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const combined = pendingPrompts.map((_, i) => userInputs[i] || '').join('\n') + '\n';
    setStdin(combined);
    runExecution(combined);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    toast('تم نسخ الكود إلى الحافظة', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    const defaultTemplate = STARTER_TEMPLATES[language] || '';
    setCode(defaultTemplate);
    if (onCodeChange) onCodeChange(defaultTemplate);
    setOutput('');
    setErrorOutput('');
    setExecutionStats(null);
    toast('تمت استعادة الكود الافتراضي', 'info');
  };

  const handleSaveDraft = async () => {
    if (!role) {
      toast('يرجى تسجيل الدخول لحفظ المسودات', 'error');
      return;
    }
    const res = await api.saveCodeDraft(draftTitle, language, code);
    if (res.success) {
      toast('تم حفظ مسودة الكود بنجاح في حسابك', 'success');
    } else {
      toast(res.error || 'فشل حفظ المسودة', 'error');
    }
  };

  return (
    <div
      className={`flex flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl transition-all ${
        isFullscreen ? 'fixed inset-4 z-50 h-[calc(100vh-2rem)]' : height
      }`}
    >
      {/* Editor Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between px-4 py-2.5 bg-slate-950 border-b border-slate-800 gap-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-rose-500/80"></span>
            <span className="w-3 h-3 rounded-full bg-amber-500/80"></span>
            <span className="w-3 h-3 rounded-full bg-emerald-500/80"></span>
          </div>

          <div className="h-4 w-px bg-slate-800"></div>

          {/* Language Selector */}
          <div className="flex items-center gap-2">
            <FileCode2 className="w-4 h-4 text-indigo-400" />
            <select
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-indigo-500 font-mono"
            >
              <option value="python">Python 3 (بايثون)</option>
              <option value="cpp">C++ 17 (سي بلس بلس)</option>
              <option value="javascript">JavaScript (Node.js)</option>
              <option value="typescript">TypeScript</option>
              <option value="php">PHP 8</option>
            </select>
          </div>

          {allowSaveDraft && (
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="اسم المشروع..."
              className="hidden sm:block bg-slate-900/60 border border-slate-800 text-slate-300 text-xs rounded-lg px-2.5 py-1 w-32 focus:outline-none focus:border-indigo-500"
            />
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowStdin(!showStdin)}
            className={`px-2.5 py-1.5 text-xs rounded-lg border transition-all flex items-center gap-1.5 relative ${
              showStdin
                ? 'bg-indigo-950 border-indigo-500/60 text-indigo-300 shadow-sm shadow-indigo-500/20'
                : codeRequiresInput
                ? 'bg-amber-950/60 border-amber-500/60 text-amber-300 ring-1 ring-amber-500/30'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
            title="إدخال قياسي للبرنامج (Standard Input)"
          >
            {codeRequiresInput && !showStdin && (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping absolute -top-1 -right-1" />
            )}
            <span>المدخلات (Stdin)</span>
            {codeRequiresInput && (
              <span className="text-[10px] text-amber-400 font-bold bg-amber-900/60 px-1 py-0.2 rounded">مطلوب</span>
            )}
          </button>

          <button
            onClick={handleCopy}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700"
            title="نسخ الكود"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>

          <button
            onClick={handleReset}
            className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700"
            title="إعادة تعيين الكود"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {allowSaveDraft && (
            <button
              onClick={handleSaveDraft}
              className="p-1.5 text-slate-400 hover:text-indigo-400 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700"
              title="حفظ مسودة في حسابك"
            >
              <Save className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700"
            title={isFullscreen ? 'تصغير الشاشة' : 'ملء الشاشة'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* RUN BUTTON */}
          <button
            onClick={handleRun}
            disabled={isRunning}
            className="flex items-center gap-2 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs rounded-lg shadow-md shadow-emerald-600/30 transition-all cursor-pointer"
          >
            <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : 'fill-white'}`} />
            <span>{isRunning ? 'جاري التشغيل...' : 'تشغيل الكود'}</span>
          </button>
        </div>
      </div>

      {/* Editor Body + Terminal Split */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-800">
        {/* Left Side: Code Textarea with Line Numbers */}
        <div className="lg:col-span-7 flex h-full overflow-hidden bg-slate-950 font-mono text-sm relative">
          {/* Line Numbers column */}
          <div
            ref={lineNumbersRef}
            className="w-12 py-3 px-2 bg-slate-950/80 text-slate-600 text-xs text-right select-none overflow-hidden border-l border-slate-850"
            style={{ direction: 'ltr' }}
          >
            {lines.map((_, i) => (
              <div key={i} className="leading-6">
                {i + 1}
              </div>
            ))}
          </div>

          {/* Code Textarea (LTR for code editing) */}
          <textarea
            ref={textareaRef}
            value={code}
            onChange={handleCodeChange}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
            dir="ltr"
            spellCheck={false}
            className="flex-1 p-3 bg-transparent text-slate-100 resize-none focus:outline-none font-['JetBrains_Mono',monospace] text-sm leading-6 tracking-wide placeholder-slate-600 overflow-y-auto selection:bg-indigo-600/40"
            placeholder="اكتب كود البرنامج هنا..."
          />
        </div>

        {/* Right Side: Execution Console & Stdin */}
        <div className="lg:col-span-5 flex flex-col h-full bg-slate-900 overflow-hidden">
          {/* Stdin Input Drawer */}
          {showStdin && (
            <div className="p-3 border-b border-slate-800 bg-slate-950/80 animate-in fade-in duration-200">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-indigo-300 flex items-center gap-1.5">
                  <span>المدخلات القياسية (Standard Input - Stdin):</span>
                </label>
                <span className="text-[11px] text-slate-400">
                  سطر لكل إدخال (مثال: سطر 1 للاسم، سطر 2 للعمر)
                </span>
              </div>
              <textarea
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
                rows={3}
                dir="ltr"
                placeholder={"Mustafa\n20"}
                className="w-full bg-slate-900 border border-slate-700 focus:border-indigo-500 text-slate-100 text-xs rounded-lg p-2.5 font-mono focus:outline-none transition-colors"
              />
            </div>
          )}

          {/* Console Output Header */}
          <div className="flex items-center justify-between px-4 py-2 bg-slate-950/60 border-b border-slate-800">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
              <TerminalIcon className="w-3.5 h-3.5 text-emerald-400" />
              <span>مخرجات التنفيذ (Console Output)</span>
            </div>

            {executionStats && (
              <div className="flex items-center gap-3 text-[11px] font-mono">
                <div className="flex items-center gap-1 text-slate-400">
                  <Clock className="w-3 h-3 text-indigo-400" />
                  <span>{executionStats.timeMs}ms</span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    executionStats.status === 'success'
                      ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                      : 'bg-rose-950 text-rose-400 border border-rose-800'
                  }`}
                >
                  {executionStats.status === 'success' ? 'نجح التنفيذ 0' : `خطأ: ${executionStats.status}`}
                </span>
              </div>
            )}
          </div>

          {/* Console Output Screen */}
          <div className="flex-1 p-4 overflow-y-auto bg-slate-950/90 font-mono text-xs text-left" dir="ltr">
            {waitingForInput ? (
              <form
                onSubmit={handleInteractiveSubmit}
                className="space-y-3.5 p-4 rounded-xl bg-slate-900 border border-emerald-500/40 shadow-xl text-right"
                dir="rtl"
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                    <TerminalIcon className="w-4 h-4 text-emerald-400" />
                    <span>البرنامج يطلب مدخلات (Input):</span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {pendingPrompts.length} {pendingPrompts.length === 1 ? 'مدخل مطلوب' : 'مدخلات مطلوبة'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {pendingPrompts.map((promptLabel, idx) => (
                    <div key={idx} className="space-y-1">
                      <label className="text-xs font-mono text-emerald-300 block text-left" dir="ltr">
                        {promptLabel}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        autoFocus={idx === 0}
                        value={userInputs[idx] || ''}
                        onChange={(e) => setUserInputs(prev => ({ ...prev, [idx]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && idx === pendingPrompts.length - 1) {
                            handleInteractiveSubmit();
                          }
                        }}
                        placeholder="أدخل القيمة هنا..."
                        className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 text-slate-100 text-xs font-mono rounded-lg px-3 py-2 focus:outline-none transition-colors"
                      />
                    </div>
                  ))}
                </div>

                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={isRunning}
                    className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-emerald-600/30 transition-all"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>إدخال وتشغيل الكود (Enter & Run) ↵</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setWaitingForInput(false); runExecution(''); }}
                    className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white text-xs rounded-lg transition-colors cursor-pointer"
                    title="تشغيل دون إدخال قيم"
                  >
                    تخطي
                  </button>
                </div>
              </form>
            ) : isRunning ? (
              <div className="flex items-center gap-2 text-slate-400 animate-pulse">
                <Sparkles className="w-4 h-4 text-indigo-400 animate-spin" />
                <span>جاري معالجة الكود وتنفيذه داخل الحاوية المعزولة...</span>
              </div>
            ) : output || errorOutput ? (
              <div className="space-y-2">
                {output && (
                  <pre className="text-emerald-400 whitespace-pre-wrap leading-relaxed font-['JetBrains_Mono',monospace]">
                    {output}
                  </pre>
                )}
                {errorOutput && (
                  <div className="space-y-2">
                    <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-900/60 text-rose-300">
                      <div className="flex items-center gap-1 text-rose-400 font-bold mb-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Runtime / Compiler Message:</span>
                      </div>
                      <pre className="whitespace-pre-wrap font-['JetBrains_Mono',monospace]">{errorOutput}</pre>
                    </div>

                    {/* Helpful Arabic Guidance for EOFError */}
                    {(errorOutput.includes('EOFError') || errorOutput.includes('EOF when reading a line')) && (
                      <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-600/40 text-amber-200 text-xs flex flex-col gap-2">
                        <div className="flex items-center gap-2 font-bold text-amber-300">
                          <Sparkles className="w-4 h-4 text-amber-400" />
                          <span>تنبيه هام: الكود يحتاج لمدخلات عبر دالة input()</span>
                        </div>
                        <p className="text-slate-300 leading-relaxed">
                          البرنامج توقف لأن دالة <code className="bg-amber-900/60 text-amber-200 px-1.5 py-0.5 rounded font-mono text-[11px]">input()</code> تنتظر من المستخدم إدخال بيانات، ولكن خانة المدخلات كانت فارغة.
                        </p>
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => setShowStdin(true)}
                            className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors cursor-pointer"
                          >
                            فتح خانة المدخلات (Stdin) لكتابة البيانات
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-slate-600 italic text-center py-10">
                اضغط على زر <span className="text-emerald-500 font-bold">"تشغيل الكود"</span> لعرض النتيجة هنا
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
