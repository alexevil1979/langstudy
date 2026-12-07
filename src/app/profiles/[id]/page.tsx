'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, AlertCircle, Award, BookOpen, Play } from 'lucide-react';
import { CefrPassportBar } from '@/components/EdTechUI';

interface ProfileDetail {
  id: string;
  name: string;
  avatarEmoji: string;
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
  vocabBreakdown: {
    en: { total: number; mastered: number; learning: number };
    th: { total: number; mastered: number; learning: number };
    zh: { total: number; mastered: number; learning: number };
  };
  mistakes: Array<{
    id: string;
    language: string;
    category: string;
    originalInput: string;
    expectedPhrase: string;
    explanationRu: string;
    resolved: boolean;
    createdAt: string;
  }>;
  achievements: Array<{
    id: string;
    unlockedAt: string;
    achievement: { titleRu: string; descriptionRu: string; icon: string; points: number };
  }>;
  assessments: Array<{
    id: string;
    language: string;
    weekNumber: number;
    overallScore: number;
    levelBefore: string;
    levelAfter: string;
    feedbackRu: string;
  }>;
  sessionStats: Array<{
    id: string;
    turnsCount: number;
    pointsEarned: number;
    session: { id: string; mode?: string; weekNumber: number; sessionIndex: number; status: string; familyScore: number };
  }>;
}

type FocusLang = 'all' | 'en' | 'th' | 'zh';

export default function ProfileDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileDetail | null>(null);
  const [focusLang, setFocusLang] = useState<FocusLang>('all');
  const [starting, setStarting] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/profiles/${id}`);
    if (res.ok) {
      const data = await res.json();
      setProfile(data.profile);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function resolveMistake(mistakeId: string) {
    await fetch(`/api/mistakes/${mistakeId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resolved: true }),
    });
    load();
  }

  async function startPersonalLesson() {
    if (!profile) return;
    setStarting(true);
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'personal',
          ownerProfileId: profile.id,
          focusLanguage: focusLang,
          weekNumber: profile.currentWeek ?? 1,
        }),
      });
      const json = await res.json();
      if (json.session?.id) {
        router.push(`/lesson/${json.session.id}`);
      }
    } finally {
      setStarting(false);
    }
  }

  if (!profile) {
    return (
      <div className="studio-card p-8 text-center text-sm text-slate-500">
        Загружаем языковой паспорт...
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-pop-in">
      <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline">
        <ArrowLeft className="w-3.5 h-3.5" /> На главную панель
      </Link>

      {/* Header + Quick Personal Launch */}
      <div className="studio-card p-6 space-y-5 border-t-4 border-t-indigo-600">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <span className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-4xl shadow-inner shrink-0">
              {profile.avatarEmoji}
            </span>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-black">{profile.name}</h1>
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold">
                  Личная неделя: {profile.currentWeek ?? 1} / 104
                </span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">{profile.bio}</p>
              <p className="text-xs text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800 p-3 rounded-2xl mt-2">
                <strong>Методика AI для участника:</strong> {profile.pedagogicalNotes}
              </p>
            </div>
          </div>

          <div className="flex gap-3 shrink-0 text-center">
            <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800 min-w-[78px]">
              <div className="text-[11px] font-bold text-slate-500">XP</div>
              <div className="text-xl font-display font-black text-indigo-600 dark:text-indigo-400">{profile.points}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 min-w-[78px]">
              <div className="text-[11px] font-bold text-slate-500">Темп</div>
              <div className="text-xl font-display font-black">{profile.speechRate}×</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 min-w-[78px]">
              <div className="text-[11px] font-bold text-slate-500">Минут</div>
              <div className="text-xl font-display font-black">{profile.totalMinutes}</div>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-500 mr-1">Язык персонального урока:</span>
            {(
              [
                ['all', '🌐 Все 3'],
                ['en', '🇬🇧 EN'],
                ['th', '🇹🇭 TH'],
                ['zh', '🇨🇳 ZH'],
              ] as Array<[FocusLang, string]>
            ).map(([code, lbl]) => (
              <button
                key={code}
                type="button"
                onClick={() => setFocusLang(code)}
                className={`px-3 py-1.5 rounded-full text-xs font-extrabold transition ${
                  focusLang === code
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={starting}
            onClick={startPersonalLesson}
            className="btn-3d btn-3d-primary px-5 py-2.5 text-xs sm:text-sm"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>
              {starting
                ? 'Запускаем урок...'
                : `Начать персональный урок (Нед. ${profile.currentWeek ?? 1})`}
            </span>
          </button>
        </div>
      </div>

      {/* Levels & Vocab Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(
          [
            ['en', profile.levelEn, profile.targetEn, profile.vocabBreakdown.en],
            ['th', profile.levelTh, profile.targetTh, profile.vocabBreakdown.th],
            ['zh', profile.levelZh, profile.targetZh, profile.vocabBreakdown.zh],
          ] as const
        ).map(([code, lvl, target, stats]) => (
          <div key={code} className="studio-card p-5 space-y-3">
            <CefrPassportBar language={code} currentLevel={lvl} targetLevel={target} />
            <div className="text-xs text-slate-500 pt-1">
              Слов в словаре: <strong>{stats.total}</strong> · Изучается: <strong>{stats.learning}</strong> · Освоено: <strong>{stats.mastered}</strong>
            </div>
            <Link href="/vocabulary" className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-block">
              Открыть личный словарь →
            </Link>
          </div>
        ))}
      </div>

      {/* Mistakes & Achievements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="studio-card p-5 space-y-3">
          <h2 className="font-extrabold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-500" />
            Личные ошибки и слабые места
          </h2>
          {profile.mistakes.length === 0 ? (
            <p className="text-xs text-slate-500">Пока ошибок не зафиксировано.</p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {profile.mistakes.map((m) => (
                <div
                  key={m.id}
                  className={`p-3.5 rounded-2xl border text-xs space-y-1.5 ${
                    m.resolved
                      ? 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-60'
                      : 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>
                      {m.language.toUpperCase()} · {m.category}
                    </span>
                    {!m.resolved ? (
                      <button
                        type="button"
                        onClick={() => resolveMistake(m.id)}
                        className="btn-3d btn-3d-emerald px-3 py-1 text-[11px]"
                      >
                        Отработано ✓
                      </button>
                    ) : (
                      <span className="text-emerald-600 font-bold">Отработано</span>
                    )}
                  </div>
                  <div>Было: «{m.originalInput}»</div>
                  <div className="font-bold">Правильно: {m.expectedPhrase}</div>
                  <div className="text-slate-600 dark:text-slate-300">{m.explanationRu}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="studio-card p-5 space-y-3">
          <h2 className="font-extrabold flex items-center gap-2">
            <Award className="w-4 h-4 text-violet-500" />
            Личные достижения
          </h2>
          {profile.achievements.length === 0 ? (
            <p className="text-xs text-slate-500">Первые награды появятся после начала занятий и голосовых ответов.</p>
          ) : (
            <div className="space-y-2.5">
              {profile.achievements.map((a) => (
                <div key={a.id} className="flex items-center justify-between p-3.5 rounded-2xl bg-violet-50/60 dark:bg-violet-950/20 border border-violet-200/60 dark:border-violet-900 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{a.achievement.icon}</span>
                    <div>
                      <div className="font-extrabold">{a.achievement.titleRu}</div>
                      <div className="text-slate-500">{a.achievement.descriptionRu}</div>
                    </div>
                  </div>
                  <span className="font-black text-violet-600">+{a.achievement.points}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Session & Assessment History */}
      <div className="studio-card p-5 space-y-3">
        <h2 className="font-extrabold flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-indigo-500" />
          История участия в уроках
        </h2>
        {profile.sessionStats.length === 0 ? (
          <p className="text-xs text-slate-500">История занятий появится после первого урока.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {profile.sessionStats.map((st) => (
              <Link
                key={st.id}
                href={`/lesson/${st.session.id}`}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1 hover:border-indigo-400 border border-slate-200/70 dark:border-slate-700 transition"
              >
                <div className="font-extrabold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  {st.session.mode === 'personal' ? 'Персональный · ' : 'Семейный · '}
                  Неделя {st.session.weekNumber} ({st.session.sessionIndex}/3)
                </div>
                <div>Реплик: {st.turnsCount} · Баллов: +{st.pointsEarned} XP</div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
