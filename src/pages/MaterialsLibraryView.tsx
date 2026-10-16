import React, { useEffect, useState } from 'react';
import { api } from '../services/api.ts';
import { Course } from '../types.ts';
import {
  BookOpen,
  Search,
  CheckCircle2,
  PlayCircle,
  Clock,
  Code2,
  Layers,
  ChevronDown,
  ChevronUp,
  FileText,
  Download,
  Eye,
  FileSpreadsheet,
  Presentation,
  FileArchive,
  Film,
  File,
  X,
  ExternalLink,
  Sparkles,
  FolderOpen
} from 'lucide-react';

interface MaterialsLibraryProps {
  onNavigate: (view: string, param?: string) => void;
  selectedCourseId?: string;
}

export const MaterialsLibraryView: React.FC<MaterialsLibraryProps> = ({ onNavigate, selectedCourseId }) => {
  const [activeTab, setActiveTab] = useState<'courses' | 'books'>('courses');
  const [courses, setCourses] = useState<Course[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [materialsLoading, setMaterialsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterLevel, setFilterLevel] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [previewFile, setPreviewFile] = useState<{ url: string; title: string; type: string } | null>(null);

  const loadCourses = async () => {
    setLoading(true);
    const res = await api.getStudentCourses();
    if (res.success && res.data) {
      setCourses(res.data);
      const exp: Record<string, boolean> = {};
      res.data.forEach(c => {
        c.modules?.forEach(m => {
          exp[m.id] = true;
        });
      });
      setExpandedModules(exp);
    }
    setLoading(false);
  };

  const loadMaterials = async () => {
    setMaterialsLoading(true);
    const res = await api.getStudentMaterials();
    if (res.success && res.data) {
      setMaterials(res.data);
    }
    setMaterialsLoading(false);
  };

  useEffect(() => {
    loadCourses();
    loadMaterials();
  }, []);

  const toggleModule = (id: string) => {
    setExpandedModules(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredCourses = courses.filter(c => {
    if (filterLevel !== 'all' && c.level !== filterLevel) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const courseMatch = c.title.toLowerCase().includes(q) || c.description.toLowerCase().includes(q);
    const lessonMatch = c.modules?.some(m => m.lessons?.some(l => l.title.toLowerCase().includes(q) || l.description.toLowerCase().includes(q)));
    return courseMatch || lessonMatch;
  });

  const filteredMaterials = materials.filter(m => {
    if (filterType !== 'all') {
      const ext = m.file_type?.toLowerCase() || '';
      if (filterType === 'pdf' && !ext.includes('pdf')) return false;
      if (filterType === 'slides' && !ext.includes('ppt')) return false;
      if (filterType === 'docs' && !ext.includes('doc')) return false;
      if (filterType === 'media' && !['mp4', 'mov', 'png', 'jpg', 'jpeg'].includes(ext)) return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      m.title.toLowerCase().includes(q) ||
      (m.source_title && m.source_title.toLowerCase().includes(q)) ||
      (m.course_title && m.course_title.toLowerCase().includes(q))
    );
  });

  const getFileIcon = (ext: string = '') => {
    const e = ext.toLowerCase();
    if (e.includes('pdf')) return <FileText className="w-6 h-6 text-rose-400" />;
    if (e.includes('ppt')) return <Presentation className="w-6 h-6 text-amber-400" />;
    if (e.includes('doc')) return <FileText className="w-6 h-6 text-blue-400" />;
    if (e.includes('xls')) return <FileSpreadsheet className="w-6 h-6 text-emerald-400" />;
    if (e.includes('zip') || e.includes('rar')) return <FileArchive className="w-6 h-6 text-orange-400" />;
    if (['mp4', 'webm', 'mov'].includes(e)) return <Film className="w-6 h-6 text-purple-400" />;
    return <File className="w-6 h-6 text-indigo-400" />;
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes || bytes === 0) return '';
    const mb = bytes / (1024 * 1024);
    if (mb >= 1) return `${mb.toFixed(1)} MB`;
    return `${Math.round(bytes / 1024)} KB`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-3">
            <BookOpen className="w-8 h-8 text-indigo-500" />
            <span>المكتبة التعليمية والمناهج والكتب</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            المنهج الدراسي المتكامل، شروحات الدروس، ومكتبة الكتب والمذكرات والمرفقات القابلة للتحميل.
          </p>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={activeTab === 'courses' ? 'بحث في الدروس والمواضيع...' : 'بحث في الكتب والمذكرات...'}
              className="w-full pr-9 pl-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {activeTab === 'courses' ? (
            <select
              value={filterLevel}
              onChange={(e) => setFilterLevel(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-xs text-slate-300 rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500"
            >
              <option value="all">جميع المستويات</option>
              <option value="beginner">مبتدئ</option>
              <option value="intermediate">متوسط</option>
              <option value="advanced">متقدم</option>
            </select>
          ) : (
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-xs text-slate-300 rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500"
            >
              <option value="all">جميع أنواع الملفات</option>
              <option value="pdf">كتب ومذكرات PDF</option>
              <option value="slides">عروض تقديمية (PowerPoint)</option>
              <option value="docs">مستندات Word</option>
              <option value="media">وسائط وفيديوهات</option>
            </select>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('courses')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
            activeTab === 'courses'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>المسارات والدروس التعليمية ({courses.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('books')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
            activeTab === 'books'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>مكتبة الكتب والمذكرات والمرفقات ({materials.length})</span>
        </button>
      </div>

      {/* TAB 1: COURSES & LESSONS */}
      {activeTab === 'courses' && (
        <>
          {loading ? (
            <div className="min-h-[40vh] flex flex-col items-center justify-center gap-3">
              <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
              <p className="text-xs text-slate-400">جاري تحميل المناهج الدراسية...</p>
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="text-center py-16 bg-slate-900/40 rounded-3xl border border-slate-800 space-y-3">
              <Layers className="w-12 h-12 text-slate-600 mx-auto" />
              <h3 className="text-base font-bold text-white">لم يتم العثور على مسارات تطابق بحثك</h3>
              <p className="text-xs text-slate-400">جرب تغيير كلمات البحث أو تصفية المستويات</p>
            </div>
          ) : (
            <div className="space-y-10">
              {filteredCourses.map(course => (
                <div
                  key={course.id}
                  className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6"
                >
                  {/* Course Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
                    <div className="flex items-start gap-4">
                      {course.thumbnail ? (
                        <img
                          src={course.thumbnail}
                          alt={course.title}
                          className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0 font-bold">
                          <BookOpen className="w-8 h-8" />
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                            {course.level === 'beginner' ? 'المستوى: مبتدئ' : course.level === 'intermediate' ? 'المستوى: متوسط' : 'المستوى: متقدم'}
                          </span>
                          <span className="text-xs text-slate-400">
                            {course.completed_lessons || 0} من {course.total_lessons || 0} درساً مكتملاً
                          </span>
                        </div>
                        <h2 className="text-xl sm:text-2xl font-black text-white">{course.title}</h2>
                        <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed max-w-3xl">
                          {course.description}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 w-full sm:w-44">
                      <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                        <span className="text-slate-400">الإنجاز:</span>
                        <span className="text-indigo-400">{course.progress_percent || 0}%</span>
                      </div>
                      <div className="w-full bg-slate-950 rounded-full h-2.5 overflow-hidden border border-slate-800">
                        <div
                          className="bg-gradient-to-l from-indigo-500 to-cyan-400 h-2.5 rounded-full transition-all"
                          style={{ width: `${course.progress_percent || 0}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>

                  {/* Modules & Lessons */}
                  <div className="space-y-4">
                    {course.modules?.map(module => (
                      <div
                        key={module.id}
                        className="border border-slate-800/80 rounded-2xl bg-slate-950/60 overflow-hidden"
                      >
                        {/* Module Header */}
                        <button
                          onClick={() => toggleModule(module.id)}
                          className="w-full flex items-center justify-between p-4 text-right bg-slate-950 hover:bg-slate-900 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400">
                              <Layers className="w-4 h-4" />
                            </div>
                            <div>
                              <h3 className="text-sm sm:text-base font-bold text-slate-200">
                                {module.title}
                              </h3>
                              {module.description && (
                                <p className="text-xs text-slate-500 mt-0.5">{module.description}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3 text-xs text-slate-400">
                            <span>{module.lessons?.length || 0} دروس</span>
                            {expandedModules[module.id] ? (
                              <ChevronUp className="w-4 h-4 text-slate-400" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-slate-400" />
                            )}
                          </div>
                        </button>

                        {/* Lessons list inside Module */}
                        {expandedModules[module.id] && (
                          <div className="p-3 divide-y divide-slate-850 bg-slate-900/30">
                            {module.lessons?.map(lesson => (
                              <div
                                key={lesson.id}
                                className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 hover:bg-slate-800/40 rounded-xl transition-all gap-3"
                              >
                                <div className="flex items-start sm:items-center gap-3">
                                  <div className="mt-0.5 sm:mt-0">
                                    {lesson.is_completed ? (
                                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                                    ) : (
                                      <div className="w-5 h-5 rounded-full border-2 border-slate-700 shrink-0"></div>
                                    )}
                                  </div>
                                  <div>
                                    <h4 className="text-sm font-bold text-slate-200 hover:text-indigo-400">
                                      {lesson.title}
                                    </h4>
                                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 mt-1">
                                      <span className="flex items-center gap-1">
                                        <Clock className="w-3 h-3 text-slate-500" />
                                        {lesson.duration_minutes} دقيقة
                                      </span>
                                      {lesson.has_video && (
                                        <span className="text-cyan-400 flex items-center gap-1">
                                          <PlayCircle className="w-3 h-3" />
                                          فيديو تعليمي
                                        </span>
                                      )}
                                      {lesson.has_code && (
                                        <span className="text-amber-400 flex items-center gap-1 font-mono">
                                          <Code2 className="w-3 h-3" />
                                          تطبيق برمجي
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <button
                                  onClick={() => onNavigate('lesson-viewer', lesson.id)}
                                  className="self-end sm:self-center flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg transition-all shadow-sm cursor-pointer"
                                >
                                  <PlayCircle className="w-3.5 h-3.5" />
                                  <span>{lesson.is_completed ? 'مراجعة الدرس' : 'بدء الدرس'}</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* TAB 2: BOOKS & DOWNLOADABLE MATERIALS */}
      {activeTab === 'books' && (
        <div className="space-y-6">
          {materialsLoading ? (
            <div className="min-h-[40vh] flex flex-col items-center justify-center gap-3">
              <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
              <p className="text-xs text-slate-400">جاري فحص وتجهيز مكتبة الكتب والمذكرات...</p>
            </div>
          ) : filteredMaterials.length === 0 ? (
            <div className="text-center py-16 bg-slate-900/40 rounded-3xl border border-slate-800 space-y-3">
              <FolderOpen className="w-12 h-12 text-slate-600 mx-auto" />
              <h3 className="text-base font-bold text-white">لا توجد كتب أو مذكرات مرفوعة حالياً</h3>
              <p className="text-xs text-slate-400">
                يمكن للمدرب رفع الكتب وملفات الـ PDF والمذكرات من لوحة المشرف لتظهر هنا فوراً لجميع الطلاب.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredMaterials.map(mat => {
                const isPdf = mat.file_type?.toLowerCase().includes('pdf') || mat.file_url?.toLowerCase().includes('.pdf');
                const isImage = ['png', 'jpg', 'jpeg', 'webp'].some(ext => mat.file_type?.toLowerCase().includes(ext) || mat.file_url?.toLowerCase().includes(ext));

                return (
                  <div
                    key={mat.id}
                    className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition-all flex flex-col justify-between shadow-lg hover:shadow-indigo-500/5 group"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 group-hover:border-indigo-500/30 transition-colors">
                          {getFileIcon(mat.file_type)}
                        </div>

                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-800 uppercase">
                          {mat.file_type || 'ملف'}
                        </span>
                      </div>

                      <h3 className="text-sm font-bold text-white line-clamp-2 leading-relaxed mb-1" title={mat.title}>
                        {mat.title}
                      </h3>

                      <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-4">
                        <span>{mat.course_title || mat.source_title}</span>
                        {mat.file_size > 0 && (
                          <>
                            <span>•</span>
                            <span className="font-mono">{formatFileSize(mat.file_size)}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-3 border-t border-slate-800/80">
                      {(isPdf || isImage) && (
                        <button
                          onClick={() => setPreviewFile({ url: mat.file_url, title: mat.title, type: isPdf ? 'pdf' : 'image' })}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-indigo-400" />
                          <span>قراءة ومعاينة</span>
                        </button>
                      )}

                      <a
                        href={mat.file_url}
                        download
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>تحميل</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Preview Modal for PDFs & Images */}
      {previewFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-5xl h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
              <div className="flex items-center gap-3">
                <FileText className="w-5 h-5 text-indigo-400" />
                <h3 className="text-sm font-bold text-white truncate max-w-xl">{previewFile.title}</h3>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={previewFile.url}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                  title="فتح في علامة تبويب جديدة"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  onClick={() => setPreviewFile(null)}
                  className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 bg-slate-950 p-2 overflow-hidden">
              {previewFile.type === 'pdf' ? (
                <iframe
                  src={previewFile.url}
                  className="w-full h-full rounded-2xl border border-slate-800 bg-white"
                  title={previewFile.title}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-4">
                  <img
                    src={previewFile.url}
                    alt={previewFile.title}
                    className="max-w-full max-h-full rounded-2xl object-contain shadow-2xl"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
