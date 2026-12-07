'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, AlertCircle, Award, BookOpen } from 'lucide-react';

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
    session: { id: string; weekNumber: number; sessionIndex: number; status: string; familyScore: number };
  }>;
}

export default function ProfileDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [profile, setProfile] = useState<ProfileDetail | null>(null);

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

  if (!profile) {
    return <div className="p-8 text-center text-sm text-slate-500">Загрузка профиля...</div>;
  }

  return (
    <div className="space-y-6">
      <Link href="/" className="inline-flex items-center gap-1 text-xs text-brand-600 hover:underline">
        <ArrowLeft className="w-3.5 h-3.5" /> На главную панель
      </Link>

      {/* Header */}
      <div className="glass-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="text-5xl">{profile.avatarEmoji}</span>
          <div className="space-y-1">
            <h1 className="text-2xl font-bold">{profile.name}</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">{profile.bio}</p>
            <p className="text-xs text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-950/30 p-2.5 rounded-xl mt-2">
              <strong>Методика AI для участника:</strong> {profile.pedagogicalNotes}
            </p>
          </div>
        </div>

        <div className="flex gap-3 shrink-0 text-center">
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800">
            <div className="text-xs text-slate-500">Баллы</div>
            <div className="text-xl font-bold">{profile.points}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800">
            <div className="text-xs text-slate-500">Темп речи</div>
            <div className="text-xl font-bold">{profile.speechRate}×</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800">
            <div className="text-xs text-slate-500">Минут</div>
            <div className="text-xl font-bold">{profile.totalMinutes}</div>
          </div>
        </div>
      </div>

      {/* Levels & Vocab Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(
          [
            ['🇬🇧 Английский', profile.levelEn, profile.targetEn, profile.vocabBreakdown.en],
            ['🇹🇭 Тайский', profile.levelTh, profile.targetTh, profile.vocabBreakdown.th],
            ['🇨🇳 Китайский', profile.levelZh, profile.targetZh, profile.vocabBreakdown.zh],
          ] as const
        ).map(([title, lvl, target, stats]) => (
          <div key={title} className="glass-card p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold">{title}</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-brand-100 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300 font-bold">
                {lvl} → {target}
              </span>
            </div>
            <div className="text-xs text-slate-500">
              Слов в словаре: {stats.total} · Изучается: {stats.learning} · Освоено: {stats.mastered}
            </div>
            <Link href="/vocabulary" className="text-xs text-brand-600 hover:underline inline-block">
              Открыть личный словарь →
            </Link>
          </div>
        ))}
      </div>

      {/* Mistakes & Achievements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-card p-5 space-y-3">
          <h2 className="font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-500" />
            Личные ошибки и слабые места
          </h2>
          {profile.mistakes.length === 0 ? (
            <p className="text-xs text-slate-500">Пока ошибок не зафиксировано.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {profile.mistakes.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-xl border text-xs space-y-1.5 ${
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
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px]"
                      >
                        Отработано ✓
                      </button>
                    ) : (
                      <span className="text-emerald-600">Отработано</span>
                    )}
                  </div>
                  <div>Было: «{m.originalInput}»</div>
                  <div className="font-semibold">Правильно: {m.expectedPhrase}</div>
                  <div className="text-slate-600 dark:text-slate-300">{m.explanationRu}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card p-5 space-y-3">
          <h2 className="font-bold flex items-center gap-2">
            <Award className="w-4 h-4 text-violet-500" />
            Личные достижения
          </h2>
          {profile.achievements.length === 0 ? (
            <p className="text-xs text-slate-500">Первые награды появятся после начала занятий и голосовых ответов.</p>
          ) : (
            <div className="space-y-2">
              {profile.achievements.map((a) => (
                <div key={a.id} className="flex items-center justify-between p-3 rounded-xl bg-violet-50/60 dark:bg-violet-950/20 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{a.achievement.icon}</span>
                    <div>
                      <div className="font-bold">{a.achievement.titleRu}</div>
                      <div className="text-slate-500">{a.achievement.descriptionRu}</div>
                    </div>
                  </div>
                  <span className="font-bold text-violet-600">+{a.achievement.points}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Session & Assessment History */}
      <div className="glass-card p-5 space-y-3">
        <h2 className="font-bold flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-brand-500" />
          История участия в уроках
        </h2>
        {profile.sessionStats.length === 0 ? (
          <p className="text-xs text-slate-500">История занятий появится после первого урока.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {profile.sessionStats.map((st) => (
              <Link
                key={st.id}
                href={`/lesson/${st.session.id}`}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1 hover:border-brand-400 border border-transparent"
              >
                <div className="font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  Неделя {st.session.weekNumber} · Урок {st.session.sessionIndex}/3
                </div>
                <div>Реплик: {st.turnsCount} · Баллов: +{st.pointsEarned}</div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
