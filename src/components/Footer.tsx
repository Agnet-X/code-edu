import React from 'react';
import { usePlatform } from '../context/PlatformContext.tsx';
import { Code2, ShieldCheck, Mail, Phone, Heart } from 'lucide-react';

export const Footer: React.FC<{ onNavigate?: (view: string) => void }> = ({ onNavigate }) => {
  const { settings } = usePlatform();

  return (
    <footer className="border-t border-slate-900 bg-slate-950 text-slate-400 py-12 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-10">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold">
                <Code2 className="w-5 h-5" />
              </div>
              <span className="text-white font-bold text-lg">
                {settings?.platform_name || 'CodeEdu Pro'}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-400">
              {settings?.platform_subtitle || 'منصة تعليمية متكاملة لتدريس البرمجة واحتراف الخوارزميات وتطوير الحلول البرمجية.'}
            </p>
          </div>

          <div>
            <h3 className="text-white font-semibold mb-3 flex items-center gap-2 text-sm">
              <ShieldCheck className="w-4 h-4 text-indigo-400" />
              عن المدرب والمنهج
            </h3>
            <p className="text-xs leading-relaxed text-slate-400 mb-2">
              <b>{settings?.instructor_name}</b> - {settings?.instructor_title}
            </p>
            <p className="text-xs leading-relaxed text-slate-500">
              {settings?.instructor_bio}
            </p>
          </div>

          <div>
            <h3 className="text-white font-semibold mb-3 text-sm">التواصل والدعم الفني</h3>
            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2 text-slate-400">
                <Mail className="w-4 h-4 text-indigo-400 shrink-0" />
                <span dir="ltr">{settings?.contact_email || 'abdullahesmaeal@gmail.com'}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-400">
                <Phone className="w-4 h-4 text-indigo-400 shrink-0" />
                <span dir="ltr">{settings?.contact_phone || '+201012345678'}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-900 pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <div className="flex items-center gap-1">
            <span>جميع الحقوق محفوظة © 2026</span>
            <span>•</span>
            <span>{settings?.platform_name}</span>
          </div>
          <div className="flex items-center gap-1 text-slate-400">
            <span>تم التطوير بشغف بواسطة</span>
            <span className="text-indigo-400 font-semibold">{settings?.instructor_name}</span>
            <Heart className="w-3.5 h-3.5 text-rose-500 inline fill-rose-500" />
          </div>
        </div>
      </div>
    </footer>
  );
};
