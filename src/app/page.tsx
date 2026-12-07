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
  Layers,
  Theater,
  Map,
  Flame,
  UserCheck,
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
import { SpeakButtons } from '@/components/VoiceControls';
import { CefrPassportBar, CircularProgressRing, ToneVisualizerBadge } from '@/components/EdTechUI';
import { useAuth } from '@/components/PinGate';
import { LanguageCode } from '@/data/types';

interface SamplePhrase {
  original: string;
  transcription: string;
  translationRu: string;
  toneInfo?: string | null;
}

type FocusLang = 'all' | 'en' | 'th' | 'zh';

interface DashboardProfile {
  id: string;
  role: string;
  name: string;
  avatarEmoji: string;
  accentColor: string;
  bio: string;
  pedagogicalNotes: string;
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
  currentWeek: number;
  vocabStats: { total: number; mastered: number; learning: number };
  unresolvedMistakes: number;
  activePersonalSession: {
    id: string;
    weekNumber: number;
    focusLanguage: string;
    currentLang: string;
  } | null;
  personalCompletedInWeek: number;
}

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
  profiles: DashboardProfile[];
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
    enSample?: SamplePhrase | null;
    thSample?: SamplePhrase | null;
    zhSample?: SamplePhrase | null;
  } | null;
  completedInCurrentWeek: number;
  totalCompletedSessions: number;
  totalFamilyHours: number;
  targetTotalHours: number;
  recentSessions: Array<{
    id: string;
    mode: string;
    focusLanguage: string;
    ownerProfile?: { id: string; name: string; avatarEmoji: string } | null;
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

const PROFILE_THEMES: Record<string, { bar: string; badge: string; ring: string; tagRu: string }> = {
  mother: {
    bar: 'from-rose-500 to-pink-500',
    badge: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    ring: 'hover:border-rose-400',
    tagRu: 'С нуля · Бережный темп 0.75×',
  },
  son: {
    bar: 'from-violet-500 to-indigo-500',
    badge: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800',
    ring: 'hover:border-violet-400',
    tagRu: 'EN A2 игровой · TH/ZH с нуля',
  },
  father: {
    bar: 'from-sky-500 to-blue-600',
    badge: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
    ring: 'hover:border-sky-400',
    tagRu: 'EN A2+ разговорный · TH/ZH с нуля',
  },
};

export default function HomePage() {
  const router = useRouter();
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [startingFamily, setStartingFamily] = useState(false);
  const [startingProfile, setStartingProfile] = useState<string | null>(null);
  const [selectedLangByProfile, setSelectedLangByProfile] = useState<Record<string, FocusLang>>({
    mother: 'all',
    son: 'all',
    father: 'all',
  });
  const [todayWeekday, setTodayWeekday] = useState<number | null>(null);

  useEffect(() => {
    const jsDay = new Date().getDay();
    setTodayWeekday(jsDay === 0 ? 7 : jsDay);

    fetch('/api/dashboard')
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  async function handleStartPersonalLesson(p: DashboardProfile) {
    setStartingProfile(p.id);
    try {
      const focusLanguage = selectedLangByProfile[p.id] ?? 'all';
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'personal',
          ownerProfileId: p.id,
          focusLanguage,
          weekNumber: p.currentWeek ?? data?.settings?.currentWeek ?? 1,
        }),
      });
      const json = await res.json();
      if (json.session?.id) {
        router.push(`/lesson/${json.session.id}`);
      }
    } finally {
      setStartingProfile(null);
    }
  }

  async function handleStartFamilyLesson() {
    setStartingFamily(true);
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'family',
          weekNumber: data?.settings?.currentWeek ?? 1,
        }),
      });
      const json = await res.json();
      if (json.session?.id) {
        router.push(`/lesson/${json.session.id}`);
      }
    } finally {
      setStartingFamily(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-52 rounded-3xl bg-slate-200/80 dark:bg-slate-800/70" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-60 rounded-3xl bg-slate-200/80 dark:bg-slate-800/70" />
          <div className="h-60 rounded-3xl bg-slate-200/80 dark:bg-slate-800/70" />
          <div className="h-60 rounded-3xl bg-slate-200/80 dark:bg-slate-800/70" />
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

  const langCards: Array<{
    code: LanguageCode;
    flag: string;
    title: string;
    topic: string;
    sample?: SamplePhrase | null;
    badgeCls: string;
    borderCls: string;
    desc: string;
  }> = [
    {
      code: 'en',
      flag: '🇬🇧',
      title: 'Английский',
      topic: data.currentWeek?.enTopic ?? 'Знакомство и базовый диалог',
      sample: data.currentWeek?.enSample,
      badgeCls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
      borderCls: 'border-t-4 border-t-sky-500',
      desc: 'Живые диалоги, аудирование и естественные выражения без зубрёжки.',
    },
    {
      code: 'th',
      flag: '🇹🇭',
      title: 'Тайский',
      topic: data.currentWeek?.thTopic ?? '5 тонов и вежливые частицы',
      sample: data.currentWeek?.thSample,
      badgeCls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
      borderCls: 'border-t-4 border-t-amber-500',
      desc: '5 тонов, долгие и краткие гласные, частицы ครับ / ค่ะ.',
    },
    {
      code: 'zh',
      flag: '🇨🇳',
      title: 'Китайский Путунхуа',
      topic: data.currentWeek?.zhTopic ?? 'Pinyin и первые 4 тона',
      sample: data.currentWeek?.zhSample,
      badgeCls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
      borderCls: 'border-t-4 border-t-rose-500',
      desc: 'Pinyin с тонами, разговорные связки и постепенное узнавание иероглифов.',
    },
  ];

  // Put logged-in user first, then mother, son, father
  const orderedProfiles = [...data.profiles].sort((a, b) => {
    if (user) {
      if (a.id === user.profileId) return -1;
      if (b.id === user.profileId) return 1;
    }
    const order: Record<string, number> = { mother: 0, son: 1, father: 2 };
    return (order[a.id] ?? 9) - (order[b.id] ?? 9);
  });

  return (
    <div className="space-y-6 animate-pop-in">
      {/* Hero Academy Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-sky-600 text-white p-6 sm:p-8 shadow-xl">
        <div className="absolute -right-14 -top-16 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="absolute left-1/3 -bottom-20 w-72 h-72 rounded-full bg-amber-300/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-xs font-bold tracking-wider uppercase">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>THREE PEOPLE · PERSONAL & FAMILY TRACKS</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-400/20 text-emerald-100 text-xs font-bold border border-emerald-300/30">
                Неделя {data.currentWeek?.weekNumber ?? 1} / 104
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
              {data.currentWeek?.title ?? 'Семейная языковая академия'}
            </h1>

            <p className="text-xs sm:text-sm text-blue-100 max-w-xl">
              Выберите участника ниже для персонального урока 1-на-1 под его квалификацию и темп, либо соберитесь вместе на совместную сессию.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 text-xs text-blue-50 font-medium">
              <span className="inline-flex items-center gap-1.5 bg-white/15 px-3 py-1.5 rounded-xl">
                <Calendar className="w-3.5 h-3.5" />
                {scheduleLabels} в {data.settings?.scheduleTime ?? '19:00'}
              </span>
              <span className="inline-flex items-center gap-1.5 bg-white/15 px-3 py-1.5 rounded-xl">
                <Users className="w-3.5 h-3.5" />
                {data.totalFamilyHours} / {data.targetTotalHours} ч за 24 мес.
              </span>
            </div>

            {/* Quick-Jump Micro-Activity Chips */}
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                href="/vocabulary"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold transition"
              >
                <Layers className="w-3.5 h-3.5 text-amber-300" />
                <span>⚡ 5-мин карточки</span>
              </Link>
              <Link
                href="/scenarios"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold transition"
              >
                <Theater className="w-3.5 h-3.5 text-emerald-300" />
                <span>🎭 Живые сценарии</span>
              </Link>
              <Link
                href="/curriculum"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold transition"
              >
                <Map className="w-3.5 h-3.5 text-sky-200" />
                <span>🗺️ Карта 24 мес.</span>
              </Link>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            <div className="flex items-center gap-3.5 bg-white/15 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/20">
              <CircularProgressRing
                value={data.completedInCurrentWeek}
                max={3}
                size={60}
                strokeWidth={7}
                colorClass="text-emerald-300"
                trackClass="text-white/20"
                label={`${data.completedInCurrentWeek}/3`}
              />
              <div className="text-xs">
                <div className="font-display font-extrabold text-sm">Семейный ритм</div>
                <div className="text-blue-100">общих уроков в нед.</div>
              </div>
            </div>

            <div className="flex flex-col gap-2 w-full sm:w-auto">
              <Link href="/lesson" className="btn-3d bg-white hover:bg-amber-50 text-indigo-700 border-indigo-200 px-5 py-3 text-sm shadow-lg">
                <UserCheck className="w-4 h-4" />
                <span>Выбрать персональный урок</span>
              </Link>
              {data.activeSession ? (
                <Link
                  href={`/lesson/${data.activeSession.id}`}
                  className="btn-3d btn-3d-emerald px-5 py-2.5 text-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Продолжить общий урок (Нед. {data.activeSession.weekNumber})</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={handleStartFamilyLesson}
                  disabled={startingFamily}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{startingFamily ? 'Создаём...' : 'или провести совместный семейный (90 мин)'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Personal 1-on-1 Lesson Launchers by Qualification */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-black flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-indigo-600" />
              Персональные занятия 1-на-1 по уровню каждого
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              У каждого свой темп, своя неделя, личный словарь и AI-преподаватель строго под его квалификацию
            </p>
          </div>
          <Link href="/lesson" className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1">
            Все уроки и фильтры <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {orderedProfiles.map((p) => {
            const pTheme = PROFILE_THEMES[p.id] ?? PROFILE_THEMES.father;
            const chosenLang = selectedLangByProfile[p.id] ?? 'all';
            const isLaunching = startingProfile === p.id;
            return (
              <div
                key={p.id}
                className={`studio-card overflow-hidden flex flex-col justify-between ${pTheme.ring}`}
              >
                <div className={`h-2 bg-gradient-to-r ${pTheme.bar}`} />
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/profiles/${p.id}`} className="flex items-center gap-3 group">
                        <span className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-3xl shadow-inner group-hover:scale-105 transition">
                          {p.avatarEmoji}
                        </span>
                        <div>
                          <div className="font-extrabold text-base group-hover:text-indigo-600 transition flex items-center gap-2 flex-wrap">
                            <span>{p.name}</span>
                            {user?.profileId === p.id && (
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-600 text-white">
                                Это вы
                              </span>
                            )}
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              Нед. {p.currentWeek ?? 1}
                            </span>
                          </div>
                          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                            {pTheme.tagRu}
                          </div>
                        </div>
                      </Link>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`text-[11px] px-2 py-0.5 rounded-full border font-bold ${pTheme.badge}`}>
                        ⭐ {p.points} XP
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                        Уроков в нед.: {p.personalCompletedInWeek}/3
                      </span>
                      {p.streakCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-bold">
                          <Flame className="w-3 h-3" /> {p.streakCount}
                        </span>
                      )}
                    </div>

                    <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <CefrPassportBar language="en" currentLevel={p.levelEn} targetLevel={p.targetEn} />
                      <CefrPassportBar language="th" currentLevel={p.levelTh} targetLevel={p.targetTh} />
                      <CefrPassportBar language="zh" currentLevel={p.levelZh} targetLevel={p.targetZh} />
                    </div>

                    {/* Personal Language Focus Switcher */}
                    <div className="space-y-1.5 pt-2">
                      <div className="text-[11px] font-bold text-slate-500">Язык персонального урока:</div>
                      <div className="grid grid-cols-4 gap-1">
                        {(
                          [
                            ['all', 'Все 3'],
                            ['en', '🇬🇧 EN'],
                            ['th', '🇹🇭 TH'],
                            ['zh', '🇨🇳 ZH'],
                          ] as Array<[FocusLang, string]>
                        ).map(([code, lbl]) => (
                          <button
                            key={code}
                            type="button"
                            onClick={() =>
                              setSelectedLangByProfile((prev) => ({ ...prev, [p.id]: code }))
                            }
                            className={`py-1.5 px-1 rounded-xl text-[11px] font-extrabold border transition ${
                              chosenLang === code
                                ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm'
                                : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {p.activePersonalSession && (
                      <Link
                        href={`/lesson/${p.activePersonalSession.id}`}
                        className="btn-3d btn-3d-emerald w-full py-2.5 text-xs"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>
                          Продолжить (Нед. {p.activePersonalSession.weekNumber} ·{' '}
                          {p.activePersonalSession.currentLang.toUpperCase()})
                        </span>
                      </Link>
                    )}

                    <button
                      type="button"
                      disabled={isLaunching}
                      onClick={() => handleStartPersonalLesson(p)}
                      className="btn-3d btn-3d-primary w-full py-3 text-xs sm:text-sm"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>
                        {isLaunching
                          ? 'Открываем урок...'
                          : `Начать урок: ${p.name} (${chosenLang === 'all' ? 'все 3' : chosenLang.toUpperCase()})`}
                      </span>
                    </button>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                      <span>Слов: {p.vocabStats.learning + p.vocabStats.mastered}</span>
                      <Link
                        href={`/profiles/${p.id}`}
                        className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline inline-flex items-center gap-0.5"
                      >
                        Паспорт <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Phrase-of-the-Week Immersion Row */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold">
              Фразы текущей недели — послушайте прямо сейчас
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Нажмите «Слушать» или «Медленно», чтобы настроиться на 3 языка обучения
            </p>
          </div>
          <Link
            href={`/curriculum/${data.currentWeek?.weekNumber ?? 1}`}
            className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
          >
            Все выражения недели <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {langCards.map((lc) => (
            <div key={lc.code} className={`studio-card p-5 space-y-3 ${lc.borderCls}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-extrabold text-base flex items-center gap-2">
                  <span className="text-xl">{lc.flag}</span>
                  <span>{lc.title}</span>
                </span>
                <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${lc.badgeCls}`}>
                  30 мин
                </span>
              </div>

              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 line-clamp-1">
                Тема: {lc.topic}
              </div>

              {lc.sample ? (
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 space-y-2">
                  <div className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white leading-snug">
                    {lc.sample.original}
                  </div>
                  <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                    {lc.sample.transcription}
                  </div>
                  <ToneVisualizerBadge language={lc.code} toneInfo={lc.sample.toneInfo} />
                  <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lc.sample.translationRu}
                  </div>
                  <div className="pt-1">
                    <SpeakButtons text={lc.sample.original} language={lc.code} />
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">{lc.desc}</p>
              )}
            </div>
          ))}
        </div>

        {data.settings?.germanEnabled && (
          <div className="glass-card p-4 flex items-center justify-between text-xs border-dashed">
            <span>
              🇩🇪 <strong>Немецкий язык (дополнительно для Мамы):</strong> включён в настройках как резервный модуль на будущее.
            </span>
            <Link href="/admin" className="text-indigo-600 font-semibold hover:underline">
              Настройки →
            </Link>
          </div>
        )}
      </section>

      {/* Overall KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="studio-card p-4">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Путь 24 месяца</div>
          <div className="text-2xl font-display font-black mt-1">
            {data.settings?.currentWeek ?? 1}{' '}
            <span className="text-sm font-semibold text-slate-400">/ 104 нед.</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-2.5 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-sky-500 rounded-full transition-all"
              style={{ width: `${Math.max(4, weekProgressPct)}%` }}
            />
          </div>
        </div>

        <div className="studio-card p-4">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Всего проведено уроков</div>
          <div className="text-2xl font-display font-black mt-1">{data.totalCompletedSessions}</div>
          <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-1.5">
            Персональные и совместные
          </div>
        </div>

        <div className="studio-card p-4">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Активных слов</div>
          <div className="text-2xl font-display font-black mt-1">{totalVocabLearned}</div>
          <Link
            href="/vocabulary"
            className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline mt-1.5 inline-block"
          >
            Карточки и викторина →
          </Link>
        </div>

        <div className="studio-card p-4">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">На отработке</div>
          <div className="text-2xl font-display font-black mt-1">{data.weakSpots.length}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            Персональные подсказки AI
          </div>
        </div>
      </section>

      {/* Schedule Calendar + Analytics */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="studio-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-600" />
              Недельный ритм
            </h3>
            <Link href="/admin" className="text-xs font-bold text-indigo-600 hover:underline">
              Изменить
            </Link>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const isLessonDay = data.settings?.scheduleDays?.includes(day);
              const isToday = todayWeekday === day;
              return (
                <div
                  key={day}
                  className={`p-2 rounded-2xl text-center border text-xs transition ${
                    isLessonDay
                      ? 'bg-indigo-600 text-white border-indigo-700 font-bold shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-400'
                  } ${isToday ? 'ring-2 ring-amber-400 ring-offset-1 dark:ring-offset-slate-900' : ''}`}
                >
                  <div>{WEEKDAY_NAMES[day]}</div>
                  <div className="text-[10px] mt-1">{isLessonDay ? 'урок' : '—'}</div>
                </div>
              );
            })}
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs space-y-1">
            <div className="font-bold text-emerald-800 dark:text-emerald-300">
              Без перегрузки и гонки
            </div>
            <p className="text-emerald-700 dark:text-emerald-400">
              Каждый занимается в комфортном для своего уровня ритме — индивидуально или вместе.
            </p>
          </div>
        </div>

        <div className="studio-card p-5 space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold">Динамика каждого участника (XP и словарь)</h3>
            <Link href="/assessments" className="text-xs font-bold text-indigo-600 hover:underline">
              Контрольные испытания →
            </Link>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="name" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="Баллы" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                <Bar dataKey="Слов" fill="#10b981" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Weak Spots, Recent Lessons & Achievements */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="studio-card p-5 space-y-3">
          <h3 className="font-extrabold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-500" />
            Слабые места участников
          </h3>
          {data.weakSpots.length === 0 ? (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-500 space-y-2">
              <p>Неотработанных ошибок пока нет — AI аккуратно запишет их здесь по ходу живых уроков.</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {data.weakSpots.slice(0, 5).map((m) => (
                <Link
                  key={m.id}
                  href={`/profiles/${m.profile.id}`}
                  className="block p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900 text-xs hover:border-amber-400 transition"
                >
                  <div className="font-bold">
                    {m.profile.avatarEmoji} {m.profile.name} · {m.language.toUpperCase()}
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 truncate mt-0.5">
                    Эталон: {m.expectedPhrase}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="studio-card p-5 space-y-3">
          <h3 className="font-extrabold flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-500" />
            История занятий
          </h3>
          {data.recentSessions.length === 0 ? (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-500 space-y-3">
              <p>Завершённых уроков пока нет. Запустите персональный урок для любого участника выше!</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {data.recentSessions.map((s) => (
                <Link
                  key={s.id}
                  href={`/lesson/${s.id}`}
                  className="block p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs hover:border-indigo-400 transition"
                >
                  <div className="flex items-center justify-between font-bold gap-2">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      {s.mode === 'personal' && s.ownerProfile
                        ? `${s.ownerProfile.avatarEmoji} ${s.ownerProfile.name}`
                        : '👨‍👩‍👦 Семья'}{' '}
                      · Нед. {s.weekNumber}
                    </span>
                    <span className="text-indigo-600 dark:text-indigo-400 shrink-0">{s.familyScore}/100</span>
                  </div>
                  {s.summary && (
                    <p className="text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{s.summary}</p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="studio-card p-5 space-y-3">
          <h3 className="font-extrabold flex items-center gap-2">
            <Award className="w-4 h-4 text-violet-500" />
            Достижения
          </h3>
          {data.recentAchievements.length === 0 ? (
            <div className="p-4 rounded-2xl bg-violet-50/70 dark:bg-violet-950/20 border border-violet-200/60 dark:border-violet-900 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
              <div className="font-bold text-violet-700 dark:text-violet-300">
                🏆 Ближайшая награда: «Уверенный старт» (+30 XP)
              </div>
              <p>Откроется сразу после первого завершённого занятия с ответами.</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {data.recentAchievements.map((pa) => (
                <div
                  key={pa.id}
                  className="flex items-center justify-between p-3 rounded-2xl bg-violet-50/70 dark:bg-violet-950/20 border border-violet-200/70 dark:border-violet-900 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl">{pa.achievement.icon}</span>
                    <div>
                      <div className="font-bold">{pa.achievement.titleRu}</div>
                      <div className="text-slate-500">
                        {pa.profile.avatarEmoji} {pa.profile.name}
                      </div>
                    </div>
                  </div>
                  <span className="font-extrabold text-violet-600 dark:text-violet-400">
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
