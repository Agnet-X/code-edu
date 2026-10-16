import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { usePlatform } from '../context/PlatformContext.tsx';
import {
  Code2,
  BookOpen,
  Terminal,
  FileCheck2,
  Bell,
  User,
  LogOut,
  LayoutDashboard,
  Shield,
  Menu,
  X,
  GraduationCap
} from 'lucide-react';

interface NavbarProps {
  currentView: string;
  onNavigate: (view: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentView, onNavigate }) => {
  const { isAuthenticated, role, student, admin, logout } = useAuth();
  const { settings } = usePlatform();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = role === 'student' ? [
    { id: 'student-dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
    { id: 'materials-library', label: 'المكتبة والدروس', icon: BookOpen },
    { id: 'code-editor', label: 'محرر الكود البرمجي', icon: Terminal },
    { id: 'exams-list', label: 'الاختبارات والتقييمات', icon: FileCheck2 },
    { id: 'announcements', label: 'الإعلانات', icon: Bell },
    { id: 'student-profile', label: 'الملف الشخصي', icon: User }
  ] : role === 'admin' ? [
    { id: 'admin-dashboard', label: 'لوحة المشرف', icon: Shield },
    { id: 'admin-courses', label: 'المناهج والدروس', icon: BookOpen },
    { id: 'materials-library', label: 'معاينة المكتبة والكتب 👁️', icon: BookOpen },
    { id: 'admin-students', label: 'إدارة الطلاب', icon: GraduationCap },
    { id: 'admin-exams', label: 'الاختبارات', icon: FileCheck2 },
    { id: 'code-editor', label: 'محرر الكود', icon: Terminal },
    { id: 'admin-settings', label: 'الإعدادات والأمان', icon: LayoutDashboard }
  ] : [
    { id: 'login', label: 'تسجيل الدخول', icon: User },
    { id: 'register', label: 'تسجيل طالب جديد', icon: GraduationCap },
    { id: 'announcements', label: 'الإعلانات', icon: Bell }
  ];

  const handleItemClick = (id: string) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => onNavigate(role === 'admin' ? 'admin-dashboard' : role === 'student' ? 'student-dashboard' : 'login')}>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/20 text-white font-bold">
              <Code2 className="w-6 h-6" />
            </div>
            <div>
              <span className="font-extrabold text-base sm:text-lg tracking-tight bg-gradient-to-r from-white via-slate-100 to-indigo-200 bg-clip-text text-transparent">
                {settings?.platform_name || 'CodeEdu Pro'}
              </span>
              <div className="flex items-center gap-1.5 text-[11px] text-indigo-400 font-medium">
                <span>{settings?.instructor_name}</span>
                {role === 'admin' && (
                  <span className="bg-amber-500/20 text-amber-300 px-1.5 py-0.2 rounded text-[10px] font-semibold border border-amber-500/30">
                    مشرف المنصة
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = currentView === item.id || (currentView.startsWith(item.id));
              return (
                <button
                  key={item.id}
                  onClick={() => handleItemClick(item.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-indigo-600/15 text-indigo-400 border border-indigo-500/30 shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* User Status / Actions */}
          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated ? (
              <div className="flex items-center gap-3 pr-2 border-r border-slate-800">
                <div className="text-left flex items-center gap-2.5">
                  <div className="text-right">
                    <div className="text-xs font-semibold text-slate-200">
                      {role === 'admin' ? admin?.full_name : student?.full_name}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      {role === 'student' ? student?.student_id : 'صلاحيات المشرف'}
                    </div>
                  </div>
                  {student?.avatar ? (
                    <img src={student.avatar} alt="Avatar" className="w-8 h-8 rounded-full border border-indigo-500/40 object-cover" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-300 text-xs font-bold">
                      {role === 'admin' ? 'م' : (student?.full_name?.charAt(0) || 'ط')}
                    </div>
                  )}
                </div>

                <button
                  onClick={logout}
                  title="تسجيل الخروج"
                  className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 rounded-lg transition-colors border border-transparent hover:border-rose-900/50"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onNavigate('login')}
                  className="px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/20 transition-all"
                >
                  تسجيل الدخول
                </button>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="flex md:hidden items-center gap-2">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-slate-800 bg-slate-950/95 px-4 pt-2 pb-5 space-y-2 animate-in slide-in-from-top duration-200">
          {isAuthenticated && (
            <div className="flex items-center justify-between py-2 border-b border-slate-800 mb-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-indigo-600/30 flex items-center justify-center text-indigo-300 text-xs font-bold">
                  {role === 'admin' ? 'م' : student?.full_name?.charAt(0)}
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">
                    {role === 'admin' ? admin?.full_name : student?.full_name}
                  </div>
                  <div className="text-xs text-slate-400 font-mono">
                    {role === 'student' ? student?.student_id : 'مشرف عام'}
                  </div>
                </div>
              </div>
              <button
                onClick={() => { logout(); setMobileMenuOpen(false); }}
                className="flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300 px-2 py-1 bg-rose-950/40 rounded border border-rose-900/50"
              >
                <LogOut className="w-3.5 h-3.5" />
                خروج
              </button>
            </div>
          )}

          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleItemClick(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-600 text-white font-semibold'
                    : 'text-slate-300 hover:bg-slate-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
};
