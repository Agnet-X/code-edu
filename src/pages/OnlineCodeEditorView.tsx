import React, { useEffect, useState } from 'react';
import { CodeEditor } from '../components/CodeEditor.tsx';
import { api } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { CodeDraft } from '../types.ts';
import {
  Terminal,
  FolderCode,
  FileCode,
  Plus,
  Trash2,
  Sparkles,
  BookOpen
} from 'lucide-react';

const PRACTICE_EXERCISES = [
  {
    title: 'خوارزمية البحث الثنائي (Binary Search)',
    language: 'python',
    code: `def binary_search(arr, target):
    left, right = 0, len(arr) - 1
    while left <= right:
        mid = (left + right) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return -1

numbers = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91]
target = 23
result = binary_search(numbers, target)
print(f"تم العثور على العنصر {target} في الفهرس: {result}")
`
  },
  {
    title: 'حساب متتالية فيبوناتشي (Fibonacci Sequence)',
    language: 'cpp',
    code: `#include <iostream>
#include <vector>

using namespace std;

void generateFibonacci(int n) {
    vector<long long> fib(n);
    if (n > 0) fib[0] = 0;
    if (n > 1) fib[1] = 1;
    
    for (int i = 2; i < n; i++) {
        fib[i] = fib[i - 1] + fib[i - 2];
    }
    
    cout << "أول " << n << " أرقام من متتالية فيبوناتشي:" << endl;
    for (long long x : fib) {
        cout << x << " ";
    }
    cout << endl;
}

int main() {
    generateFibonacci(12);
    return 0;
}
`
  },
  {
    title: 'معالجة المصفوفات وفلترتها (Array Filtering)',
    language: 'javascript',
    code: `const students = [
  { name: "أحمد", score: 88 },
  { name: "سارة", score: 95 },
  { name: "خالد", score: 54 },
  { name: "منى", score: 76 }
];

const highAchievers = students.filter(s => s.score >= 80);
console.log("الطلاب المتفوقون (>= 80%):", highAchievers);
`
  }
];

export const OnlineCodeEditorView: React.FC = () => {
  const { student, isAuthenticated } = useAuth();
  const [drafts, setDrafts] = useState<CodeDraft[]>([]);
  const [selectedCode, setSelectedCode] = useState<string | undefined>(undefined);
  const [selectedLanguage, setSelectedLanguage] = useState<string>('python');
  const [editorKey, setEditorKey] = useState(0);

  const loadDrafts = async () => {
    if (!isAuthenticated || !student) return;
    const res = await api.getCodeDrafts();
    if (res.success && res.data) {
      setDrafts(res.data);
    }
  };

  useEffect(() => {
    loadDrafts();
  }, [isAuthenticated]);

  const handleSelectDraft = (draft: CodeDraft) => {
    setSelectedCode(draft.code);
    setSelectedLanguage(draft.language);
    setEditorKey(prev => prev + 1);
  };

  const handleSelectExercise = (ex: any) => {
    setSelectedCode(ex.code);
    setSelectedLanguage(ex.language);
    setEditorKey(prev => prev + 1);
  };

  const handleNewProject = () => {
    setSelectedCode('');
    setSelectedLanguage('python');
    setEditorKey(prev => prev + 1);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Title Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-3">
            <Terminal className="w-8 h-8 text-emerald-400" />
            <span>محرر الكود وبيئة البرمجة السحابية</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            بيئة سحابية معزولة وآمنة لتشغيل وتجربة لغات بايثون، ++C، وجافاسكريبت مع دعم المدخلات وقياس وقت التنفيذ.
          </p>
        </div>

        <button
          onClick={handleNewProject}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>مشروع جديد</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Sidebar: Saved Drafts & Practice Bank */}
        <div className="lg:col-span-3 space-y-6">
          {/* Saved Drafts */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-lg space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span className="flex items-center gap-1.5">
                <FolderCode className="w-4 h-4 text-indigo-400" />
                مسوداتي المحفوظة
              </span>
              <span className="text-slate-500 text-[10px]">{drafts.length} ملفات</span>
            </div>

            {drafts.length > 0 ? (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {drafts.map(d => (
                  <button
                    key={d.id}
                    onClick={() => handleSelectDraft(d)}
                    className="w-full text-right p-2.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-slate-800/80 text-xs flex items-center justify-between group transition-all"
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      <FileCode className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-400 shrink-0" />
                      <span className="text-slate-300 group-hover:text-white font-medium truncate">
                        {d.title}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-indigo-400 uppercase shrink-0">
                      {d.language}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 text-center py-4">
                لا توجد مسودات محفوظة. اضغط على أيقونة الحفظ داخل المحرر لتخزين كودك.
              </p>
            )}
          </div>

          {/* Preset Exercises */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-lg space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>تطبيقات برمجية جاهزة</span>
            </div>

            <div className="space-y-2">
              {PRACTICE_EXERCISES.map((ex, i) => (
                <button
                  key={i}
                  onClick={() => handleSelectExercise(ex)}
                  className="w-full text-right p-2.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-slate-800/80 text-xs flex items-center justify-between group transition-all"
                >
                  <span className="text-slate-300 group-hover:text-white font-medium line-clamp-1">
                    {ex.title}
                  </span>
                  <span className="text-[10px] font-mono text-emerald-400 uppercase shrink-0">
                    {ex.language}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Main Editor Component */}
        <div className="lg:col-span-9" style={{ minHeight: '650px' }}>
          <CodeEditor
            key={editorKey}
            initialCode={selectedCode}
            initialLanguage={selectedLanguage}
            height="h-full"
            allowSaveDraft={true}
          />
        </div>
      </div>
    </div>
  );
};
