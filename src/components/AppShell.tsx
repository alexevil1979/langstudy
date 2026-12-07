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
} from 'lucide-react';
import { useTheme } from './ThemeProvider';

const NAV_ITEMS = [
  { href: '/', label: 'Главная', icon: Home },
  { href: '/lesson', label: 'Совместный урок', icon: PlayCircle },
  { href: '/curriculum', label: 'Программа 24 мес.', icon: BookOpen },
  { href: '/vocabulary', label: 'Словарь и SRS', icon: Layers },
  { href: '/scenarios', label: 'Сценарии', icon: Theater },
  { href: '/assessments', label: 'Контроль знаний', icon: Award },
  { href: '/admin', label: 'Управление', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [aiStatus, setAiStatus] = useState<{
    geminiConfigured: boolean;
    budgetStatus?: string;
    aiModel?: string;
  } | null>(null);

  useEffect(() => {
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
  }, [pathname]);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 z-30">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800">
          <Link href="/" className="block">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-600 to-indigo-600 text-white flex items-center justify-center font-bold text-lg shadow">
                FLA
              </div>
              <div>
                <div className="font-bold text-sm leading-tight tracking-tight">
                  FAMILY LANGUAGE ACADEMY
                </div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-0.5">
                  3 People · 3 Languages
                </div>
              </div>
            </div>
          </Link>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          {aiStatus && (
            <div className="text-xs rounded-xl p-2.5 bg-slate-100 dark:bg-slate-800/80 space-y-1">
              <div className="flex items-center gap-1.5 font-medium">
                <Sparkles className="w-3.5 h-3.5 text-brand-500" />
                <span>
                  {aiStatus.geminiConfigured
                    ? `Gemini (${aiStatus.aiModel || 'active'})`
                    : 'Локальный AI-режим'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {aiStatus.geminiConfigured
                  ? 'API подключён на сервере'
                  : 'Без ключа Gemini — полная методика оффлайн'}
              </p>
              {aiStatus.budgetStatus && aiStatus.budgetStatus !== 'ok' && (
                <div className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium pt-1">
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
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            {theme === 'light' ? (
              <>
                <Moon className="w-4 h-4" />
                <span>Тёмная тема</span>
              </>
            ) : (
              <>
                <Sun className="w-4 h-4" />
                <span>Светлая тема</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen pb-20 lg:pb-0">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-brand-600 text-white flex items-center justify-center font-bold text-xs">
              FLA
            </div>
            <div>
              <div className="font-bold text-sm leading-none">FAMILY ACADEMY</div>
              <div className="text-[10px] text-slate-500">3 человека · 3 языка</div>
            </div>
          </Link>
          <div className="flex items-center gap-2">
            {aiStatus?.budgetStatus && aiStatus.budgetStatus !== 'ok' && (
              <Link href="/admin" className="text-amber-500" title="Внимание: бюджет AI">
                <AlertTriangle className="w-5 h-5" />
              </Link>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700"
              aria-label="Переключить тему"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 flex justify-around py-1.5 px-1">
        {NAV_ITEMS.slice(0, 6).map((item) => {
          const Icon = item.icon;
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-medium ${
                active ? 'text-brand-600 dark:text-brand-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-[58px]">{item.label.split(' ')[0]}</span>
            </Link>
          );
        })}
        <Link
          href="/admin"
          className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-medium ${
            pathname.startsWith('/admin')
              ? 'text-brand-600 dark:text-brand-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Settings className="w-5 h-5" />
          <span>Ещё</span>
        </Link>
      </nav>
    </div>
  );
}
