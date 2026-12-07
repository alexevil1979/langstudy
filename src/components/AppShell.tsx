'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  PlayCircle,
  BookOpen,
  Layers,
  Theater,
  Award,
  Settings,
  Sun,
  Moon,
  Sparkles,
  AlertTriangle,
  Play,
  HelpCircle,
  LogOut,
  Shield,
} from 'lucide-react';
import { useTheme } from './ThemeProvider';
import { useAuth } from './PinGate';

const NAV_ITEMS = [
  { href: '/', label: 'Главная', icon: Home, accent: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400' },
  { href: '/lesson', label: 'Уроки', icon: PlayCircle, accent: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400' },
  { href: '/curriculum', label: 'Карта 24 мес.', icon: BookOpen, accent: 'bg-sky-100 text-sky-600 dark:bg-sky-950/70 dark:text-sky-400' },
  { href: '/vocabulary', label: 'Словарь и SRS', icon: Layers, accent: 'bg-amber-100 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400' },
  { href: '/scenarios', label: 'Сценарии', icon: Theater, accent: 'bg-violet-100 text-violet-600 dark:bg-violet-950/70 dark:text-violet-400' },
  { href: '/assessments', label: 'Контроль знаний', icon: Award, accent: 'bg-rose-100 text-rose-600 dark:bg-rose-950/70 dark:text-rose-400' },
  { href: '/guide', label: 'Как пользоваться', icon: HelpCircle, accent: 'bg-teal-100 text-teal-600 dark:bg-teal-950/70 dark:text-teal-400' },
  { href: '/admin', label: 'Управление', icon: Settings, accent: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300', adminOnly: true },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const [aiStatus, setAiStatus] = useState<{
    geminiConfigured: boolean;
    budgetStatus?: string;
    aiModel?: string;
  } | null>(null);

  useEffect(() => {
    if (!user) return;
    fetch('/api/dashboard')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setAiStatus({
            geminiConfigured: Boolean(d.geminiConfigured),
            budgetStatus: d.aiUsage?.budgetStatus,
            aiModel: d.settings?.aiModel,
          });
        }
      })
      .catch(() => {});
  }, [pathname, user]);

  const visibleNavItems = NAV_ITEMS.filter((item) => !item.adminOnly || user?.isAdmin);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[272px] lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-[#11172A]/95 backdrop-blur-md z-30">
        <div className="p-5 border-b border-slate-200/70 dark:border-slate-800/80 space-y-4">
          <Link href="/" className="block group">
            <div className="flex items-center gap-3">
              <div className="relative w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 via-brand-600 to-violet-600 text-white flex items-center justify-center font-display font-black text-base shadow-md group-hover:scale-105 transition">
                FLA
                <span className="absolute -bottom-1 -right-1 flex gap-0.5 bg-white dark:bg-[#11172A] px-1 py-0.5 rounded-full shadow-sm border border-slate-200 dark:border-slate-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                </span>
              </div>
              <div>
                <div className="font-display font-black text-sm leading-tight tracking-tight text-slate-900 dark:text-white">
                  FAMILY ACADEMY
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-0.5">
                  3 People · 3 Languages
                </div>
              </div>
            </div>
          </Link>

          <Link
            href="/lesson"
            className="btn-3d btn-3d-primary w-full py-2.5 px-4 text-xs"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Начать урок</span>
          </Link>
        </div>

        <nav className="flex-1 p-3.5 space-y-1.5 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
                  active
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/90 dark:hover:bg-slate-800/70'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition ${
                    active ? 'bg-white/20 text-white' : item.accent
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200/70 dark:border-slate-800/80 space-y-2.5">
          {user && (
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/70 text-xs">
              <Link href={`/profiles/${user.profileId}`} className="flex items-center gap-2 min-w-0">
                <span className="text-xl shrink-0">{user.avatarEmoji}</span>
                <div className="min-w-0">
                  <div className="font-extrabold text-slate-900 dark:text-white truncate flex items-center gap-1">
                    <span>{user.name}</span>
                    {user.isAdmin && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-indigo-600 text-white text-[9px] font-black uppercase">
                        <Shield className="w-2.5 h-2.5" /> Админ
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 truncate">@{user.username}</div>
                </div>
              </Link>
              <button
                type="button"
                onClick={logout}
                className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                title="Выйти из аккаунта"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}

          {aiStatus && (
            <div className="text-xs rounded-2xl p-3 bg-slate-50 dark:bg-slate-900/90 border border-slate-200/70 dark:border-slate-800 space-y-1">
              <div className="flex items-center justify-between gap-2 font-bold">
                <span className="flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                  <span>
                    {aiStatus.geminiConfigured ? 'Gemini · Онлайн' : 'Локальный AI'}
                  </span>
                </span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    aiStatus.geminiConfigured
                      ? 'bg-emerald-500 animate-pulse'
                      : 'bg-amber-400'
                  }`}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {aiStatus.geminiConfigured
                  ? aiStatus.aiModel || 'gemini-3.5-flash-lite'
                  : 'Автономная методика'}
              </p>
              {user?.isAdmin && aiStatus.budgetStatus && aiStatus.budgetStatus !== 'ok' && (
                <div className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold pt-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>
                    {aiStatus.budgetStatus === 'exceeded'
                      ? 'Бюджет AI превышен!'
                      : 'Бюджет AI > 80%'}
                  </span>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            {theme === 'light' ? (
              <>
                <Moon className="w-4 h-4 text-indigo-600" />
                <span>Ночной режим</span>
              </>
            ) : (
              <>
                <Sun className="w-4 h-4 text-amber-400" />
                <span>Дневной режим</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[272px] flex flex-col min-h-screen pb-24 lg:pb-8">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-20 bg-white/95 dark:bg-[#11172A]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center font-display font-black text-xs shadow">
              FLA
            </div>
            <div>
              <div className="font-display font-black text-sm leading-none">
                {user ? `${user.avatarEmoji} ${user.name}` : 'FAMILY ACADEMY'}
              </div>
              <div className="text-[10px] font-semibold text-slate-500 mt-0.5">
                {user?.isAdmin ? 'Администратор · EN · TH · ZH' : '🇬🇧 EN · 🇹🇭 TH · 🇨🇳 ZH'}
              </div>
            </div>
          </Link>
          <div className="flex items-center gap-1.5">
            {user?.isAdmin && aiStatus?.budgetStatus && aiStatus.budgetStatus !== 'ok' && (
              <Link href="/admin" className="text-amber-500" title="Внимание: бюджет AI">
                <AlertTriangle className="w-5 h-5" />
              </Link>
            )}
            <Link
              href="/guide"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-teal-600 dark:text-teal-400"
              aria-label="Как пользоваться"
              title="Как пользоваться"
            >
              <HelpCircle className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              aria-label="Переключить тему"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-400" />}
            </button>
            {user && (
              <button
                type="button"
                onClick={logout}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-rose-500"
                aria-label="Выйти"
                title="Выйти"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>

      {/* Mobile Floating Bottom Tab Navigation */}
      <nav className="lg:hidden fixed bottom-2 inset-x-2 z-30 bg-white/95 dark:bg-[#11172A]/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-lg flex justify-around py-1.5 px-1">
        {visibleNavItems.slice(0, user?.isAdmin ? 6 : 7).map((item) => {
          const Icon = item.icon;
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl text-[10px] font-bold transition ${
                active
                  ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[54px]">{item.label.split(' ')[0]}</span>
            </Link>
          );
        })}
        {user?.isAdmin && (
          <Link
            href="/admin"
            className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl text-[10px] font-bold transition ${
              pathname.startsWith('/admin')
                ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Админ</span>
          </Link>
        )}
      </nav>
    </div>
  );
}
