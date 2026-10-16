import React, { useEffect, useState } from 'react';
import { api } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { usePlatform } from '../context/PlatformContext.tsx';
import {
  GraduationCap,
  BookOpen,
  Terminal,
  FileCheck2,
  Trophy,
  Clock,
  PlayCircle,
  ArrowLeft,
  CheckCircle2,
  Bell,
  Sparkles,
  Layers,
  ChevronLeft
} from 'lucide-react';

interface StudentDashboardProps {
  onNavigate: (view: string, param?: string) => void;
}

export const StudentDashboardView: React.FC<StudentDashboardProps> = ({ onNavigate }) => {
  const { student } = useAuth();
  const { settings } = usePlatform();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      setLoading(true);
      const res = await api.getStudentDashboard();
      if (res.success && res.data) {
        setData(res.data);
      }
      setLoading(false);
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-xs text-slate-400 font-medium">جاري تحميل بيانات لوحة التحكم...</p>
      </div>
    );
  }

  const stats = data?.stats || {
    completedLessons: 0,
    totalLessons: 0,
    completionPercentage: 0,
    totalExams: 0,
    completedExams: 0,
    averageScore: 0
  };

  const nextLesson = data?.nextLesson;
  const courses = data?.courses || [];
  const upcomingExams = data?.upcomingExams || [];
  const recentAnnouncements = data?.recentAnnouncements || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Welcome Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-900/60 via-slate-900 to-slate-950 border border-indigo-500/20 p-6 sm:p-8 shadow-2xl">
        <div className="absolute top-0 left-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            {student?.avatar ? (
              <img
                src={student.avatar}
                alt={student.full_name}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-2 border-indigo-400/40 object-cover shadow-lg"
              />
            ) : (
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-indigo-600 flex items-center justify-center text-white text-2xl font-bold shadow-lg">
                {student?.full_name?.charAt(0) || 'ط'}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {student?.student_id || 'طالب مسجل'}
                </span>
                <span className="text-xs text-emerald-400 flex items-center gap-1 font-medium">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  حساب نشط
                </span>
              </div>
              <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight">
                مرحباً بك، {student?.full_name} 👋
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                استمر في رحلتك البرمجية مع {settings?.instructor_name}. أنت تبلي بلاءً حسناً!
              </p>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => onNavigate('code-editor')}
              className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-all shadow-md"
            >
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span>فتح محرر الكود</span>
            </button>
            <button
              onClick={() => onNavigate('materials-library')}
              className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>تصفح المناهج</span>
            </button>
          </div>
        </div>
      </div>

      {/* Real Statistics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-2xl shadow-lg">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold">الدروس المنجزة</span>
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-black text-white">
            {stats.completedLessons} <span className="text-xs font-normal text-slate-400">من {stats.totalLessons}</span>
          </div>
          <div className="w-full bg-slate-800 rounded-full h-1.5 mt-3 overflow-hidden">
            <div
              className="bg-indigo-500 h-1.5 rounded-full transition-all duration-500"
              style={{ width: `${stats.completionPercentage}%` }}
            ></div>
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-2xl shadow-lg">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold">نسبة التقدم الكلي</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-400">
            {stats.completionPercentage}%
          </div>
          <p className="text-[11px] text-slate-500 mt-2">من إجمالي الخطة الدراسية</p>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-2xl shadow-lg">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold">الاختبارات المجتازة</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400">
              <FileCheck2 className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-black text-white">
            {stats.completedExams} <span className="text-xs font-normal text-slate-400">من {stats.totalExams}</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">تم تسليمها وتصحيحها</p>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-2xl shadow-lg">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold">متوسط الدرجات</span>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400">
              <Trophy className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-black text-purple-400">
            {stats.averageScore > 0 ? `${stats.averageScore}%` : '—'}
          </div>
          <p className="text-[11px] text-slate-500 mt-2">التقييم الأكاديمي العام</p>
        </div>
      </div>

      {/* Main Content Layout (2 Columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Col (8 Cols): Continue Learning & Course Progress */}
        <div className="lg:col-span-8 space-y-6">
          {/* Resume Next Lesson Box */}
          {nextLesson ? (
            <div className="bg-gradient-to-l from-indigo-950/50 via-slate-900 to-slate-900 border border-indigo-500/30 rounded-2xl p-6 shadow-xl">
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-400 uppercase tracking-wider mb-2">
                <Sparkles className="w-4 h-4" />
                <span>الدرس التالي في خطتك:</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-white mb-1">{nextLesson.title}</h3>
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span>{nextLesson.course_title}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {nextLesson.duration_minutes} دقيقة
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => onNavigate('lesson-viewer', nextLesson.id)}
                  className="flex items-center justify-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all cursor-pointer shrink-0"
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>متابعة الدرس الآن</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-emerald-950/20 border border-emerald-900/40 rounded-2xl p-6 text-center text-emerald-300">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
              <h3 className="font-bold text-base">رائع! لقد أتممت دراسة جميع الدروس المتاحة حالياً!</h3>
              <p className="text-xs text-slate-400 mt-1">يمكنك مراجعة الدروس السابقة أو حل الاختبارات والمسائل البرمجية.</p>
            </div>
          )}

          {/* Published Courses Cards */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-indigo-400" />
                <span>المسارات التعليمية المتاحة</span>
              </h2>
              <button
                onClick={() => onNavigate('materials-library')}
                className="text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
              >
                <span>عرض الكل</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-4">
              {courses.map((course: any) => (
                <div
                  key={course.id}
                  onClick={() => onNavigate('materials-library', course.id)}
                  className="bg-slate-900/70 border border-slate-800 hover:border-indigo-500/40 rounded-2xl p-5 transition-all cursor-pointer shadow-md hover:shadow-indigo-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4">
                    {course.thumbnail ? (
                      <img
                        src={course.thumbnail}
                        alt={course.title}
                        className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-700"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0 font-bold">
                        <BookOpen className="w-7 h-7" />
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                          {course.level === 'beginner' ? 'مبتدئ' : course.level === 'intermediate' ? 'متوسط' : 'متقدم'}
                        </span>
                        <span className="text-xs text-slate-400">
                          {course.completedCount} من {course.lessonsCount} درس مكتمل
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-white group-hover:text-indigo-300">
                        {course.title}
                      </h3>
                      <p className="text-xs text-slate-400 line-clamp-1 mt-0.5">
                        {course.description}
                      </p>
                    </div>
                  </div>

                  <div className="w-full sm:w-36 shrink-0">
                    <div className="flex items-center justify-between text-xs mb-1 font-semibold">
                      <span className="text-slate-400">التقدم:</span>
                      <span className="text-indigo-400">{course.progressPercentage}%</span>
                    </div>
                    <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-indigo-500 h-2 rounded-full transition-all"
                        style={{ width: `${course.progressPercentage}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Col (4 Cols): Upcoming Exams & Announcements */}
        <div className="lg:col-span-4 space-y-6">
          {/* Upcoming Exams Card */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-amber-400" />
                <span>الاختبارات والتقييمات</span>
              </h2>
              <button
                onClick={() => onNavigate('exams-list')}
                className="text-xs text-indigo-400 hover:underline"
              >
                الكل
              </button>
            </div>

            {upcomingExams.length > 0 ? (
              <div className="space-y-3">
                {upcomingExams.map((ex: any) => (
                  <div
                    key={ex.id}
                    className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs font-bold text-slate-200 line-clamp-1">{ex.title}</h4>
                      {ex.best_score !== null && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 shrink-0">
                          أعلى نتيجة: {ex.best_score}/{ex.total_points}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {ex.time_limit_minutes} دقيقة
                      </span>
                      <span>
                        المحاولات: {ex.attempts_used} / {ex.max_attempts}
                      </span>
                    </div>

                    <button
                      onClick={() => onNavigate('exam-instructions', ex.id)}
                      className="w-full py-1.5 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 text-xs font-semibold rounded-lg transition-all"
                    >
                      {ex.attempts_used > 0 ? 'عرض النتائج أو إعادة المحاولة' : 'بدء الاختبار'}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 text-center py-6">لا توجد اختبارات متاحة حالياً</p>
            )}
          </div>

          {/* Announcements Card */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-indigo-400" />
                <span>لوحة الإعلانات</span>
              </h2>
              <button
                onClick={() => onNavigate('announcements')}
                className="text-xs text-indigo-400 hover:underline"
              >
                الكل
              </button>
            </div>

            {recentAnnouncements.length > 0 ? (
              <div className="space-y-3">
                {recentAnnouncements.map((ann: any) => (
                  <div
                    key={ann.id}
                    className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 text-xs"
                  >
                    <div className="flex items-center gap-1.5 font-bold text-slate-200 mb-1">
                      {ann.is_pinned && <span className="text-amber-400">📌</span>}
                      <span>{ann.title}</span>
                    </div>
                    <p className="text-slate-400 line-clamp-2 leading-relaxed">{ann.content}</p>
                    <div className="text-[10px] text-slate-600 mt-2 font-mono">
                      {ann.published_at?.slice(0, 10)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 text-center py-6">لا توجد إعلانات جديدة</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
