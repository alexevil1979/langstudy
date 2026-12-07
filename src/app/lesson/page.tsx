'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Play, RotateCcw, Clock, CheckCircle2, Trash2, Sparkles } from 'lucide-react';

interface SessionRow {
  id: string;
  weekNumber: number;
  sessionIndex: number;
  status: string;
  currentLang: string;
  elapsedEnSec: number;
  elapsedThSec: number;
  elapsedZhSec: number;
  familyScore: number;
  summary: string | null;
  startedAt: string;
  _count: { turns: number };
}

export default function LessonLauncherPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [selectedWeek, setSelectedWeek] = useState(1);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [sRes, dRes] = await Promise.all([fetch('/api/sessions'), fetch('/api/dashboard')]);
      const sJson = await sRes.json();
      const dJson = await dRes.json();
      setSessions(sJson.sessions ?? []);
      if (dJson.settings?.currentWeek) setSelectedWeek(dJson.settings.currentWeek);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function startNewSession() {
    setCreating(true);
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weekNumber: selectedWeek }),
      });
      const data = await res.json();
      if (data.session?.id) {
        router.push(`/lesson/${data.session.id}`);
      }
    } finally {
      setCreating(false);
    }
  }

  async function deleteSession(id: string) {
    await fetch(`/api/sessions/${id}`, { method: 'DELETE' });
    load();
  }

  const unfinished = sessions.filter((s) => s.status !== 'completed');
  const completed = sessions.filter((s) => s.status === 'completed');

  return (
    <div className="space-y-6 animate-pop-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black">Совместный семейный урок (90 минут)</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Один общий класс для 🌸 Мамы, 🧑‍🚀 Сына и 👨‍💻 Отца с адаптацией AI под каждого
          </p>
        </div>
      </div>

      {/* 3-Language Structure Timeline */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="studio-card p-4 border-l-4 border-l-sky-500 flex items-center gap-3">
          <span className="text-2xl">🇬🇧</span>
          <div>
            <div className="font-extrabold text-sm">Блок 1 · Английский (30 мин)</div>
            <div className="text-xs text-slate-500">Разговорная речь и аудирование</div>
          </div>
        </div>
        <div className="studio-card p-4 border-l-4 border-l-amber-500 flex items-center gap-3">
          <span className="text-2xl">🇹🇭</span>
          <div>
            <div className="font-extrabold text-sm">Блок 2 · Тайский (30 мин)</div>
            <div className="text-xs text-slate-500">5 тонов, вежливость и письмо</div>
          </div>
        </div>
        <div className="studio-card p-4 border-l-4 border-l-rose-500 flex items-center gap-3">
          <span className="text-2xl">🇨🇳</span>
          <div>
            <div className="font-extrabold text-sm">Блок 3 · Китайский (30 мин)</div>
            <div className="text-xs text-slate-500">Pinyin, 4 тона и иероглифы</div>
          </div>
        </div>
      </div>

      {/* Start New Lesson Card */}
      <div className="studio-card p-6 space-y-4 border-t-4 border-t-indigo-600">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-indigo-600" />
          <h2 className="font-black text-lg">Запустить новое совместное занятие</h2>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-4">
          <div className="flex-1 space-y-1.5">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Выберите учебную неделю (1–104):
            </label>
            <select
              value={selectedWeek}
              onChange={(e) => setSelectedWeek(Number(e.target.value))}
              className="w-full px-4 py-3 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
            >
              {Array.from({ length: 104 }, (_, i) => i + 1).map((w) => (
                <option key={w} value={w}>
                  Неделя {w} {w <= 12 ? '(Подробный урок)' : '(План + сценарий)'}{' '}
                  {w % 4 === 0 ? '★ Контроль' : ''}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={startNewSession}
            disabled={creating}
            className="btn-3d btn-3d-primary px-6 py-3.5 text-sm"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{creating ? 'Запускаем класс...' : 'Начать урок (90 мин)'}</span>
          </button>
        </div>
      </div>

      {/* Unfinished Lessons to Restore */}
      {unfinished.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-black text-lg text-emerald-700 dark:text-emerald-400">
            Незавершённые уроки (можно продолжить с места паузы)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {unfinished.map((s) => {
              const totalMin = Math.round((s.elapsedEnSec + s.elapsedThSec + s.elapsedZhSec) / 60);
              return (
                <div key={s.id} className="studio-card p-4 flex items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="font-extrabold text-sm">
                      Неделя {s.weekNumber} · Урок {s.sessionIndex}/3
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        Прошло: {totalMin} мин · Язык: {s.currentLang.toUpperCase()} · Реплик:{' '}
                        {s._count.turns}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link href={`/lesson/${s.id}`} className="btn-3d btn-3d-emerald px-3.5 py-2 text-xs">
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Продолжить</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => deleteSession(s.id)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      title="Удалить черновик"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Completed Lessons History */}
      <div className="space-y-3">
        <h2 className="font-black text-lg">История завершённых занятий</h2>
        {loading ? (
          <div className="text-sm text-slate-500">Загрузка...</div>
        ) : completed.length === 0 ? (
          <div className="studio-card p-6 text-sm text-slate-500">
            Пока нет завершённых занятий. Запустите первый урок выше!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {completed.map((s) => (
              <Link
                key={s.id}
                href={`/lesson/${s.id}`}
                className="studio-card p-4 hover:border-indigo-400 transition space-y-1.5"
              >
                <div className="flex items-center justify-between font-bold text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    Неделя {s.weekNumber} · Урок {s.sessionIndex}/3
                  </span>
                  <span className="text-indigo-600 dark:text-indigo-400">{s.familyScore}/100</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{s.summary}</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
