'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, Search, Star, ArrowRight, Map, LayoutGrid, Play, Sparkles } from 'lucide-react';

interface WeekSummary {
  weekNumber: number;
  moduleNumber: number;
  moduleTitle: string;
  title: string;
  isDetailed: boolean;
  isCheckpoint: boolean;
  enTopic: string;
  thTopic: string;
  zhTopic: string;
  expressionsCount: number;
}

const MODULES = [
  { id: 0, label: 'Все 104 недели (24 мес.)', gradient: 'from-indigo-600 to-violet-600' },
  { id: 1, label: '1. Фундамент (1–12)', gradient: 'from-emerald-500 to-teal-600' },
  { id: 2, label: '2. Повседневность (13–24)', gradient: 'from-sky-500 to-indigo-600' },
  { id: 3, label: '3. Передвижение (25–36)', gradient: 'from-amber-500 to-orange-600' },
  { id: 4, label: '4. Жизнь за границей (37–48)', gradient: 'from-rose-500 to-pink-600' },
  { id: 5, label: '5. Социальное общение (49–60)', gradient: 'from-violet-500 to-purple-600' },
  { id: 6, label: '6. Практика (61–72)', gradient: 'from-cyan-500 to-blue-600' },
  { id: 7, label: '7. Свободное общение (73–84)', gradient: 'from-fuchsia-500 to-rose-600' },
  { id: 8, label: '8. Погружение (85–96)', gradient: 'from-indigo-600 to-blue-700' },
  { id: 9, label: '9. Финал (97–104)', gradient: 'from-amber-500 to-rose-600' },
];

const CURVE_OFFSETS = [0, -44, -68, -36, 0, 44, 68, 36];

export default function CurriculumPage() {
  const router = useRouter();
  const [weeks, setWeeks] = useState<WeekSummary[]>([]);
  const [currentWeek, setCurrentWeek] = useState(1);
  const [selectedWeek, setSelectedWeek] = useState<WeekSummary | null>(null);
  const [viewMode, setViewMode] = useState<'map' | 'grid'>('map');
  const [moduleFilter, setModuleFilter] = useState(0);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [startingWeek, setStartingWeek] = useState<number | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/curriculum').then((r) => r.json()),
      fetch('/api/dashboard').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([curr, dash]) => {
        const list: WeekSummary[] = curr.weeks ?? [];
        setWeeks(list);
        const activeWk = dash?.settings?.currentWeek ?? 1;
        setCurrentWeek(activeWk);
        setSelectedWeek(list.find((w) => w.weekNumber === activeWk) ?? list[0] ?? null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function startWeekSession(weekNumber: number) {
    setStartingWeek(weekNumber);
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weekNumber }),
      });
      const json = await res.json();
      if (json.session?.id) {
        router.push(`/lesson/${json.session.id}`);
      }
    } finally {
      setStartingWeek(null);
    }
  }

  const filtered = weeks.filter((w) => {
    if (moduleFilter !== 0 && w.moduleNumber !== moduleFilter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      w.title.toLowerCase().includes(q) ||
      w.enTopic.toLowerCase().includes(q) ||
      w.thTopic.toLowerCase().includes(q) ||
      w.zhTopic.toLowerCase().includes(q) ||
      String(w.weekNumber) === q
    );
  });

  // Group weeks by module for the Duolingo-style Journey Map
  const groupedModules = MODULES.filter((m) => m.id !== 0 && (moduleFilter === 0 || moduleFilter === m.id)).map(
    (m) => ({
      ...m,
      items: filtered.filter((w) => w.moduleNumber === m.id),
    })
  );

  return (
    <div className="space-y-6 animate-pop-in">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black flex items-center gap-2.5">
            <BookOpen className="w-7 h-7 text-indigo-600" />
            Карта пути на 24 месяца (104 недели)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            8 трёхмесячных модулей + финал · Сейчас вы на <strong className="text-indigo-600 dark:text-indigo-400">Неделе {currentWeek}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-2xl bg-white dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-700 text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition ${
                viewMode === 'map'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Map className="w-3.5 h-3.5" />
              Карта пути
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition ${
                viewMode === 'grid'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Сетка и поиск
            </button>
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск темы или недели..."
              className="w-full pl-9 pr-3 py-2 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Module Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {MODULES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setModuleFilter(m.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
              moduleFilter === m.id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 text-slate-600 dark:text-slate-300'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="studio-card p-8 text-center text-sm text-slate-500">
          Загружаем 104 недели программы...
        </div>
      ) : viewMode === 'map' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Winding Duolingo-Style Journey Path */}
          <div className="lg:col-span-2 space-y-8">
            {groupedModules.map((mod) => {
              if (mod.items.length === 0) return null;
              return (
                <div key={mod.id} className="studio-card overflow-hidden">
                  <div className={`bg-gradient-to-r ${mod.gradient} text-white p-5 flex items-center justify-between`}>
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider opacity-85">
                        Модуль {mod.id}
                      </div>
                      <h2 className="text-lg font-black">{mod.items[0]?.moduleTitle || mod.label}</h2>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-bold">
                      {mod.items.length} нед.
                    </span>
                  </div>

                  <div className="py-8 px-4 flex flex-col items-center gap-5 bg-gradient-to-b from-slate-50/40 to-transparent dark:from-slate-900/30">
                    {mod.items.map((w, idx) => {
                      const offset = CURVE_OFFSETS[idx % CURVE_OFFSETS.length];
                      const isCurrent = w.weekNumber === currentWeek;
                      const isCompleted = w.weekNumber < currentWeek;
                      const isSelected = selectedWeek?.weekNumber === w.weekNumber;

                      return (
                        <div
                          key={w.weekNumber}
                          style={{ transform: `translateX(${offset}px)` }}
                          className="relative flex flex-col items-center group transition-transform"
                        >
                          {isCurrent && (
                            <span className="mb-1.5 px-2.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black uppercase tracking-wider shadow animate-bounce">
                              Вы здесь
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedWeek(w)}
                            className={`relative w-16 h-16 rounded-full border-b-4 flex flex-col items-center justify-center font-display font-black transition-all active:translate-y-[2px] active:border-b-2 ${
                              isCurrent
                                ? 'bg-indigo-600 text-white border-indigo-800 ring-4 ring-indigo-300 dark:ring-indigo-800 shadow-lg scale-110'
                                : w.isCheckpoint
                                  ? 'bg-amber-400 text-slate-950 border-amber-600 shadow-md hover:scale-105'
                                  : isCompleted
                                    ? 'bg-emerald-500 text-white border-emerald-700 shadow hover:scale-105'
                                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-950 border hover:border-indigo-400 hover:scale-105'
                            } ${isSelected && !isCurrent ? 'ring-4 ring-sky-300 dark:ring-sky-800' : ''}`}
                            title={w.title}
                          >
                            {w.isCheckpoint ? (
                              <Star className="w-5 h-5 fill-current" />
                            ) : (
                              <span className="text-base leading-none">{w.weekNumber}</span>
                            )}
                            <span className="text-[9px] font-bold opacity-80 mt-0.5">
                              {w.isCheckpoint ? `Н.${w.weekNumber}` : 'нед.'}
                            </span>
                          </button>

                          <span className="mt-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 max-w-[150px] text-center truncate">
                            {w.title}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Sticky Selected Week Inspector Card */}
          {selectedWeek && (
            <div className="studio-card p-6 space-y-4 lg:sticky lg:top-6 border-t-4 border-t-indigo-600">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-extrabold text-indigo-600 dark:text-indigo-400">
                  Модуль {selectedWeek.moduleNumber} · Неделя {selectedWeek.weekNumber}
                </span>
                <div className="flex items-center gap-1">
                  {selectedWeek.isDetailed && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                      Подробная
                    </span>
                  )}
                  {selectedWeek.isCheckpoint && (
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                      <Star className="w-3 h-3 fill-current" /> Контроль
                    </span>
                  )}
                </div>
              </div>

              <h3 className="text-xl font-black leading-snug">{selectedWeek.title}</h3>

              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-900">
                  <div className="font-bold text-sky-700 dark:text-sky-300">🇬🇧 Английский (30 мин)</div>
                  <div className="mt-0.5 text-slate-700 dark:text-slate-200">{selectedWeek.enTopic}</div>
                </div>
                <div className="p-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900">
                  <div className="font-bold text-amber-800 dark:text-amber-300">🇹🇭 Тайский (30 мин)</div>
                  <div className="mt-0.5 text-slate-700 dark:text-slate-200">{selectedWeek.thTopic}</div>
                </div>
                <div className="p-3 rounded-2xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900">
                  <div className="font-bold text-rose-700 dark:text-rose-300">🇨🇳 Китайский (30 мин)</div>
                  <div className="mt-0.5 text-slate-700 dark:text-slate-200">{selectedWeek.zhTopic}</div>
                </div>
              </div>

              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                <span>Ключевых выражений недели: {selectedWeek.expressionsCount}</span>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  disabled={startingWeek === selectedWeek.weekNumber}
                  onClick={() => startWeekSession(selectedWeek.weekNumber)}
                  className="btn-3d btn-3d-primary w-full py-3 text-sm"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {startingWeek === selectedWeek.weekNumber
                      ? 'Запускаем урок...'
                      : `Начать урок (Неделя ${selectedWeek.weekNumber})`}
                  </span>
                </button>
                <Link
                  href={`/curriculum/${selectedWeek.weekNumber}`}
                  className="btn-3d btn-3d-neutral w-full py-2.5 text-xs"
                >
                  <span>Открыть подробный план недели</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((w) => {
            const isCurrent = w.weekNumber === currentWeek;
            return (
              <Link
                key={w.weekNumber}
                href={`/curriculum/${w.weekNumber}`}
                className={`studio-card p-5 hover:border-indigo-500 transition flex flex-col justify-between gap-3 group ${
                  isCurrent ? 'ring-2 ring-indigo-500' : ''
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-indigo-600 dark:text-indigo-400">
                      Модуль {w.moduleNumber} · Неделя {w.weekNumber}
                    </span>
                    <div className="flex items-center gap-1">
                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                          Текущая
                        </span>
                      )}
                      {w.isDetailed && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                          Подробная
                        </span>
                      )}
                      {w.isCheckpoint && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                          <Star className="w-3 h-3 fill-current" /> Контроль
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="font-extrabold text-sm group-hover:text-indigo-600 transition">
                    {w.title}
                  </h3>

                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    <div>🇬🇧 {w.enTopic}</div>
                    <div>🇹🇭 {w.thTopic}</div>
                    <div>🇨🇳 {w.zhTopic}</div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                  <span>Выражений: {w.expressionsCount}</span>
                  <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-bold">
                    Открыть план <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
