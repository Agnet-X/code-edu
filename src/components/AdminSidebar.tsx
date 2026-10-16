import React from 'react';
import {
  LayoutDashboard,
  Users,
  BookOpen,
  FolderArchive,
  FileCheck2,
  GraduationCap,
  Bell,
  Settings,
  ShieldAlert,
  Database
} from 'lucide-react';

interface AdminSidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({ currentTab, onSelectTab }) => {
  const menuItems = [
    { id: 'admin-dashboard', label: 'لوحة المؤشرات العامة', icon: LayoutDashboard },
    { id: 'admin-students', label: 'إدارة شؤون الطلاب', icon: Users },
    { id: 'admin-courses', label: 'المناهج والدروس', icon: BookOpen },
    { id: 'admin-files', label: 'مكتبة الملفات والوسائط', icon: FolderArchive },
    { id: 'admin-exams', label: 'الاختبارات وبنك الأسئلة', icon: FileCheck2 },
    { id: 'admin-grading', label: 'التصحيح واعتماد الدرجات', icon: GraduationCap },
    { id: 'admin-announcements', label: 'إدارة الإعلانات التنبيهية', icon: Bell },
    { id: 'admin-settings', label: 'إعدادات المنصة والمدرب', icon: Settings },
    { id: 'admin-security', label: 'الأمان ورموز الدخول', icon: ShieldAlert },
    { id: 'admin-reports-backup', label: 'التقارير والنسخ الاحتياطي', icon: Database }
  ];

  return (
    <aside className="w-full lg:w-64 shrink-0 bg-slate-900/60 border border-slate-800 rounded-2xl p-3 shadow-xl backdrop-blur-md">
      <div className="px-3 py-2 text-xs font-bold text-slate-400 tracking-wider uppercase mb-2 border-b border-slate-800">
        أقسام لوحة التحكم
      </div>
      <nav className="space-y-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all text-right ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 font-bold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-indigo-400'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
};
