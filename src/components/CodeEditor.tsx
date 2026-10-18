import React, { useState, useRef, useEffect, useCallback } from 'react';
import { api } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { usePlatform } from '../context/PlatformContext.tsx';
import {
  Play, Copy, RotateCcw, Save, Terminal as TerminalIcon,
  Check, Maximize2, Minimize2, Clock, Sparkles,
  AlertTriangle, FileCode2, ChevronDown, ChevronUp, Loader2
} from 'lucide-react';

interface CodeEditorProps {
  initialCode?: string;
  initialLanguage?: string;
  height?: string;
  onCodeChange?: (code: string) => void;
  allowSaveDraft?: boolean;
}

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

// Very lightweight syntax tokenizer (no external deps)
function tokenize(code: string, lang: string): { type: string; value: string }[] {
  const tokens: { type: string; value: string }[] = [];
  let i = 0;

  const KEYWORDS: Record<string, string[]> = {
    python:     ['def','class','if','elif','else','for','while','return','import','from','as','in','not','and','or','True','False','None','try','except','finally','with','pass','break','continue','lambda','yield','raise','del','global','nonlocal','assert'],
    javascript: ['function','const','let','var','if','else','for','while','return','import','export','from','class','new','this','typeof','instanceof','try','catch','finally','throw','switch','case','break','continue','default','async','await','of','in','true','false','null','undefined'],
    typescript: ['function','const','let','var','if','else','for','while','return','import','export','from','class','new','this','typeof','instanceof','try','catch','finally','throw','switch','case','break','continue','default','async','await','of','in','true','false','null','undefined','interface','type','enum','extends','implements','public','private','protected','readonly','abstract','declare','namespace','module'],
    cpp:        ['int','float','double','char','bool','void','if','else','for','while','do','return','include','using','namespace','class','struct','public','private','protected','new','delete','this','true','false','nullptr','const','static','auto','template','typename','virtual','override','inline','sizeof','typedef','enum','union','switch','case','break','continue','default','throw','try','catch'],
    php:        ['function','class','if','elseif','else','for','foreach','while','return','echo','print','new','this','true','false','null','public','private','protected','static','abstract','interface','extends','implements','try','catch','finally','throw','namespace','use','require','include'],
  };

  const kws = new Set(KEYWORDS[lang] || KEYWORDS.javascript);

  while (i < code.length) {
    const ch = code[i];

    // Newline
    if (ch === '\n') { tokens.push({ type: 'newline', value: '\n' }); i++; continue; }

    // Single-line comment
    if ((lang === 'python' || lang === 'php') && ch === '#') {
      let val = '';
      while (i < code.length && code[i] !== '\n') val += code[i++];
      tokens.push({ type: 'comment', value: val }); continue;
    }
    if ((lang === 'javascript' || lang === 'typescript' || lang === 'cpp') && ch === '/' && code[i+1] === '/') {
      let val = '';
      while (i < code.length && code[i] !== '\n') val += code[i++];
      tokens.push({ type: 'comment', value: val }); continue;
    }
    // Block comment
    if ((lang !== 'python') && ch === '/' && code[i+1] === '*') {
      let val = '/*'; i += 2;
      while (i < code.length && !(code[i-1] === '*' && code[i] === '/')) val += code[i++];
      val += '/'; i++;
      tokens.push({ type: 'comment', value: val }); continue;
    }

    // String (single or double quote)
    if (ch === '"' || ch === "'") {
      const q = ch; let val = q; i++;
      while (i < code.length && code[i] !== q && code[i] !== '\n') {
        if (code[i] === '\\') { val += code[i++]; }
        val += code[i++];
      }
      val += q; i++;
      tokens.push({ type: 'string', value: val }); continue;
    }
    // Template literal
    if (ch === '`') {
      let val = '`'; i++;
      while (i < code.length && code[i] !== '`') {
        if (code[i] === '\\') { val += code[i++]; }
        val += code[i++];
      }
      val += '`'; i++;
      tokens.push({ type: 'string', value: val }); continue;
    }

    // Number
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(code[i+1] || ''))) {
      let val = '';
      while (i < code.length && /[\d.xXa-fA-F_]/.test(code[i])) val += code[i++];
      tokens.push({ type: 'number', value: val }); continue;
    }

    // Identifier / keyword
    if (/[a-zA-Z_$]/.test(ch)) {
      let val = '';
      while (i < code.length && /[\w$]/.test(code[i])) val += code[i++];
      const type = kws.has(val) ? 'keyword' : /^[A-Z]/.test(val) ? 'type' : 'identifier';
      tokens.push({ type, value: val }); continue;
    }

    // Operator / punctuation
    if (/[+\-*/%=<>!&|^~?:,;(){}[\].@]/.test(ch)) {
      tokens.push({ type: 'operator', value: ch }); i++; continue;
    }

    // Whitespace
    if (/[ \t]/.test(ch)) {
      let val = '';
      while (i < code.length && /[ \t]/.test(code[i])) val += code[i++];
      tokens.push({ type: 'space', value: val }); continue;
    }

    tokens.push({ type: 'other', value: ch }); i++;
  }
  return tokens;
}

const TOKEN_COLORS: Record<string, string> = {
  keyword:    '#569CD6',
  string:     '#CE9178',
  comment:    '#6A9955',
  number:     '#B5CEA8',
  type:       '#4EC9B0',
  identifier: '#9CDCFE',
  operator:   '#D4D4D4',
  space:      'inherit',
  other:      '#D4D4D4',
  newline:    'inherit',
};

function HighlightedCode({ code, lang }: { code: string; lang: string }) {
  const tokens = tokenize(code, lang);
  return (
    <>
      {tokens.map((t, i) =>
        t.type === 'newline' ? (
          <br key={i} />
        ) : (
          <span key={i} style={{ color: TOKEN_COLORS[t.type] || '#D4D4D4' }}>
            {t.value}
          </span>
        )
      )}
    </>
  );
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  initialCode,
  initialLanguage = 'python',
  height = '600px',
  onCodeChange,
  allowSaveDraft = true,
}) => {
  const [language, setLanguage]           = useState(initialLanguage);
  const [code, setCode]                   = useState(initialCode ?? STARTER_TEMPLATES[initialLanguage] ?? STARTER_TEMPLATES.python);
  const [stdin, setStdin]                 = useState('');
  const [showStdin, setShowStdin]         = useState(false);
  const [output, setOutput]               = useState('');
  const [errorOutput, setErrorOutput]     = useState('');
  const [isRunning, setIsRunning]         = useState(false);
  const [executionStats, setExecutionStats] = useState<{ timeMs: number; status: string; exitCode: number | null } | null>(null);
  const [copied, setCopied]               = useState(false);
  const [draftTitle, setDraftTitle]       = useState('كود تدريبي');
  const [isFullscreen, setIsFullscreen]   = useState(false);

  const textareaRef  = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);
  const outputRef    = useRef<HTMLDivElement>(null);

  const { role }  = useAuth();
  const { toast } = usePlatform();

  /* ── sync initialCode when parent changes (load draft / exercise) ── */
  useEffect(() => {
    if (initialCode !== undefined) setCode(initialCode);
  }, [initialCode]);

  /* ── sync scroll: highlight layer follows textarea ── */
  const syncScroll = useCallback(() => {
    if (textareaRef.current && highlightRef.current) {
      highlightRef.current.scrollTop  = textareaRef.current.scrollTop;
      highlightRef.current.scrollLeft = textareaRef.current.scrollLeft;
    }
  }, []);

  /* ── scroll output to bottom on new output ── */
  useEffect(() => {
    if (outputRef.current && (output || errorOutput))
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
  }, [output, errorOutput]);

  /* ── handlers ── */
  const handleLanguageChange = (lang: string) => {
    setLanguage(lang);
    const tpl = STARTER_TEMPLATES[lang] ?? '';
    setCode(tpl);
    onCodeChange?.(tpl);
    setOutput(''); setErrorOutput(''); setExecutionStats(null);
  };

  const handleCodeChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setCode(e.target.value);
    onCodeChange?.(e.target.value);
    syncScroll();
  };

  /* Tab key → 4 spaces */
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const ta = e.currentTarget;
      const start = ta.selectionStart, end = ta.selectionEnd;
      const next = code.substring(0, start) + '    ' + code.substring(end);
      setCode(next);
      onCodeChange?.(next);
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + 4;
      });
    }
    /* Ctrl/Cmd+Enter → run */
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleRun();
    }
  };

  const handleRun = async () => {
    if (!code.trim()) { toast('الكود فارغ!', 'error'); return; }
    setIsRunning(true); setOutput(''); setErrorOutput(''); setExecutionStats(null);
    const res = await api.executeCode(language, code, stdin);
    setIsRunning(false);
    if (res.success && res.data) {
      setOutput(res.data.stdout ?? '');
      setErrorOutput(res.data.stderr ?? '');
      setExecutionStats({ timeMs: res.data.executionTimeMs, status: res.data.status, exitCode: res.data.exitCode });
    } else {
      setErrorOutput(res.error ?? 'فشل تشغيل الكود. تأكد من اتصالك بالإنترنت.');
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true); toast('تم نسخ الكود', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    const tpl = STARTER_TEMPLATES[language] ?? '';
    setCode(tpl); onCodeChange?.(tpl);
    setOutput(''); setErrorOutput(''); setExecutionStats(null);
    toast('تمت استعادة الكود الافتراضي', 'info');
  };

  const handleSaveDraft = async () => {
    if (!role) { toast('يرجى تسجيل الدخول لحفظ المسودات', 'error'); return; }
    const res = await api.saveCodeDraft(draftTitle, language, code);
    res.success ? toast('تم الحفظ بنجاح', 'success') : toast(res.error ?? 'فشل الحفظ', 'error');
  };

  const isSuccess  = executionStats?.status === 'success';
  const hasOutput  = !!(output || errorOutput);
  const lineCount  = code.split('\n').length;

  /* ── shared font / size ── */
  const monoStyle: React.CSSProperties = {
    fontFamily: "'JetBrains Mono','Fira Code','Cascadia Code',Consolas,monospace",
    fontSize: 13,
    lineHeight: '22px',
    tabSize: 4,
  };

  const containerH = isFullscreen ? '100dvh' : (typeof height === 'string' && height.endsWith('px') ? height : '620px');

  return (
    <div
      style={{ height: containerH, display: 'flex', flexDirection: 'column' }}
      className={`bg-[#0d0d16] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl ${isFullscreen ? 'fixed inset-2 z-50' : ''}`}
    >
      {/* ══ Toolbar ══ */}
      <div className="flex flex-wrap items-center justify-between px-3 py-2 bg-[#090910] border-b border-slate-800 gap-2 shrink-0">
        {/* left */}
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
              onChange={e => handleLanguageChange(e.target.value)}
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
              type="text" value={draftTitle}
              onChange={e => setDraftTitle(e.target.value)}
              placeholder="اسم المشروع..."
              className="hidden sm:block bg-slate-900/60 border border-slate-800 text-slate-300 text-xs rounded-lg px-2.5 py-1 w-32 focus:outline-none focus:border-indigo-500"
            />
          )}
        </div>

        {/* right */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowStdin(v => !v)}
            className={`px-2.5 py-1.5 text-xs rounded-lg border transition-colors flex items-center gap-1.5 ${showStdin ? 'bg-indigo-950 border-indigo-500/60 text-indigo-300' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'}`}
          >
            <span>المدخلات</span>
            {showStdin ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
          <button onClick={handleCopy} className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-slate-900 border border-slate-800" title="نسخ">
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
          <button onClick={handleReset} className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg bg-slate-900 border border-slate-800" title="إعادة تعيين">
            <RotateCcw className="w-4 h-4" />
          </button>
          {allowSaveDraft && (
            <button onClick={handleSaveDraft} className="p-1.5 text-slate-400 hover:text-indigo-400 rounded-lg bg-slate-900 border border-slate-800" title="حفظ مسودة">
              <Save className="w-4 h-4" />
            </button>
          )}
          <button onClick={() => setIsFullscreen(v => !v)} className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-slate-900 border border-slate-800">
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            onClick={handleRun} disabled={isRunning}
            className="flex items-center gap-2 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-xs rounded-lg shadow-md shadow-emerald-600/30 transition-all"
          >
            {isRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-white" />}
            <span className="hidden sm:inline">{isRunning ? 'جاري التشغيل...' : 'تشغيل  ⌘↵'}</span>
          </button>
        </div>
      </div>

      {/* ══ Stdin drawer ══ */}
      {showStdin && (
        <div className="px-4 py-3 border-b border-slate-800 bg-slate-950/70 shrink-0">
          <label className="text-xs font-semibold text-indigo-300 mb-1.5 block">
            المدخلات القياسية (stdin) <span className="text-slate-500 font-normal">— سطر لكل مدخل</span>
          </label>
          <textarea
            value={stdin} onChange={e => setStdin(e.target.value)}
            rows={3} dir="ltr" placeholder="أدخل المدخلات هنا..."
            className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs rounded-lg p-2.5 font-mono focus:outline-none focus:border-indigo-500 resize-y"
          />
        </div>
      )}

      {/* ══ Editor + Output ══ */}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'row', overflow: 'hidden' }}>

        {/* ── Code area ── */}
        <div style={{ flex: '1 1 0', display: 'flex', overflow: 'hidden', background: '#0a0a0f', borderRight: '1px solid #1e293b' }}>

          {/* Line numbers */}
          <div
            style={{
              width: 44, flexShrink: 0,
              padding: '12px 8px 12px 4px',
              background: '#090910',
              color: '#475569',
              textAlign: 'right',
              userSelect: 'none',
              overflowY: 'hidden',
              borderRight: '1px solid #1e293b',
              ...monoStyle,
            }}
            aria-hidden="true"
          >
            {Array.from({ length: lineCount }, (_, i) => (
              <div key={i} style={{ lineHeight: '22px', minHeight: 22 }}>{i + 1}</div>
            ))}
          </div>

          {/* Highlight + Textarea overlay */}
          <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
            {/* Syntax-highlighted backdrop */}
            <pre
              ref={highlightRef}
              aria-hidden="true"
              style={{
                position: 'absolute', inset: 0,
                margin: 0, padding: '12px 12px',
                whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                overflowY: 'auto', overflowX: 'auto',
                color: '#D4D4D4',
                pointerEvents: 'none',
                ...monoStyle,
              }}
            >
              <HighlightedCode code={code} lang={language} />
              {/* trailing space so last line has height */}
              {'\n '}
            </pre>

            {/* Invisible editable textarea on top */}
            <textarea
              ref={textareaRef}
              value={code}
              onChange={handleCodeChange}
              onScroll={syncScroll}
              onKeyDown={handleKeyDown}
              dir="ltr"
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              placeholder="// اكتب كودك هنا..."
              style={{
                position: 'absolute', inset: 0,
                margin: 0, padding: '12px 12px',
                width: '100%', height: '100%',
                resize: 'none',
                background: 'transparent',
                color: 'transparent',
                caretColor: '#818CF8',
                border: 'none',
                outline: 'none',
                overflowY: 'auto', overflowX: 'auto',
                whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                ...monoStyle,
              }}
            />
          </div>
        </div>

        {/* ── Output pane ── */}
        <div style={{ width: '42%', flexShrink: 0, display: 'flex', flexDirection: 'column', background: '#080810', overflow: 'hidden' }}>

          {/* Console header */}
          <div className="flex items-center justify-between px-4 py-2 bg-[#090910] border-b border-slate-800 shrink-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
              <TerminalIcon className="w-3.5 h-3.5 text-emerald-400" />
              <span>مخرجات التنفيذ</span>
            </div>
            {executionStats && (
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <Clock className="w-3 h-3 text-indigo-400" />
                <span className="text-slate-400">{executionStats.timeMs}ms</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${isSuccess ? 'bg-emerald-950 text-emerald-400 border-emerald-800' : 'bg-rose-950 text-rose-400 border-rose-800'}`}>
                  {isSuccess ? '✓ نجح' : '✗ خطأ'}
                </span>
              </div>
            )}
          </div>

          {/* Console body */}
          <div
            ref={outputRef}
            dir="ltr"
            style={{
              flex: 1, padding: 16, overflowY: 'auto',
              fontFamily: monoStyle.fontFamily, fontSize: 12, lineHeight: '20px',
            }}
          >
            {isRunning ? (
              <div className="flex items-center gap-2 text-slate-400 animate-pulse">
                <Sparkles className="w-4 h-4 text-indigo-400 animate-spin" />
                <span>جاري التنفيذ على الخادم...</span>
              </div>
            ) : hasOutput ? (
              <div className="space-y-3">
                {output && <pre style={{ color: '#4ade80', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{output}</pre>}
                {errorOutput && (
                  <div>
                    <div className="flex items-center gap-1.5 mb-1.5" style={{ color: '#f87171', fontSize: 11 }}>
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <strong>Error:</strong>
                    </div>
                    <pre style={{ color: '#fca5a5', whiteSpace: 'pre-wrap', wordBreak: 'break-word', background: 'rgba(220,38,38,0.08)', padding: 10, borderRadius: 8, border: '1px solid rgba(220,38,38,0.2)' }}>
                      {errorOutput}
                    </pre>
                    {(errorOutput.includes('EOFError') || errorOutput.includes('EOF when reading')) && (
                      <div className="mt-2 p-2.5 rounded-lg text-xs" style={{ background: 'rgba(217,119,6,0.15)', border: '1px solid rgba(217,119,6,0.3)', color: '#fcd34d' }}>
                        💡 الكود يطلب مدخلات. افتح <strong>المدخلات (stdin)</strong> في الأعلى واكتب القيم ثم أعد التشغيل.
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div style={{ textAlign: 'center', color: '#334155', paddingTop: 48 }}>
                <TerminalIcon className="w-8 h-8 mx-auto mb-3 opacity-30" style={{ color: '#475569' }} />
                <p style={{ fontSize: 12 }}>
                  اضغط <span style={{ color: '#34d399', fontWeight: 700 }}>تشغيل</span> أو{' '}
                  <kbd style={{ background: '#1e293b', color: '#94a3b8', padding: '1px 5px', borderRadius: 4, fontFamily: 'monospace', fontSize: 11 }}>Ctrl+Enter</kbd>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
