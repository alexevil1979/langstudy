'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Play,
  RotateCcw,
  Calendar,
  Award,
  AlertCircle,
  BookOpen,
  Clock,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Users,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

interface DashboardData {
  settings: {
    familyName: string;
    scheduleDays: number[];
    scheduleTime: string;
    blockMinutes: number;
    germanEnabled: boolean;
    currentWeek: number;
  };
  geminiConfigured: boolean;
  profiles: Array<{
    id: string;
    role: string;
    name: string;
    avatarEmoji: string;
    accentColor: string;
    bio: string;
    speechRate: number;
    levelEn: string;
    targetEn: string;
    levelTh: string;
    targetTh: string;
    levelZh: string;
    targetZh: string;
    points: number;
    streakCount: number;
    totalMinutes: number;
    vocabStats: { total: number; mastered: number; learning: number };
    unresolvedMistakes: number;
  }>;
  activeSession: {
    id: string;
    weekNumber: number;
    sessionIndex: number;
    status: string;
    currentLang: string;
    elapsedEnSec: number;
    elapsedThSec: number;
    elapsedZhSec: number;
  } | null;
  currentWeek: {
    weekNumber: number;
    moduleNumber: number;
    moduleTitle: string;
    title: string;
    isCheckpoint: boolean;
    enTopic: string;
    thTopic: string;
    zhTopic: string;
  } | null;
  completedInCurrentWeek: number;
  totalCompletedSessions: number;
  totalFamilyHours: number;
  targetTotalHours: number;
  recentSessions: Array<{
    id: string;
    weekNumber: number;
    sessionIndex: number;
    familyScore: number;
    summary: string | null;
    completedAt: string | null;
  }>;
  recentAchievements: Array<{
    id: string;
    unlockedAt: string;
    profile: { name: string; avatarEmoji: string };
    achievement: { titleRu: string; icon: string; points: number };
  }>;
  weakSpots: Array<{
    id: string;
    language: string;
    originalInput: string;
    expectedPhrase: string;
    explanationRu: string;
    profile: { id: string; name: string; avatarEmoji: string };
  }>;
}

const WEEKDAY_NAMES: Record<number, string> = {
  1: 'Пн',
  2: 'Вт',
  3: 'Ср',
  4: 'Чт',
  5: 'Пт',
  6: 'Сб',
  7: 'Вс',
};

export default function HomePage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    fetch('/api/dashboard')
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  async function handleStartLesson() {
    setStarting(true);
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weekNumber: data?.settings?.currentWeek ?? 1 }),
      });
      const json = await res.json();
      if (json.session?.id) {
        router.push(`/lesson/${json.session.id}`);
      }
    } finally {
      setStarting(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-44 rounded-3xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-48 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-48 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-48 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  const scheduleLabels = (data.settings?.scheduleDays ?? [1, 3, 5])
    .map((d) => WEEKDAY_NAMES[d] || d)
    .join(' · ');

  const chartData = data.profiles.map((p) => ({
    name: p.name,
    Баллы: p.points,
    Слов: p.vocabStats.learning + p.vocabStats.mastered,
    Минут: p.totalMinutes,
  }));

  const weekProgressPct = Math.round(((data.settings?.currentWeek ?? 1) / 104) * 100);
  const totalVocabLearned = data.profiles.reduce(
    (s, p) => s + p.vocabStats.learning + p.vocabStats.mastered,
    0
  );

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-indigo-600 to-violet-700 text-white p-6 sm:p-8 shadow-lg">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold tracking-wider uppercase">
              <Sparkles className="w-3.5 h-3.5" />
              <span>THREE PEOPLE. THREE LANGUAGES. ONE FAMILY.</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              FAMILY LANGUAGE ACADEMY
            </h1>
            <p className="text-sm sm:text-base text-blue-100 leading-relaxed">
              Неделя {data.currentWeek?.weekNumber ?? 1} из 104 ·{' '}
              <span className="font-semibold text-white">{data.currentWeek?.title}</span>
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-blue-100">
              <span className="inline-flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-lg">
                <Calendar className="w-3.5 h-3.5" />
                {scheduleLabels} в {data.settings?.scheduleTime ?? '19:00'} (3×{data.settings?.blockMinutes ?? 30} мин)
              </span>
              <span className="inline-flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-lg">
                <Clock className="w-3.5 h-3.5" />
                Занятий на неделе: {data.completedInCurrentWeek}/3
              </span>
              <span className="inline-flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-lg">
                <Users className="w-3.5 h-3.5" />
                {data.totalFamilyHours} / {data.targetTotalHours} ч (24 мес.)
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
            {data.activeSession ? (
              <Link
                href={`/lesson/${data.activeSession.id}`}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-sm shadow-lg transition"
              >
                <RotateCcw className="w-5 h-5" />
                <span>
                  Продолжить урок (Нед. {data.activeSession.weekNumber})
                </span>
              </Link>
            ) : null}

            <button
              type="button"
              onClick={handleStartLesson}
              disabled={starting}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-white hover:bg-blue-50 text-brand-700 font-bold text-sm shadow-lg transition disabled:opacity-60"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>{starting ? 'Создаём урок...' : 'Начать совместный урок (90 мин)'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Overall Family Progress Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="glass-card p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Курс 24 месяца</div>
          <div className="text-2xl font-bold mt-1">
            {data.settings?.currentWeek ?? 1} / 104 <span className="text-sm font-normal text-slate-500">нед.</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 mt-2 overflow-hidden">
            <div className="h-full bg-brand-600 rounded-full" style={{ width: `${Math.max(3, weekProgressPct)}%` }} />
          </div>
        </div>
        <div className="glass-card p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Проведено уроков</div>
          <div className="text-2xl font-bold mt-1">{data.totalCompletedSessions}</div>
          <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
            Без ежедневной перегрузки (3 р/нед)
          </div>
        </div>
        <div className="glass-card p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Активных слов (семья)</div>
          <div className="text-2xl font-bold mt-1">{totalVocabLearned}</div>
          <Link href="/vocabulary" className="text-xs text-brand-600 dark:text-brand-400 hover:underline mt-1 inline-block">
            Повторение 5–10 мин →
          </Link>
        </div>
        <div className="glass-card p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Слабые места</div>
          <div className="text-2xl font-bold mt-1">{data.weakSpots.length}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Ошибки на отработку
          </div>
        </div>
      </section>

      {/* Three Family Profiles */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Профили семьи — персональные траектории</h2>
          <span className="text-xs text-slate-500">Уровни обновляются только по итогам испытаний</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.profiles.map((p) => (
            <Link
              key={p.id}
              href={`/profiles/${p.id}`}
              className="glass-card p-5 hover:border-brand-400 dark:hover:border-brand-500 transition group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{p.avatarEmoji}</span>
                    <div>
                      <h3 className="font-bold text-base group-hover:text-brand-600 transition">
                        {p.name}
                      </h3>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Темп речи: {p.speechRate}× · {p.points} баллов
                      </div>
                    </div>
                  </div>
                  {p.unresolvedMistakes > 0 && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 font-medium">
                      {p.unresolvedMistakes} ош.
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 mt-3 line-clamp-2">
                  {p.bio}
                </p>

                <div className="grid grid-cols-3 gap-2 mt-4">
                  <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-center">
                    <div className="text-[10px] text-slate-500">🇬🇧 EN</div>
                    <div className="font-bold text-sm">{p.levelEn}</div>
                    <div className="text-[10px] text-slate-400">цель {p.targetEn}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-center">
                    <div className="text-[10px] text-slate-500">🇹🇭 TH</div>
                    <div className="font-bold text-sm">{p.levelTh}</div>
                    <div className="text-[10px] text-slate-400">цель {p.targetTh}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-center">
                    <div className="text-[10px] text-slate-500">🇨🇳 ZH</div>
                    <div className="font-bold text-sm">{p.levelZh}</div>
                    <div className="text-[10px] text-slate-400">цель {p.targetZh}</div>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span>Слов в работе: {p.vocabStats.learning + p.vocabStats.mastered}</span>
                <span className="inline-flex items-center gap-1 text-brand-600 dark:text-brand-400 font-medium">
                  Подробнее <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Three Language Cards */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Три языка каждого совместного урока (30 + 30 + 30 мин)</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="glass-card p-5 border-l-4 border-l-blue-500 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold">🇬🇧 Английский</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-medium">
                30 минут
              </span>
            </div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {data.currentWeek?.enTopic}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Приоритет: живые диалоги, понимание на слух и естественные выражения. Мама — с нуля в бережном темпе.
            </p>
          </div>

          <div className="glass-card p-5 border-l-4 border-l-amber-500 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold">🇹🇭 Тайский</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 font-medium">
                30 минут
              </span>
            </div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {data.currentWeek?.thTopic}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              5 тонов, долгие и краткие гласные, частицы ครับ/ค่ะ и постепенное чтение тайского письма.
            </p>
          </div>

          <div className="glass-card p-5 border-l-4 border-l-rose-500 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold">🇨🇳 Китайский (Путунхуа)</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 font-medium">
                30 минут
              </span>
            </div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {data.currentWeek?.zhTopic}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pinyin, инициали/финали, 4 тона + нейтральный тон, первые иероглифы и живая речь.
            </p>
          </div>
        </div>

        {data.settings?.germanEnabled && (
          <div className="glass-card p-4 flex items-center justify-between text-xs border-dashed">
            <span>🇩🇪 <strong>Немецкий язык (дополнительно для Мамы):</strong> включён в настройках как резервный модуль на будущее (не входит в обязательные 90 минут).</span>
            <Link href="/admin" className="text-brand-600 hover:underline">Настройки →</Link>
          </div>
        )}
      </section>

      {/* Schedule Calendar + Analytics + History */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Weekly Schedule Calendar */}
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold flex items-center gap-2">
              <Calendar className="w-4 h-4 text-brand-600" />
              Недельный ритм
            </h3>
            <Link href="/admin" className="text-xs text-brand-600 hover:underline">Изменить</Link>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const isLessonDay = data.settings?.scheduleDays?.includes(day);
              return (
                <div
                  key={day}
                  className={`p-2 rounded-xl text-center border text-xs ${
                    isLessonDay
                      ? 'bg-brand-600 text-white border-brand-600 font-bold shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-400'
                  }`}
                >
                  <div>{WEEKDAY_NAMES[day]}</div>
                  <div className="text-[10px] mt-1">{isLessonDay ? '90м' : 'отдых'}</div>
                </div>
              );
            })}
          </div>

          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs space-y-1">
            <div className="font-semibold text-emerald-800 dark:text-emerald-300">
              Без обязательной ежедневной нагрузки
            </div>
            <p className="text-emerald-700 dark:text-emerald-400">
              Только 3 совместных занятия в неделю. По желанию — лёгкое 5–10-минутное повторение слов.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/60 text-xs space-y-1">
            <div className="font-semibold">Семейная цель недели</div>
            <p className="text-slate-600 dark:text-slate-300">
              Пройти 3 занятия недели {data.settings?.currentWeek ?? 1} и чтобы Мама, Сын и Отец ответили хотя бы по 3 раза голосом.
            </p>
          </div>
        </div>

        {/* Statistics Chart */}
        <div className="glass-card p-5 space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="font-bold">Личный прогресс (без токсичной конкуренции)</h3>
            <Link href="/assessments" className="text-xs text-brand-600 hover:underline">
              Контрольные испытания →
            </Link>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="name" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="Баллы" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Слов" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Weak Spots, Recent Lessons & Achievements */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="glass-card p-5 space-y-3">
          <h3 className="font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-500" />
            Слабые места семьи
          </h3>
          {data.weakSpots.length === 0 ? (
            <p className="text-xs text-slate-500">
              Неотработанных ошибок пока нет — они появятся автоматически по ходу живых уроков.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {data.weakSpots.slice(0, 5).map((m) => (
                <Link
                  key={m.id}
                  href={`/profiles/${m.profile.id}`}
                  className="block p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900 text-xs hover:border-amber-400 transition"
                >
                  <div className="font-semibold">
                    {m.profile.avatarEmoji} {m.profile.name} · {m.language.toUpperCase()}
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 truncate">
                    Эталон: {m.expectedPhrase}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card p-5 space-y-3">
          <h3 className="font-bold flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-brand-500" />
            История занятий
          </h3>
          {data.recentSessions.length === 0 ? (
            <p className="text-xs text-slate-500">
              Завершённых уроков пока нет. Нажмите «Начать совместный урок» выше, чтобы провести первое занятие!
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {data.recentSessions.map((s) => (
                <Link
                  key={s.id}
                  href={`/lesson/${s.id}`}
                  className="block p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs hover:border-brand-400 transition"
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      Неделя {s.weekNumber} (урок {s.sessionIndex}/3)
                    </span>
                    <span>{s.familyScore}/100</span>
                  </div>
                  {s.summary && (
                    <p className="text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{s.summary}</p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card p-5 space-y-3">
          <h3 className="font-bold flex items-center gap-2">
            <Award className="w-4 h-4 text-violet-500" />
            Достижения семьи
          </h3>
          {data.recentAchievements.length === 0 ? (
            <p className="text-xs text-slate-500">
              Первая награда («Первый семейный урок», +50 баллов) откроется сразу после первого совместного занятия!
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {data.recentAchievements.map((pa) => (
                <div
                  key={pa.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-violet-50/70 dark:bg-violet-950/20 border border-violet-200/70 dark:border-violet-900 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{pa.achievement.icon}</span>
                    <div>
                      <div className="font-semibold">{pa.achievement.titleRu}</div>
                      <div className="text-slate-500">
                        {pa.profile.avatarEmoji} {pa.profile.name}
                      </div>
                    </div>
                  </div>
                  <span className="font-bold text-violet-600 dark:text-violet-400">
                    +{pa.achievement.points}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
