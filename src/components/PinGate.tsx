'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Lock, Eye, EyeOff, LogIn, ShieldCheck, Sparkles } from 'lucide-react';

export interface AuthUser {
  profileId: 'father' | 'son' | 'mother';
  username: string;
  name: string;
  avatarEmoji: string;
  isAdmin: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  logout: async () => {},
  refresh: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

const QUICK_LOGINS: Array<{
  username: string;
  label: string;
  emoji: string;
  role: string;
}> = [
  { username: 'papa', label: 'Отец', emoji: '👨‍💻', role: 'Администратор' },
  { username: 'mama', label: 'Мать', emoji: '🌸', role: 'Участник' },
  { username: 'son', label: 'Сын', emoji: '🧑‍🚀', role: 'Участник' },
];

export function PinGate({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState('papa');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/auth');
      if (res.ok) {
        const data = await res.json();
        setUser(data.authenticated && data.user ? data.user : null);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth', { method: 'DELETE' });
    } finally {
      setUser(null);
      setPassword('');
      setError('');
    }
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (res.ok && data.authenticated && data.user) {
        setUser(data.user);
        setPassword('');
      } else {
        setError(data.error || 'Неверный логин или пароль');
      }
    } catch {
      setError('Ошибка соединения с сервером');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center font-display font-black text-base shadow-lg animate-pulse">
          FLA
        </div>
        <div className="text-slate-500 text-sm font-semibold">Проверяем вход в FAMILY LANGUAGE ACADEMY...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="studio-card max-w-md w-full p-6 sm:p-8 space-y-6 border-t-4 border-t-indigo-600 animate-pop-in"
        >
          <div className="text-center space-y-2">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-600 via-brand-600 to-violet-600 text-white flex items-center justify-center font-display font-black text-lg shadow-lg">
              FLA
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>THREE PEOPLE · THREE LANGUAGES · ONE FAMILY</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight">FAMILY LANGUAGE ACADEMY</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Войдите под своим персональным логином и паролем
            </p>
          </div>

          {/* Quick Account Chips (username prefill only) */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-slate-500 text-center">
              Быстрый выбор аккаунта:
            </div>
            <div className="grid grid-cols-3 gap-2">
              {QUICK_LOGINS.map((acc) => {
                const selected = username.trim().toLowerCase() === acc.username;
                return (
                  <button
                    key={acc.username}
                    type="button"
                    onClick={() => setUsername(acc.username)}
                    className={`p-2.5 rounded-2xl border text-center transition ${
                      selected
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-md'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                    }`}
                  >
                    <div className="text-xl">{acc.emoji}</div>
                    <div className="text-xs font-extrabold mt-0.5">{acc.label}</div>
                    <div className={`text-[10px] font-mono ${selected ? 'text-indigo-100' : 'text-slate-400'}`}>
                      {acc.username}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Логин</label>
              <input
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="papa / mama / son"
                className="w-full mt-1 px-4 py-3 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Пароль</label>
              <div className="relative mt-1">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Введите ваш пароль"
                  className="w-full pl-10 pr-11 py-3 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2.5 p-1 rounded-lg text-slate-400 hover:text-slate-600"
                  aria-label="Показать или скрыть пароль"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300 text-center">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-3d btn-3d-primary w-full py-3.5 text-sm"
          >
            <LogIn className="w-4 h-4" />
            <span>{submitting ? 'Входим...' : 'Войти в академию'}</span>
          </button>

          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Администратор школы — Отец (papa). Смена паролей — в Управлении.</span>
          </div>
        </form>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, loading, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}
