import React, { useState, useRef, useEffect, useCallback } from 'react';
import Editor, { OnMount } from '@monaco-editor/react';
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
  FileCode2,
  ChevronDown,
  ChevronUp,
  Loader2
} from 'lucide-react';
import type * as monaco from 'monaco-editor';

interface CodeEditorProps {
  initialCode?: string;
  initialLanguage?: string;
  height?: string;
  onCodeChange?: (code: string) => void;
  allowSaveDraft?: boolean;
}

// Maps our language keys → Monaco language IDs
const MONACO_LANG_MAP: Record<string, string> = {
  python:     'python',
  python3:    'python',
  javascript: 'javascript',
  js:         'javascript',
  typescript: 'typescript',
  ts:         'typescript',
  cpp:        'cpp',
  'c++':      'cpp',
  php:        'php',
};

const STARTER_TEMPLATES: Record<string, string> = {
  python: `# كود بلغة بايثون 3 (Python 3)
def main():
    print("مرحباً بك في منصة كود إديو للبرمجة!")
    
    # حساب مجموع الأرقام من 1 إلى 10
    total = sum(range(1, 11))
    print(f"مجموع الأعداد من 1 إلى 10 هو: {total}")

main()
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
// كود بلغة PHP 8
$title = "منصة كود إديو";
$languages = ["Python", "JavaScript", "C++", "PHP"];

echo "أهلاً بك في $title\\n";
echo "اللغات المتاحة:\\n";
foreach ($languages as $index => $lang) {
    echo ($index + 1) . ". $lang\\n";
}
`
};

// Monaco editor theme definition
const CODEEDU_DARK_THEME = {
  base: 'vs-dark' as const,
  inherit: true,
  rules: [
    { token: 'comment', foreground: '6A9955', fontStyle: 'italic' },
    { token: 'keyword', foreground: '569CD6' },
    { token: 'string', foreground: 'CE9178' },
    { token: 'number', foreground: 'B5CEA8' },
    { token: 'type', foreground: '4EC9B0' },
    { token: 'function', foreground: 'DCDCAA' },
    { token: 'variable', foreground: '9CDCFE' },
    { token: 'operator', foreground: 'D4D4D4' },
  ],
  colors: {
    'editor.background': '#0a0a0f',
    'editor.foreground': '#E2E8F0',
    'editor.lineHighlightBackground': '#1e293b80',
    'editorLineNumber.foreground': '#475569',
    'editorLineNumber.activeForeground': '#94A3B8',
    'editor.selectionBackground': '#3730a380',
    'editor.inactiveSelectionBackground': '#3730a340',
    'editorIndentGuide.background1': '#1e293b',
    'editorIndentGuide.activeBackground1': '#334155',
    'editorCursor.foreground': '#818CF8',
    'scrollbarSlider.background': '#1e293b80',
    'scrollbarSlider.hoverBackground': '#334155',
    'editorWidget.background': '#0f172a',
    'editorSuggestWidget.background': '#0f172a',
    'editorSuggestWidget.border': '#1e293b',
    'editorSuggestWidget.selectedBackground': '#1e3a5f',
  }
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
  const [editorReady, setEditorReady] = useState(false);
  const [outputExpanded, setOutputExpanded] = useState(true);

  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof monaco | null>(null);
  const outputRef = useRef<HTMLDivElement>(null);

  const { role } = useAuth();
  const { toast } = usePlatform();

  // Sync from parent when initialCode/initialLanguage changes (e.g. loading a draft)
  useEffect(() => {
    if (initialCode !== undefined) {
      setCode(initialCode);
      if (editorRef.current) {
        editorRef.current.setValue(initialCode);
      }
    }
  }, [initialCode]);

  useEffect(() => {
    if (editorRef.current && monacoRef.current) {
      const model = editorRef.current.getModel();
      if (model) {
        monacoRef.current.editor.setModelLanguage(model, MONACO_LANG_MAP[language] || language);
      }
    }
  }, [language]);

  // Scroll output to bottom whenever new output arrives
  useEffect(() => {
    if (outputRef.current && (output || errorOutput)) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [output, errorOutput]);

  const handleEditorMount: OnMount = useCallback((editor, monacoInstance) => {
    editorRef.current = editor;
    monacoRef.current = monacoInstance;

    // Register custom theme
    monacoInstance.editor.defineTheme('codeedu-dark', CODEEDU_DARK_THEME);
    monacoInstance.editor.setTheme('codeedu-dark');

    // Keyboard shortcut: Ctrl+Enter or Cmd+Enter → run code
    editor.addCommand(
      monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.Enter,
      () => { handleRun(); }
    );

    setEditorReady(true);
  }, []);

  const handleLanguageChange = (newLang: string) => {
    setLanguage(newLang);
    const template = STARTER_TEMPLATES[newLang] || '';
    setCode(template);
    if (editorRef.current) editorRef.current.setValue(template);
    if (onCodeChange) onCodeChange(template);
    setOutput('');
    setErrorOutput('');
    setExecutionStats(null);
  };

  const handleCodeChange = (value: string | undefined) => {
    const val = value || '';
    setCode(val);
    if (onCodeChange) onCodeChange(val);
  };

  const handleRun = async () => {
    const currentCode = editorRef.current?.getValue() || code;
    if (!currentCode.trim()) {
      toast('الكود فارغ! اكتب شيئاً أولاً', 'error');
      return;
    }

    setIsRunning(true);
    setOutput('');
    setErrorOutput('');
    setExecutionStats(null);
    setOutputExpanded(true);

    const res = await api.executeCode(language, currentCode, stdin);
    setIsRunning(false);

    if (res.success && res.data) {
      setOutput(res.data.stdout || '');
      setErrorOutput(res.data.stderr || '');
      setExecutionStats({
        timeMs: res.data.executionTimeMs,
        status: res.data.status,
        exitCode: res.data.exitCode
      });
    } else {
      setErrorOutput(res.error || 'فشل في تشغيل الكود. تأكد من اتصالك بالإنترنت وأن السيرفر يعمل.');
    }
  };

  const handleCopy = () => {
    const currentCode = editorRef.current?.getValue() || code;
    navigator.clipboard.writeText(currentCode);
    setCopied(true);
    toast('تم نسخ الكود إلى الحافظة', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    const defaultTemplate = STARTER_TEMPLATES[language] || '';
    setCode(defaultTemplate);
    if (editorRef.current) editorRef.current.setValue(defaultTemplate);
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
    const currentCode = editorRef.current?.getValue() || code;
    const res = await api.saveCodeDraft(draftTitle, language, currentCode);
    if (res.success) {
      toast('تم حفظ مسودة الكود بنجاح في حسابك', 'success');
    } else {
      toast(res.error || 'فشل حفظ المسودة', 'error');
    }
  };

  const monacoLanguage = MONACO_LANG_MAP[language] || language;
  const hasOutput = !!(output || errorOutput);
  const isSuccess = executionStats?.status === 'success';

  return (
    <div
      className={`flex flex-col bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl transition-all ${
        isFullscreen ? 'fixed inset-2 z-50' : height
      }`}
      style={isFullscreen ? {} : { minHeight: '500px' }}
    >
      {/* ── Toolbar ── */}
      <div className="flex flex-wrap items-center justify-between px-3 py-2 bg-[#0d0d16] border-b border-slate-800 gap-2 shrink-0">
        {/* Left: traffic lights + language */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-rose-500/80" />
            <span className="w-3 h-3 rounded-full bg-amber-500/80" />
            <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
          </div>

          <div className="h-4 w-px bg-slate-800" />

          <div className="flex items-center gap-2">
            <FileCode2 className="w-4 h-4 text-indigo-400" />
            <select
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-indigo-500 font-mono cursor-pointer"
            >
              <option value="python">Python 3</option>
              <option value="cpp">C++ 17</option>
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

        {/* Right: action buttons */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowStdin(v => !v)}
            className={`px-2.5 py-1.5 text-xs rounded-lg border transition-colors flex items-center gap-1.5 ${
              showStdin
                ? 'bg-indigo-950 border-indigo-500/60 text-indigo-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
            title="المدخلات القياسية"
          >
            <span className="hidden sm:inline">المدخلات</span>
            <span className="sm:hidden">stdin</span>
            {showStdin ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>

          <button
            onClick={handleCopy}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors"
            title="نسخ الكود"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>

          <button
            onClick={handleReset}
            className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors"
            title="إعادة تعيين الكود"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {allowSaveDraft && (
            <button
              onClick={handleSaveDraft}
              className="p-1.5 text-slate-400 hover:text-indigo-400 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors"
              title="حفظ مسودة"
            >
              <Save className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={() => setIsFullscreen(v => !v)}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors"
            title={isFullscreen ? 'تصغير' : 'ملء الشاشة'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* RUN BUTTON */}
          <button
            onClick={handleRun}
            disabled={isRunning}
            className="flex items-center gap-2 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xs rounded-lg shadow-md shadow-emerald-600/30 transition-all cursor-pointer"
          >
            {isRunning
              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
              : <Play className="w-3.5 h-3.5 fill-white" />
            }
            <span className="hidden sm:inline">{isRunning ? 'جاري التشغيل...' : 'تشغيل  ⌘↵'}</span>
            <span className="sm:hidden">{isRunning ? '...' : 'Run'}</span>
          </button>
        </div>
      </div>

      {/* ── Stdin drawer ── */}
      {showStdin && (
        <div className="px-4 py-3 border-b border-slate-800 bg-slate-950/70 shrink-0">
          <label className="text-xs font-semibold text-indigo-300 mb-1.5 block">
            المدخلات القياسية (Standard Input)
            <span className="text-slate-500 font-normal mr-2">— سطر لكل مدخل</span>
          </label>
          <textarea
            value={stdin}
            onChange={(e) => setStdin(e.target.value)}
            rows={3}
            dir="ltr"
            placeholder="أدخل المدخلات هنا..."
            className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs rounded-lg p-2.5 font-mono focus:outline-none focus:border-indigo-500 resize-y"
          />
        </div>
      )}

      {/* ── Main body: editor + output ── */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-800" style={{ minHeight: 0, height: '100%' }}>

        {/* Monaco Editor pane */}
        <div className="flex-1 min-h-0 lg:min-w-0 overflow-hidden" style={{ minHeight: '300px', height: '100%' }}>
          {!editorReady && (
            <div className="flex items-center justify-center h-full bg-[#0a0a0f] text-slate-500 text-sm gap-2" style={{ height: '100%' }}>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جاري تحميل المحرر...</span>
            </div>
          )}
          <Editor
            height="100%"
            language={monacoLanguage}
            value={code}
            onChange={handleCodeChange}
            onMount={handleEditorMount}
            theme="codeedu-dark"
            loading={
              <div className="flex items-center justify-center w-full h-full bg-[#0a0a0f] text-slate-500 text-sm gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري تحميل المحرر...</span>
              </div>
            }
            options={{
              fontSize: 14,
              fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, monospace",
              fontLigatures: true,
              lineHeight: 22,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              wordWrap: 'on',
              tabSize: 4,
              insertSpaces: true,
              automaticLayout: true,
              suggest: { showKeywords: true, showSnippets: true },
              quickSuggestions: { other: true, comments: false, strings: false },
              acceptSuggestionOnEnter: 'on',
              renderLineHighlight: 'line',
              smoothScrolling: true,
              cursorBlinking: 'smooth',
              cursorSmoothCaretAnimation: 'on',
              padding: { top: 12, bottom: 12 },
              bracketPairColorization: { enabled: true },
              guides: { bracketPairs: true, indentation: true },
              folding: true,
              foldingHighlight: true,
              showUnused: true,
              renderWhitespace: 'none',
              scrollbar: {
                verticalScrollbarSize: 6,
                horizontalScrollbarSize: 6,
              },
            }}
          />
        </div>

        {/* Output / Console pane */}
        <div className="lg:w-[42%] shrink-0 flex flex-col bg-[#0a0a0f] overflow-hidden">
          {/* Console header */}
          <div
            className="flex items-center justify-between px-4 py-2 bg-[#0d0d16] border-b border-slate-800 shrink-0 cursor-pointer select-none"
            onClick={() => setOutputExpanded(v => !v)}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
              <TerminalIcon className="w-3.5 h-3.5 text-emerald-400" />
              <span>مخرجات التنفيذ</span>
            </div>

            <div className="flex items-center gap-3">
              {executionStats && (
                <div className="flex items-center gap-2 text-[11px] font-mono">
                  <div className="flex items-center gap-1 text-slate-400">
                    <Clock className="w-3 h-3 text-indigo-400" />
                    <span>{executionStats.timeMs}ms</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      isSuccess
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                        : 'bg-rose-950 text-rose-400 border border-rose-800'
                    }`}
                  >
                    {isSuccess ? '✓ نجح' : `✗ ${executionStats.status}`}
                  </span>
                </div>
              )}
              {outputExpanded ? <ChevronUp className="w-3.5 h-3.5 text-slate-500" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-500" />}
            </div>
          </div>

          {/* Console body */}
          {outputExpanded && (
            <div
              ref={outputRef}
              className="flex-1 p-4 overflow-y-auto font-mono text-xs"
              dir="ltr"
            >
              {isRunning ? (
                <div className="flex items-center gap-2 text-slate-400 animate-pulse">
                  <Sparkles className="w-4 h-4 text-indigo-400 animate-spin" />
                  <span>جاري تشغيل الكود وتنفيذه على الخادم...</span>
                </div>
              ) : hasOutput ? (
                <div className="space-y-3">
                  {output && (
                    <pre className="text-emerald-400 whitespace-pre-wrap leading-relaxed break-words">
                      {output}
                    </pre>
                  )}
                  {errorOutput && (
                    <div className="space-y-2">
                      <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-900/60 text-rose-300">
                        <div className="flex items-center gap-1.5 text-rose-400 font-bold mb-1.5 text-[11px]">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>رسالة الخطأ (Error):</span>
                        </div>
                        <pre className="whitespace-pre-wrap break-words text-rose-300">{errorOutput}</pre>
                      </div>

                      {/* Hint for missing stdin */}
                      {(errorOutput.includes('EOFError') || errorOutput.includes('EOF when reading a line')) && (
                        <div className="p-2.5 rounded-lg bg-amber-950/40 border border-amber-800/40 text-amber-200 text-xs leading-relaxed">
                          💡 الكود يطلب مدخلات عبر <code className="bg-amber-900/60 px-1 rounded font-mono">input()</code>. افتح <strong>المدخلات</strong> في الأعلى واكتب القيم ثم اضغط تشغيل مجدداً.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-slate-600 italic text-center py-12 flex flex-col items-center gap-3">
                  <TerminalIcon className="w-8 h-8 text-slate-800" />
                  <span>
                    اضغط <kbd className="bg-slate-800 text-emerald-400 px-1.5 py-0.5 rounded text-xs font-bold non-italic">تشغيل</kbd> أو{' '}
                    <kbd className="bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded text-xs font-mono non-italic">Ctrl+Enter</kbd>{' '}
                    لعرض النتيجة
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
