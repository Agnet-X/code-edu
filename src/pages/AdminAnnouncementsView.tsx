import React, { useEffect, useState } from 'react';
import { api } from '../services/api.ts';
import { usePlatform } from '../context/PlatformContext.tsx';
import { Announcement } from '../types.ts';
import { Modal } from '../components/Modal.tsx';
import {
  Bell,
  Plus,
  Edit2,
  Trash2,
  Pin,
  Calendar
} from 'lucide-react';

export const AdminAnnouncementsView: React.FC = () => {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingAnn, setEditingAnn] = useState<Announcement | null>(null);
  const [form, setForm] = useState({
    title: '',
    content: '',
    category: 'general',
    is_pinned: false,
    is_published: true
  });
  const { toast } = usePlatform();

  const loadAnnouncements = async () => {
    setLoading(true);
    const res = await api.getAdminAnnouncements();
    if (res.success && res.data) {
      setAnnouncements(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadAnnouncements();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      toast('عنوان ومحتوى الإعلان مطلوبان', 'error');
      return;
    }

    if (editingAnn) {
      const res = await api.updateAnnouncement(editingAnn.id, form);
      if (res.success) {
        toast('تم تحديث الإعلان بنجاح', 'success');
        setShowModal(false);
        loadAnnouncements();
      }
    } else {
      const res = await api.createAnnouncement(form);
      if (res.success) {
        toast('تم نشر الإعلان بنجاح', 'success');
        setShowModal(false);
        loadAnnouncements();
      }
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('هل أنت متأكد من حذف هذا الإعلان؟')) return;
    const res = await api.deleteAnnouncement(id);
    if (res.success) {
      toast('تم حذف الإعلان', 'success');
      loadAnnouncements();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-3">
            <Bell className="w-7 h-7 text-indigo-400" />
            <span>إدارة الإعلانات والتنبيهات العامة</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            نشر التنبيهات الموجهة لجميع الطلاب وتثبيت الإعلانات العاجلة في لوحة التحكم.
          </p>
        </div>

        <button
          onClick={() => {
            setEditingAnn(null);
            setForm({ title: '', content: '', category: 'general', is_pinned: false, is_published: true });
            setShowModal(true);
          }}
          className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>إنشاء إعلان جديد</span>
        </button>
      </div>

      {/* Announcements List */}
      <div className="space-y-4">
        {loading ? (
          <div className="py-12 text-center text-slate-500">جاري تحميل الإعلانات...</div>
        ) : announcements.length === 0 ? (
          <div className="py-12 text-center text-slate-500 bg-slate-900/40 rounded-3xl border border-slate-800">
            لا توجد إعلانات منشورة
          </div>
        ) : (
          announcements.map(ann => (
            <div
              key={ann.id}
              className={`p-6 rounded-3xl border shadow-lg space-y-3 bg-slate-900/80 ${
                ann.is_pinned ? 'border-indigo-500/40 shadow-indigo-950/20' : 'border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs">
                  {ann.is_pinned && (
                    <span className="flex items-center gap-1 font-bold px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
                      <Pin className="w-3 h-3" />
                      مثبت
                    </span>
                  )}
                  <span className="font-bold px-2 py-0.5 rounded bg-slate-950 text-indigo-300 border border-slate-800">
                    {ann.category}
                  </span>
                  <span className="text-slate-500 font-mono flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {ann.created_at?.slice(0, 10)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setEditingAnn(ann);
                      setForm({
                        title: ann.title,
                        content: ann.content,
                        category: ann.category,
                        is_pinned: ann.is_pinned,
                        is_published: ann.is_published
                      });
                      setShowModal(true);
                    }}
                    className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleDelete(ann.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-800"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <h3 className="text-base font-bold text-white">{ann.title}</h3>
              <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">{ann.content}</p>
            </div>
          ))
        )}
      </div>

      {/* Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingAnn ? 'تعديل الإعلان' : 'إنشاء إعلان جديد'}
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-300 mb-1">عنوان الإعلان:</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm"
              placeholder="مثال: موعد تسليم المشروع النهائي"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-300 mb-1">التصنيف:</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
            >
              <option value="general">عام (General)</option>
              <option value="exam">اختبارات (Exams)</option>
              <option value="lesson">دروس ومناهج (Lessons)</option>
              <option value="urgent">عاجل وهام (Urgent)</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-300 mb-1">نص ومحتوى الإعلان:</label>
            <textarea
              rows={4}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              className="w-full p-3 bg-slate-950 border border-slate-700 rounded-xl text-white"
            />
          </div>

          <div className="flex items-center gap-6 pt-2">
            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={form.is_pinned}
                onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })}
                className="accent-indigo-500 w-4 h-4"
              />
              <span>تثبيت الإعلان في أعلى اللوحة (Pinned)</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                className="accent-indigo-500 w-4 h-4"
              />
              <span>نشر فوري للطلاب</span>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-indigo-600 text-white rounded-xl font-bold shadow-md"
            >
              حفظ ونشر
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
