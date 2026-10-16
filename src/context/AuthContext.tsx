import React, { createContext, useContext, useEffect, useState } from 'react';
import { CurrentUser, StudentUser, AdminUser } from '../types.ts';
import { api } from '../services/api.ts';
import { usePlatform } from './PlatformContext.tsx';

interface AuthContextType {
  role: 'admin' | 'student' | null;
  user: CurrentUser | null;
  student: StudentUser | null;
  admin: AdminUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  studentGatePassed: boolean;
  storedStudentAccessCode: string;
  setStudentGatePassed: (passed: boolean, code?: string) => void;
  verifyUnifiedCode: (code: string) => Promise<{ success: boolean; role?: 'admin' | 'student_gate'; error?: string }>;
  loginStudent: (identifier: string, pin: string, accessCode?: string) => Promise<{ success: boolean; error?: string }>;
  registerStudent: (data: any) => Promise<{ success: boolean; error?: string }>;
  loginAdmin: (adminCode: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  role: null,
  user: null,
  student: null,
  admin: null,
  isAuthenticated: false,
  isLoading: true,
  studentGatePassed: false,
  storedStudentAccessCode: '',
  setStudentGatePassed: () => {},
  verifyUnifiedCode: async () => ({ success: false }),
  loginStudent: async () => ({ success: false }),
  registerStudent: async () => ({ success: false }),
  loginAdmin: async () => ({ success: false }),
  logout: async () => {},
  refreshAuth: async () => {}
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [role, setRole] = useState<'admin' | 'student' | null>(() => {
    try {
      const saved = localStorage.getItem('edu_user_role');
      return (saved === 'admin' || saved === 'student') ? saved : null;
    } catch {
      return null;
    }
  });

  const [user, setUser] = useState<CurrentUser | null>(() => {
    try {
      const saved = localStorage.getItem('edu_user_data');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [isLoading, setIsLoading] = useState(() => {
    const hasToken = !!localStorage.getItem('edu_session_token');
    const hasRole = !!localStorage.getItem('edu_user_role');
    // If we have token and cached user, don't show full loading screen on refresh
    return !hasToken || !hasRole;
  });

  const [studentGatePassed, setGatePassed] = useState(() => {
    return localStorage.getItem('edu_student_gate') === 'true' || !!localStorage.getItem('edu_user_role');
  });

  const [storedStudentAccessCode, setStoredStudentAccessCode] = useState(() => {
    return localStorage.getItem('edu_student_access_code') || '';
  });

  const { toast } = usePlatform();

  const saveAuthSession = (newRole: 'admin' | 'student', newUser: any, token?: string) => {
    setRole(newRole);
    setUser(newUser);
    if (token) api.setToken(token);
    try {
      localStorage.setItem('edu_user_role', newRole);
      localStorage.setItem('edu_user_data', JSON.stringify(newUser));
      localStorage.setItem('edu_student_gate', 'true');
    } catch {}
  };

  const clearAuthSession = () => {
    setRole(null);
    setUser(null);
    setGatePassed(false);
    api.setToken(null);
    try {
      localStorage.removeItem('edu_user_role');
      localStorage.removeItem('edu_user_data');
      localStorage.removeItem('edu_current_view');
      localStorage.removeItem('edu_view_param');
      localStorage.removeItem('edu_student_gate');
      localStorage.removeItem('edu_student_access_code');
    } catch {}
  };

  const refreshAuth = async () => {
    const token = api.getToken();
    if (!token) {
      clearAuthSession();
      setIsLoading(false);
      return;
    }

    try {
      const res = await api.getMe();
      if (res.success && res.data?.authenticated && res.data.user) {
        saveAuthSession(res.data.role, res.data.user);
        if (res.data.role === 'student') {
          setGatePassed(true);
        }
      } else {
        clearAuthSession();
      }
    } catch (err) {
      // On temporary network hiccup, do not kick out a logged-in user
      console.warn('Network issue during refreshAuth, preserving session:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshAuth();
  }, []);

  const setStudentGatePassed = (passed: boolean, code: string = '') => {
    setGatePassed(passed);
    if (code) {
      setStoredStudentAccessCode(code);
      try {
        localStorage.setItem('edu_student_gate', 'true');
        localStorage.setItem('edu_student_access_code', code);
      } catch {}
    }
  };

  const verifyUnifiedCode = async (code: string) => {
    const res = await api.verifyStudentGate(code.trim());
    if (res.success && res.data) {
      if (res.data.role === 'admin') {
        saveAuthSession('admin', res.data.user, res.data.token);
        toast('مرحباً بك يا مشرف المنصة في لوحة التحكم الإدارية', 'success');
        return { success: true, role: 'admin' as const };
      } else {
        setGatePassed(true);
        setStoredStudentAccessCode(code.trim());
        try {
          localStorage.setItem('edu_student_gate', 'true');
          localStorage.setItem('edu_student_access_code', code.trim());
        } catch {}
        toast('تم التحقق من رمز الدخول بنجاح! مرحباً بك.', 'success');
        return { success: true, role: 'student_gate' as const };
      }
    } else {
      toast(res.error || 'رمز الدخول غير صحيح', 'error');
      return { success: false, error: res.error };
    }
  };

  const loginStudent = async (identifier: string, pin: string, accessCode?: string) => {
    const res = await api.loginStudent(identifier, pin, accessCode || storedStudentAccessCode);
    if (res.success && res.data) {
      saveAuthSession('student', res.data.user, res.data.token);
      setGatePassed(true);
      toast(`مرحباً بك يا ${res.data.user.full_name}`, 'success');
      return { success: true };
    } else {
      toast(res.error || 'فشل تسجيل الدخول', 'error');
      return { success: false, error: res.error };
    }
  };

  const registerStudent = async (data: any) => {
    const res = await api.registerStudent({
      ...data,
      access_code: data.access_code || storedStudentAccessCode
    });
    if (res.success && res.data) {
      saveAuthSession('student', res.data.user, res.data.token);
      setGatePassed(true);
      toast(`تم تسجيل الحساب بنجاح! رقمك التعريفي هو ${res.data.user.student_id}`, 'success');
      return { success: true };
    } else {
      toast(res.error || 'فشل إنشاء الحساب', 'error');
      return { success: false, error: res.error };
    }
  };

  const loginAdmin = async (adminCode: string) => {
    const res = await api.loginAdmin(adminCode);
    if (res.success && res.data) {
      saveAuthSession('admin', res.data.user, res.data.token);
      toast('مرحباً بك في لوحة تحكم المشرف العام', 'success');
      return { success: true };
    } else {
      toast(res.error || 'الرمز السري للإدارة غير صحيح', 'error');
      return { success: false, error: res.error };
    }
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {}
    clearAuthSession();
    toast('تم تسجيل الخروج بنجاح', 'info');
  };

  const student = role === 'student' ? (user as StudentUser) : null;
  const admin = role === 'admin' ? (user as AdminUser) : null;

  return (
    <AuthContext.Provider
      value={{
        role,
        user,
        student,
        admin,
        isAuthenticated: !!role,
        isLoading,
        studentGatePassed,
        storedStudentAccessCode,
        setStudentGatePassed,
        verifyUnifiedCode,
        loginStudent,
        registerStudent,
        loginAdmin,
        logout,
        refreshAuth
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
