import React, { createContext, useContext, useEffect, useState } from 'react';
import { PlatformSettings } from '../types.ts';
import { api } from '../services/api.ts';

interface PlatformContextType {
  settings: PlatformSettings | null;
  loading: boolean;
  refreshSettings: () => Promise<void>;
  updateSettings: (newSettings: Partial<PlatformSettings>) => Promise<boolean>;
  toast: (message: string, type?: 'success' | 'error' | 'info') => void;
  toastMessage: { message: string; type: 'success' | 'error' | 'info' } | null;
}

const defaultSettings: PlatformSettings = {
  platform_name: 'منصة كود إديو للبرمجة | CodeEdu Pro',
  platform_subtitle: 'المنصة المتكاملة لتعليم البرمجة واحتراف الخوارزميات',
  instructor_name: 'المهندس عبدالله إسماعيل',
  instructor_title: 'مدرب ومطور برمجيات معتمد',
  instructor_bio: 'مهندس برمجيات متخصص في تعليم علوم الحاسوب، الخوارزميات، وتطوير الأنظمة السحابية.',
  instructor_avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
  contact_email: 'abdullahesmaeal@gmail.com',
  contact_phone: '+201012345678',
  theme_color: 'indigo',
  maintenance_mode: false,
  allow_registrations: true,
  privacy_policy_text: 'نلتزم بحماية خصوصية بيانات الطلاب وأولياء الأمور وعدم مشاركتها مع أي طرف ثالث.'
};

const PlatformContext = createContext<PlatformContextType>({
  settings: defaultSettings,
  loading: true,
  refreshSettings: async () => {},
  updateSettings: async () => false,
  toast: () => {},
  toastMessage: null
});

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<PlatformSettings | null>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const toast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToastMessage({ message, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const refreshSettings = async () => {
    const res = await api.getSettings();
    if (res.success && res.data) {
      setSettings(res.data);
    }
    setLoading(false);
  };

  const updateSettings = async (newSettings: Partial<PlatformSettings>): Promise<boolean> => {
    const res = await api.updatePlatformSettings(newSettings);
    if (res.success && res.data) {
      setSettings(res.data);
      toast('تم تحديث إعدادات المنصة بنجاح', 'success');
      return true;
    } else {
      toast(res.error || 'فشل تحديث الإعدادات', 'error');
      return false;
    }
  };

  useEffect(() => {
    refreshSettings();
  }, []);

  return (
    <PlatformContext.Provider
      value={{
        settings,
        loading,
        refreshSettings,
        updateSettings,
        toast,
        toastMessage
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
};

export const usePlatform = () => useContext(PlatformContext);
