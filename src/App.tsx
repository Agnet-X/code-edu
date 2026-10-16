import React, { useState, useEffect } from 'react';
import { PlatformProvider, usePlatform } from './context/PlatformContext.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { ToastContainer } from './components/ToastContainer.tsx';
import { AdminSidebar } from './components/AdminSidebar.tsx';

// Public & Student Pages
import { LoginView } from './pages/LoginView.tsx';
import { RegisterView } from './pages/RegisterView.tsx';
import { StudentDashboardView } from './pages/StudentDashboardView.tsx';
import { MaterialsLibraryView } from './pages/MaterialsLibraryView.tsx';
import { LessonViewerView } from './pages/LessonViewerView.tsx';
import { OnlineCodeEditorView } from './pages/OnlineCodeEditorView.tsx';
import { ExamsListView } from './pages/ExamsListView.tsx';
import { ExamAttemptView } from './pages/ExamAttemptView.tsx';
import { ExamResultView } from './pages/ExamResultView.tsx';
import { StudentProfileView } from './pages/StudentProfileView.tsx';
import { AnnouncementsView } from './pages/AnnouncementsView.tsx';

// Admin Pages
import { AdminDashboardView } from './pages/AdminDashboardView.tsx';
import { AdminStudentsView } from './pages/AdminStudentsView.tsx';
import { AdminCoursesView } from './pages/AdminCoursesView.tsx';
import { AdminFilesView } from './pages/AdminFilesView.tsx';
import { AdminExamsView } from './pages/AdminExamsView.tsx';
import { AdminGradingView } from './pages/AdminGradingView.tsx';
import { AdminAnnouncementsView } from './pages/AdminAnnouncementsView.tsx';
import { AdminSettingsView } from './pages/AdminSettingsView.tsx';
import { AdminSecurityView } from './pages/AdminSecurityView.tsx';
import { AdminReportsBackupView } from './pages/AdminReportsBackupView.tsx';

const AppContent: React.FC = () => {
  const { role, isAuthenticated, isLoading } = useAuth();
  const [currentView, setCurrentView] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('edu_current_view');
      if (saved && saved !== 'login' && saved !== 'register') {
        return saved;
      }
      const savedRole = localStorage.getItem('edu_user_role');
      if (savedRole === 'admin') return 'admin-dashboard';
    } catch {}
    return 'student-dashboard';
  });

  const [viewParam, setViewParam] = useState<string>(() => {
    try {
      return localStorage.getItem('edu_view_param') || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        setCurrentView('login');
      } else {
        // Logged-in user: only redirect if on login/register pages
        if (currentView === 'login' || currentView === 'register') {
          const saved = localStorage.getItem('edu_current_view');
          if (saved && saved !== 'login' && saved !== 'register') {
            setCurrentView(saved);
          } else {
            setCurrentView(role === 'admin' ? 'admin-dashboard' : 'student-dashboard');
          }
        }
      }
    }
  }, [isAuthenticated, role, isLoading]);

  const handleNavigate = (view: string, param: string = '') => {
    setCurrentView(view);
    setViewParam(param);
    try {
      if (view !== 'login' && view !== 'register') {
        localStorage.setItem('edu_current_view', view);
        localStorage.setItem('edu_view_param', param);
      }
    } catch {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-3 text-slate-100">
        <div className="w-12 h-12 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-xs font-bold text-slate-400">جاري تشغيل منصة كود إديو...</p>
      </div>
    );
  }

  const isAdminSection = currentView.startsWith('admin-');

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100 font-['Cairo',sans-serif]">
      {/* Global Top Navbar */}
      <Navbar currentView={currentView} onNavigate={handleNavigate} />

      {/* Admin Preview Mode Banner */}
      {role === 'admin' && !isAdminSection && currentView !== 'login' && (
        <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-950 border-b border-indigo-500/40 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-indigo-200">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>
              أنت الآن في <strong>وضع معاينة واجهة الطلاب</strong> (تشاهد الدروس والمناهج والمكتبة كما تظهر للطالب تماماً).
            </span>
          </div>
          <button
            onClick={() => handleNavigate('admin-dashboard')}
            className="px-3.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
          >
            العودة للوحة تحكم المشرف ↩
          </button>
        </div>
      )}

      {/* Main View Router */}
      <main className="flex-1">
        {isAdminSection && role === 'admin' ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="flex flex-col lg:flex-row gap-8">
              {/* Admin Sidebar Navigation */}
              <AdminSidebar currentTab={currentView} onSelectTab={handleNavigate} />

              {/* Admin Main Workspace */}
              <div className="flex-1 min-w-0">
                {currentView === 'admin-dashboard' && <AdminDashboardView onNavigateTab={handleNavigate} />}
                {currentView === 'admin-students' && <AdminStudentsView />}
                {currentView === 'admin-courses' && <AdminCoursesView />}
                {currentView === 'admin-files' && <AdminFilesView />}
                {currentView === 'admin-exams' && <AdminExamsView />}
                {currentView === 'admin-grading' && <AdminGradingView />}
                {currentView === 'admin-announcements' && <AdminAnnouncementsView />}
                {currentView === 'admin-settings' && <AdminSettingsView />}
                {currentView === 'admin-security' && <AdminSecurityView />}
                {currentView === 'admin-reports-backup' && <AdminReportsBackupView />}
              </div>
            </div>
          </div>
        ) : (
          <div>
            {currentView === 'login' && <LoginView onNavigate={handleNavigate} />}
            {currentView === 'register' && <RegisterView onNavigate={handleNavigate} />}
            {currentView === 'student-dashboard' && <StudentDashboardView onNavigate={handleNavigate} />}
            {currentView === 'materials-library' && <MaterialsLibraryView onNavigate={handleNavigate} selectedCourseId={viewParam} />}
            {currentView === 'lesson-viewer' && <LessonViewerView lessonId={viewParam || 'les_py_1'} onNavigate={handleNavigate} />}
            {currentView === 'code-editor' && <OnlineCodeEditorView />}
            {currentView === 'exams-list' && <ExamsListView onNavigate={handleNavigate} />}
            {(currentView === 'exam-attempt' || currentView === 'exam-instructions') && (
              <ExamAttemptView examId={viewParam || 'ex_py_midterm'} onNavigate={handleNavigate} />
            )}
            {currentView === 'exam-result' && <ExamResultView attemptId={viewParam} onNavigate={handleNavigate} />}
            {currentView === 'student-profile' && <StudentProfileView />}
            {currentView === 'announcements' && <AnnouncementsView />}
          </div>
        )}
      </main>

      {/* Footer */}
      <Footer onNavigate={handleNavigate} />

      {/* Global Toast Container */}
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <PlatformProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </PlatformProvider>
  );
}
