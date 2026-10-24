import React, { useEffect, useState } from 'react';
import { api } from '../services/api.ts';
import { usePlatform } from '../context/PlatformContext.tsx';
import { CodeEditor } from '../components/CodeEditor.tsx';
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Circle,
  PlayCircle,
  BookOpen,
  Clock,
  Terminal,
  FileText,
  Download,
  Share2,
  Paperclip,
  Presentation,
  FileSpreadsheet,
  FileArchive,
  ExternalLink,
  Eye,
  X
} from 'lucide-react';

interface LessonViewerProps {
  lessonId: string;
  onNavigate: (view: string, param?: string) => void;
}

export const LessonViewerView: React.FC<LessonViewerProps> = ({ lessonId, onNavigate }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isCompleted, setIsCompleted] = useState(false);
  const [savingProgress, setSavingProgress] = useState(false);
  const [activeTab, setActiveTab] = useState<'content' | 'resources' | 'editor'>('content');
  const [activePdfPreview, setActivePdfPreview] = useState<{ url: string; title: string } | null>(null);
  const { toast } = usePlatform();

  const fetchLesson = async () => {
    setLoading(true);
    const res = await api.getStudentLesson(lessonId);
    if (res.success && res.data) {
      setData(res.data);
      setIsCompleted(res.data.progress?.completed || false);
    } else {
      toast(res.error || 'فشل تحميل الدرس', 'error');
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchLesson();
  }, [lessonId]);

  const handleToggleComplete = async () => {
    setSavingProgress(true);
    const newStatus = !isCompleted;
    setIsCompleted(newStatus);

    const res = await api.updateLessonProgress(lessonId, { completed: newStatus });
    setSavingProgress(false);

    if (res.success) {
      toast(newStatus ? 'تهانينا! تم تسجيل إتمام الدرس بنجاح' : 'تم تحديث حالة الدرس إلى غير مكتمل', 'success');
    } else {
      setIsCompleted(!newStatus);
      toast('تعذر حفظ التقدم', 'error');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-xs text-slate-400">جاري تجهيز محتوى الدرس...</p>
      </div>
    );
  }

  if (!data?.lesson) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <h2 className="text-lg font-bold text-white mb-2">الدرس غير متاح</h2>
        <p className="text-xs text-slate-400 mb-4">قد يكون الدرس غير منشور أو تم حذفه</p>
        <button
          onClick={() => onNavigate('materials-library')}
          className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold"
        >
          العودة للمكتبة التعليمية
        </button>
      </div>
    );
  }

  const { lesson, course, module, navigation } = data;

  // Convert plain text content to HTML with proper formatting
  // This ensures line breaks and paragraphs are preserved when admin types plain text
  const formatContentToHtml = (content: string): string => {
    if (!content) return '<p>محتوى الدرس قيد التحديث من قبل المدرب.</p>';

    // Normalize Windows line endings (\r\n) to Unix (\n)
    const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

    // Check if content has BLOCK-level HTML tags (meaning admin wrote proper HTML)
    // Only skip conversion if there are real structural HTML tags
    const hasBlockHtml = /<(p|h[1-6]|div|ul|ol|li|table|blockquote|section|article|header|footer)\b/i.test(normalized);
    if (hasBlockHtml) {
      return normalized;
    }

    // Content is plain text (or has only inline tags like <br>, <b>, <strong>, etc.)
    // Remove any existing <br> tags first so we don't double them
    const cleanText = normalized.replace(/<br\s*\/?>/gi, '\n');

    // Split by double newlines to create paragraphs
    const paragraphs = cleanText.split(/\n\s*\n/);

    if (paragraphs.length === 1) {
      // Single paragraph - convert all \n to <br>
      const formatted = cleanText.trim().replace(/\n/g, '<br>');
      return formatted ? `<p style="white-space:pre-wrap">${formatted}</p>` : '<p>محتوى الدرس قيد التحديث من قبل المدرب.</p>';
    }

    return paragraphs
      .map(paragraph => {
        const formatted = paragraph.trim().replace(/\n/g, '<br>');
        return formatted ? `<p>${formatted}</p>` : '';
      })
      .filter(p => p !== '')
      .join('\n');
  };

  // Extract YouTube ID if applicable
  const getEmbedUrl = (url: string) => {
    if (!url) return null;
    if (url.includes('youtube.com') || url.includes('youtu.be')) {
      const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
      const match = url.match(regExp);
      if (match && match[2].length === 11) {
        return `https://www.youtube.com/embed/${match[2]}?rel=0&modestbranding=1`;
      }
    }
    return url;
  };

  const embedUrl = getEmbedUrl(lesson.video_url);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Breadcrumbs & Navigation Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-2 text-xs text-slate-400 overflow-x-auto whitespace-nowrap">
          <button
            onClick={() => onNavigate('materials-library')}
            className="hover:text-white flex items-center gap-1 font-semibold"
          >
            <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
            <span>{course?.title || 'المناهج'}</span>
          </button>
          <span>/</span>
          <span className="text-slate-500">{module?.title}</span>
          <span>/</span>
          <span className="text-indigo-400 font-bold">{lesson.title}</span>
        </div>

        {/* Completion Checkmark & Progress button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={handleToggleComplete}
            disabled={savingProgress}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-md ${
              isCompleted
                ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-600/30'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/30'
            }`}
          >
            {isCompleted ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>تم إتمام الدرس بنجاح ✓</span>
              </>
            ) : (
              <>
                <Circle className="w-4 h-4" />
                <span>تعيين الدرس كمكتمل</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Lesson Title & Info */}
      <div>
        <div className="flex items-center gap-3 text-xs text-slate-400 mb-1.5">
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            مدة الدرس: {lesson.duration_minutes} دقيقة
          </span>
          <span>•</span>
          <span className="text-slate-500">لغة الشرح: العربية</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-white">{lesson.title}</h1>
        {lesson.description && (
          <p className="text-sm text-slate-400 mt-1">{lesson.description}</p>
        )}
      </div>

      {/* Video Player Component */}
      {lesson.video_url && (
        <div className="relative w-full aspect-video rounded-3xl overflow-hidden bg-black border border-slate-800 shadow-2xl">
          {embedUrl?.includes('youtube.com/embed') ? (
            <iframe
              src={embedUrl}
              title={lesson.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full border-0"
            ></iframe>
          ) : (
            <video
              src={lesson.video_url}
              controls
              className="w-full h-full object-contain"
            >
              متصفحك لا يدعم تشغيل الفيديو المباشر.
            </video>
          )}
        </div>
      )}

      {/* Tabs: Rich Explanation, PDF/PPTX Resources & Interactive Code Sandbox */}
      <div className="flex border-b border-slate-800 space-x-2 space-x-reverse overflow-x-auto">
        <button
          onClick={() => setActiveTab('content')}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition-all shrink-0 cursor-pointer ${
            activeTab === 'content'
              ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>الشرح والمادة العلمية</span>
        </button>

        <button
          onClick={() => setActiveTab('resources')}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition-all shrink-0 cursor-pointer ${
            activeTab === 'resources'
              ? 'border-amber-500 text-amber-400 bg-amber-500/5'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <Paperclip className="w-4 h-4 text-amber-400" />
          <span>الملفات والعروض التقديمية (PDF / PPTX)</span>
          {lesson.resources && lesson.resources.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[11px] font-bold border border-amber-500/30">
              {lesson.resources.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('editor')}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition-all shrink-0 cursor-pointer ${
            activeTab === 'editor'
              ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <Terminal className="w-4 h-4 text-emerald-400" />
          <span>محرر الكود والتطبيق العملي</span>
        </button>
      </div>

      {/* Tab 1: Lesson Rich Content */}
      {activeTab === 'content' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          <div
            className="prose prose-invert prose-indigo max-w-none text-slate-300 leading-loose text-sm sm:text-base space-y-4 font-['Cairo',sans-serif]"
            dangerouslySetInnerHTML={{ __html: formatContentToHtml(lesson.content_rich) }}
          />

          {/* Quick links to attached PDF/PPTX if available */}
          {lesson.resources && lesson.resources.length > 0 && (
            <div className="mt-8 p-5 bg-slate-950 border border-amber-500/20 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
                  <Paperclip className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">
                    يوجد {lesson.resources.length} ملف ومرفق تعليمي (PDF / بوربوينت) مع هذا الدرس
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    يمكنك قراءة ملفات الـ PDF مباشرة أو تنزيل العروض التقديمية والملخصات.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveTab('resources')}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-amber-600/30 transition-all shrink-0 cursor-pointer"
              >
                عرض الملفات والمرفقات
              </button>
            </div>
          )}

          {/* If there's starter code, show quick launch banner */}
          {lesson.starter_code && (
            <div className="mt-4 p-6 bg-slate-950 border border-indigo-500/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-indigo-400" />
                  <span>تطبيق عملي مخصص لهذا الدرس</span>
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  يمكنك تشغيل الكود وتعديله وتجربة النتائج فوراً داخل بيئة التطوير.
                </p>
              </div>
              <button
                onClick={() => setActiveTab('editor')}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/30 transition-all shrink-0 cursor-pointer"
              >
                فتح الكود في المحرر
              </button>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Attached Resources, PDFs & Presentations (PPTX) */}
      {activeTab === 'resources' && (
        <div className="space-y-6">
          {/* Active PDF Inline Viewer */}
          {activePdfPreview && (
            <div className="bg-slate-900 border border-indigo-500/40 rounded-3xl p-5 shadow-2xl space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-rose-400" />
                  <h3 className="font-bold text-white text-sm">
                    معاينة وقراءة الملف: {activePdfPreview.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={activePdfPreview.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>فتح بنافذة جديدة</span>
                  </a>
                  <button
                    onClick={() => setActivePdfPreview(null)}
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl"
                    title="إغلاق المعاينة"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="w-full h-[650px] rounded-2xl overflow-hidden bg-slate-950 border border-slate-800">
                <iframe
                  src={activePdfPreview.url}
                  title={activePdfPreview.title}
                  className="w-full h-full border-0"
                />
              </div>
            </div>
          )}

          {/* Resources Grid */}
          {!lesson.resources || lesson.resources.length === 0 ? (
            <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-12 text-center">
              <Paperclip className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <h3 className="text-base font-bold text-white mb-1">لا توجد ملفات مرفقة لهذا الدرس حالياً</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                يقوم المهندس برفع الشروحات البرمجية والأكواد، وسيتم إضافة ملخصات وعروض توضيحية عند توفرها.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <Paperclip className="w-4 h-4 text-amber-400" />
                  <span>المستندات والعروض التقديمية المرفقة ({lesson.resources.length})</span>
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {lesson.resources.map((res: any, idx: number) => {
                  const isPdf = res.file_type?.toLowerCase() === 'pdf' || res.file_url?.toLowerCase().endsWith('.pdf');
                  const isPpt = res.file_type?.toLowerCase().includes('ppt') || res.file_url?.toLowerCase().includes('.ppt');
                  const isDoc = res.file_type?.toLowerCase().includes('doc') || res.file_url?.toLowerCase().includes('.doc');
                  const isZip = res.file_type?.toLowerCase().includes('zip') || res.file_url?.toLowerCase().includes('.rar');

                  return (
                    <div
                      key={res.id || idx}
                      className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition-all shadow-lg flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="p-3 rounded-2xl shrink-0 bg-slate-950 border border-slate-800">
                          {isPdf ? (
                            <FileText className="w-6 h-6 text-rose-400" />
                          ) : isPpt ? (
                            <Presentation className="w-6 h-6 text-amber-400" />
                          ) : isDoc ? (
                            <FileText className="w-6 h-6 text-blue-400" />
                          ) : isZip ? (
                            <FileArchive className="w-6 h-6 text-purple-400" />
                          ) : (
                            <FileText className="w-6 h-6 text-slate-400" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                                isPdf
                                  ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                  : isPpt
                                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                  : isDoc
                                  ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {isPdf ? 'PDF مستند' : isPpt ? 'PowerPoint عرض' : isDoc ? 'Word مستند' : 'ملف مرفق'}
                            </span>
                            {res.file_size && (
                              <span className="text-[11px] text-slate-500 font-mono">
                                {(res.file_size / (1024 * 1024)).toFixed(1)} MB
                              </span>
                            )}
                          </div>

                          <h4 className="font-bold text-white text-sm mt-1.5 line-clamp-2">
                            {res.title || 'مرفق تعليمي للدرس'}
                          </h4>
                          <p className="text-xs text-slate-400 mt-1">
                            {isPdf
                              ? 'ملف PDF قابل للقراءة المباشرة والتحميل'
                              : isPpt
                              ? 'عرض تقديمي وسلايدات للشرح (PowerPoint / Slides)'
                              : 'ملف تعليمي مساعد مخصص لهذا الدرس'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-3 border-t border-slate-800/80">
                        {isPdf && (
                          <button
                            onClick={() => setActivePdfPreview({ url: res.file_url, title: res.title })}
                            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 rounded-xl text-xs font-bold transition-all cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>معاينة وقراءة داخل المنصة</span>
                          </button>
                        )}

                        <a
                          href={res.file_url}
                          download
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl text-xs font-bold transition-all ${
                            isPdf
                              ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                              : 'flex-1 bg-amber-600 hover:bg-amber-500 text-white shadow-md shadow-amber-600/20'
                          }`}
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>تحميل الملف</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Interactive Code Editor */}
      {activeTab === 'editor' && (
        <div className="space-y-4">
          <div className="p-3 bg-slate-900/60 border border-slate-800 rounded-xl text-xs text-slate-400 flex items-center justify-between">
            <span>بيئة تطبيقية تفاعلية لتجربة الأكواد المرتبطة بالدرس:</span>
            <span className="font-mono text-indigo-400 font-semibold">{lesson.code_language || 'python'}</span>
          </div>
          <CodeEditor
            initialCode={data.progress?.saved_code || lesson.starter_code}
            initialLanguage={lesson.code_language || 'python'}
            height="h-[600px]"
            allowSaveDraft={true}
          />
        </div>
      )}

      {/* Bottom Navigation: Previous & Next Lesson */}
      <div className="flex items-center justify-between pt-6 border-t border-slate-800">
        {navigation.prevLesson ? (
          <button
            onClick={() => onNavigate('lesson-viewer', navigation.prevLesson.id)}
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl text-xs font-bold transition-all"
          >
            <ArrowRight className="w-4 h-4" />
            <div className="text-right">
              <div className="text-[10px] text-slate-500">الدرس السابق</div>
              <div className="line-clamp-1">{navigation.prevLesson.title}</div>
            </div>
          </button>
        ) : (
          <div></div>
        )}

        {navigation.nextLesson ? (
          <button
            onClick={() => onNavigate('lesson-viewer', navigation.nextLesson.id)}
            className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-indigo-600/30 cursor-pointer"
          >
            <div className="text-left">
              <div className="text-[10px] text-indigo-200">الدرس التالي</div>
              <div className="line-clamp-1">{navigation.nextLesson.title}</div>
            </div>
            <ArrowLeft className="w-4 h-4" />
          </button>
        ) : (
          <button
            onClick={() => onNavigate('materials-library')}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all"
          >
            العودة لقائمة المسارات
          </button>
        )}
      </div>
    </div>
  );
};
