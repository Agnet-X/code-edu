import React, { useEffect, useState } from 'react';
import { api } from '../services/api.ts';
import { Announcement } from '../types.ts';
import {
  Bell,
  Pin,
  Calendar,
  Tag,
  AlertTriangle,
  Info,
  BookOpen,
  Sparkles
} from 'lucide-react';

export const AnnouncementsView: React.FC = () => {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('all');

  useEffect(() => {
    const loadAnnouncements = async () => {
      setLoading(true);
      const res = await api.getAnnouncements();
      if (res.success && res.data) {
        setAnnouncements(res.data);
      }
      setLoading(false);
    };
    loadAnnouncements();
  }, []);

  const filtered = announcements.filter(a => {
    if (selectedCategory !== 'all' && a.category !== selectedCategory) return false;
    return true;
  });

  const getCategoryBadge = (cat: string) => {
    switch (cat) {
      case 'urgent':
        return { text: 'عاجل وهام', style: 'bg-rose-950 text-rose-300 border-rose-800' };
      case 'exam':
        return { text: 'تنبيه اختبارات', style: 'bg-amber-950 text-amber-300 border-amber-800' };
      case 'lesson':
        return { text: 'دروس ومناهج', style: 'bg-cyan-950 text-cyan-300 border-cyan-800' };
      default:
        return { text: 'إعلان عام', style: 'bg-indigo-950 text-indigo-300 border-indigo-800' };
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-3">
            <Bell className="w-8 h-8 text-indigo-400" />
            <span>لوحة الإعلانات والتنبيهات الرسمية</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            تابع آخر الأخبار، مواعيد الاختبارات، ومستجدات الدروس المعتمدة من إدارة المنصة.
          </p>
        </div>

        {/* Filter */}
        <div className="flex items-center gap-2">
          {['all', 'general', 'exam', 'lesson', 'urgent'].map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                selectedCategory === cat
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {cat === 'all' ? 'الكل' : cat === 'general' ? 'عام' : cat === 'exam' ? 'الاختبارات' : cat === 'lesson' ? 'الدروس' : 'عاجل'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="min-h-[40vh] flex flex-col items-center justify-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
          <p className="text-xs text-slate-400">جاري تحميل الإعلانات...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 bg-slate-900/40 rounded-3xl border border-slate-800">
          <Bell className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-white">لا توجد إعلانات مطابقة حالياً</h3>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map(ann => {
            const badge = getCategoryBadge(ann.category);
            return (
              <div
                key={ann.id}
                className={`bg-slate-900/90 border rounded-3xl p-6 shadow-xl transition-all ${
                  ann.is_pinned
                    ? 'border-indigo-500/40 shadow-indigo-950/30 ring-1 ring-indigo-500/20'
                    : 'border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="flex items-center gap-2">
                    {ann.is_pinned && (
                      <span className="flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-950 text-amber-300 border border-amber-800">
                        <Pin className="w-3 h-3" />
                        مثبت
                      </span>
                    )}
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badge.style}`}>
                      {badge.text}
                    </span>
                  </div>

                  <span className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {ann.published_at?.slice(0, 10)}
                  </span>
                </div>

                <h2 className="text-lg font-bold text-white mb-2">{ann.title}</h2>
                <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                  {ann.content}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
