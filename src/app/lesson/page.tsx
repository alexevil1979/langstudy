'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Play,
  RotateCcw,
  Clock,
  CheckCircle2,
  Trash2,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '@/components/PinGate';
import { ProfileRole } from '@/data/types';

interface ProfileSummary {
  id: ProfileRole;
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
  currentWeek: number;
}

interface SessionRow {
  id: string;
  mode: string;
  ownerProfileId: string | null;
  ownerProfile?: { id: string; name: string; avatarEmoji: string } | null;
  focusLanguage: string;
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

type FocusLang = 'all' | 'en' | 'th' | 'zh';
type FilterOwner = 'all' | 'mother' | 'son' | 'father' | 'family';

export default function LessonLauncherPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileSummary[]>([]);
  const [mode, setMode] = useState<'personal' | 'family'>('personal');
  const [ownerId, setOwnerId] = useState<ProfileRole>(user?.profileId ?? 'mother');
  const [focusLang, setFocusLang] = useState<FocusLang>('all');
  const [selectedWeek, setSelectedWeek] = useState(1);
  const [familyDefaultWeek, setFamilyDefaultWeek] = useState(1);
  const [historyFilter, setHistoryFilter] = useState<FilterOwner>('all');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [sRes, dRes] = await Promise.all([fetch('/api/sessions'), fetch('/api/dashboard')]);
      const sJson = await sRes.json();
      const dJson = await dRes.json();
      setSessions(sJson.sessions ?? []);
      const profList: ProfileSummary[] = dJson.profiles ?? [];
      setProfiles(profList);
      const famWk = dJson.settings?.currentWeek ?? 1;
      setFamilyDefaultWeek(famWk);

      const initialOwner = profList.find((p) => p.id === ownerId);
      if (initialOwner?.currentWeek) {
        setSelectedWeek(initialOwner.currentWeek);
      } else {
        setSelectedWeek(famWk);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function selectOwner(id: ProfileRole) {
    setOwnerId(id);
    const p = profiles.find((pr) => pr.id === id);
    if (p?.currentWeek) setSelectedWeek(p.currentWeek);
  }

  function switchMode(nextMode: 'personal' | 'family') {
    setMode(nextMode);
    if (nextMode === 'family') {
      setSelectedWeek(familyDefaultWeek);
    } else {
      const p = profiles.find((pr) => pr.id === ownerId);
      setSelectedWeek(p?.currentWeek ?? familyDefaultWeek);
    }
  }

  async function startNewSession() {
    setCreating(true);
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          mode === 'personal'
            ? {
                mode: 'personal',
                ownerProfileId: ownerId,
                focusLanguage: focusLang,
                weekNumber: selectedWeek,
              }
            : {
                mode: 'family',
                weekNumber: selectedWeek,
              }
        ),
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

  const orderedProfiles = [...profiles].sort((a, b) => {
    const order: Record<string, number> = { mother: 0, son: 1, father: 2 };
    return (order[a.id] ?? 9) - (order[b.id] ?? 9);
  });

  const filteredSessions = sessions.filter((s) => {
    if (historyFilter === 'all') return true;
    if (historyFilter === 'family') return s.mode !== 'personal';
    return s.mode === 'personal' && s.ownerProfileId === historyFilter;
  });

  const unfinished = filteredSessions.filter((s) => s.status !== 'completed');
  const completed = filteredSessions.filter((s) => s.status === 'completed');

  const sessionOwnerLabel = (s: SessionRow) => {
    if (s.mode === 'personal' && s.ownerProfile) {
      return `${s.ownerProfile.avatarEmoji} ${s.ownerProfile.name} · Персональный`;
    }
    return '👨‍👩‍👦 Семейный';
  };

  return (
    <div className="space-y-6 animate-pop-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black">Учебные занятия (персонально и вместе)</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Проходите индивидуальные уроки с учётом вашей квалификации или объединяйтесь в общий семейный диалог
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex rounded-2xl bg-white dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-700 text-xs font-extrabold shrink-0">
          <button
            type="button"
            onClick={() => switchMode('personal')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl transition ${
              mode === 'personal'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>Персональный (1-на-1)</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode('family')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl transition ${
              mode === 'family'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Совместный семейный</span>
          </button>
        </div>
      </div>

      {/* Launcher Card */}
      <div className="studio-card p-6 space-y-5 border-t-4 border-t-indigo-600">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-indigo-600" />
          <h2 className="font-black text-lg">
            {mode === 'personal'
              ? 'Запустить персональный урок 1-на-1 с AI-преподавателем'
              : 'Запустить совместный семейный урок (3 человека)'}
          </h2>
        </div>

        {mode === 'personal' ? (
          <div className="space-y-5">
            {/* Persona Qualification Selector */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-slate-500">
                1. Кто сейчас занимается? (AI подстроит программу, темп и сложность):
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {orderedProfiles.map((p) => {
                  const selected = ownerId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => selectOwner(p.id)}
                      className={`p-4 rounded-2xl border text-left transition-all space-y-2 ${
                        selected
                          ? 'bg-gradient-to-br from-indigo-600 to-violet-600 text-white border-indigo-700 shadow-lg ring-2 ring-indigo-300 dark:ring-indigo-800'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-base">
                          {p.avatarEmoji} {p.name}
                        </span>
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                            selected ? 'bg-white/20 text-white' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          Нед. {p.currentWeek}
                        </span>
                      </div>
                      <div className={`text-[11px] font-bold ${selected ? 'text-indigo-100' : 'text-indigo-600 dark:text-indigo-400'}`}>
                        🇬🇧 {p.levelEn} · 🇹🇭 {p.levelTh} · 🇨🇳 {p.levelZh} · темп {p.speechRate}×
                      </div>
                      <p className={`text-xs line-clamp-2 ${selected ? 'text-white/90' : 'text-slate-500 dark:text-slate-400'}`}>
                        {p.pedagogicalNotes}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Focus Language Selector */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-slate-500">
                2. Выберите язык урока (можно тренировать один язык прицельно или все 3 блока подряд):
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(
                  [
                    ['all', '🌐 Все 3 языка (90 мин)', 'EN → TH → ZH'],
                    ['en', '🇬🇧 Только Английский', '30 мин фокус'],
                    ['th', '🇹🇭 Только Тайский', '30 мин фокус'],
                    ['zh', '🇨🇳 Только Китайский', '30 мин фокус'],
                  ] as Array<[FocusLang, string, string]>
                ).map(([code, title, sub]) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setFocusLang(code)}
                    className={`p-3 rounded-2xl border text-left transition ${
                      focusLang === code
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent shadow'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{title}</div>
                    <div className="text-[11px] opacity-75 mt-0.5">{sub}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border-l-4 border-l-sky-500 flex items-center gap-3">
              <span className="text-2xl">🇬🇧</span>
              <div>
                <div className="font-extrabold text-sm">Блок 1 · Английский (30 мин)</div>
                <div className="text-xs text-slate-500">Разговорная речь и аудирование</div>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border-l-4 border-l-amber-500 flex items-center gap-3">
              <span className="text-2xl">🇹🇭</span>
              <div>
                <div className="font-extrabold text-sm">Блок 2 · Тайский (30 мин)</div>
                <div className="text-xs text-slate-500">5 тонов, вежливость и письмо</div>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border-l-4 border-l-rose-500 flex items-center gap-3">
              <span className="text-2xl">🇨🇳</span>
              <div>
                <div className="font-extrabold text-sm">Блок 3 · Китайский (30 мин)</div>
                <div className="text-xs text-slate-500">Pinyin, 4 тона и иероглифы</div>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex-1 space-y-1.5">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
              {mode === 'personal' ? '3. Выберите учебную неделю (1–104):' : 'Выберите учебную неделю (1–104):'}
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
            <span>
              {creating
                ? 'Запускаем класс...'
                : mode === 'personal'
                  ? `Начать персональный урок`
                  : 'Начать совместный урок (90 мин)'}
            </span>
          </button>
        </div>
      </div>

      {/* History Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-slate-500">Фильтр по участнику / формату:</span>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'Все'],
              ['mother', '🌸 Мать'],
              ['son', '🧑‍🚀 Сын'],
              ['father', '👨‍💻 Отец'],
              ['family', '👨‍👩‍👦 Семейные'],
            ] as Array<[FilterOwner, string]>
          ).map(([f, lbl]) => (
            <button
              key={f}
              type="button"
              onClick={() => setHistoryFilter(f)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                historyFilter === f
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {lbl}
            </button>
          ))}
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
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                        {sessionOwnerLabel(s)}
                      </span>
                      <span className="font-extrabold text-sm">
                        Неделя {s.weekNumber} · {s.sessionIndex}/3
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        Прошло: {totalMin} мин · Фокус: {s.focusLanguage === 'all' ? 'Все 3' : s.focusLanguage.toUpperCase()} · Реплик: {s._count.turns}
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
            Пока нет завершённых занятий в этой категории. Запустите первый урок выше!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {completed.map((s) => (
              <Link
                key={s.id}
                href={`/lesson/${s.id}`}
                className="studio-card p-4 hover:border-indigo-400 transition space-y-1.5"
              >
                <div className="flex items-center justify-between font-bold text-sm gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>{sessionOwnerLabel(s)}</span>
                    <span className="text-slate-400">·</span>
                    <span>Неделя {s.weekNumber}</span>
                  </span>
                  <span className="text-indigo-600 dark:text-indigo-400 shrink-0">{s.familyScore}/100</span>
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
