'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Search, Star, ArrowRight } from 'lucide-react';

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
  { id: 0, label: 'Все 104 недели (24 мес.)' },
  { id: 1, label: '1. Фундамент (1–12)' },
  { id: 2, label: '2. Повседневность (13–24)' },
  { id: 3, label: '3. Передвижение (25–36)' },
  { id: 4, label: '4. Жизнь за границей (37–48)' },
  { id: 5, label: '5. Социальное общение (49–60)' },
  { id: 6, label: '6. Практика (61–72)' },
  { id: 7, label: '7. Свободное общение (73–84)' },
  { id: 8, label: '8. Погружение (85–96)' },
  { id: 9, label: '9. Финал (97–104)' },
];

export default function CurriculumPage() {
  const [weeks, setWeeks] = useState<WeekSummary[]>([]);
  const [moduleFilter, setModuleFilter] = useState(0);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/curriculum')
      .then((r) => r.json())
      .then((d) => setWeeks(d.weeks ?? []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = weeks.filter((w) => {
    if (moduleFilter !== 0 && w.moduleNumber !== moduleFilter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      w.title.toLowerCase().includes(q) ||
      w.enTopic.toLowerCase().includes(q) ||
      w.thTopic.toLowerCase().includes(q) ||
      w.zhTopic.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-brand-600" />
            Программа на 24 месяца (104 недели)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            8 трёхмесячных модулей + итоговый период · 3 занятия в неделю по 90 минут (~468 часов)
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск темы или недели..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
        </div>
      </div>

      {/* Module Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {MODULES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setModuleFilter(m.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition ${
              moduleFilter === m.id
                ? 'bg-brand-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-brand-400'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-sm text-slate-500">Загружаем 104 недели программы...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((w) => (
            <Link
              key={w.weekNumber}
              href={`/curriculum/${w.weekNumber}`}
              className="glass-card p-5 hover:border-brand-500 transition flex flex-col justify-between gap-3 group"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-brand-600 dark:text-brand-400">
                    Модуль {w.moduleNumber} · Неделя {w.weekNumber}
                  </span>
                  <div className="flex items-center gap-1">
                    {w.isDetailed && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                        Подробная
                      </span>
                    )}
                    {w.isCheckpoint && (
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                        <Star className="w-3 h-3 fill-current" /> Контроль
                      </span>
                    )}
                  </div>
                </div>

                <h3 className="font-bold text-sm group-hover:text-brand-600 transition">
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
                <span className="inline-flex items-center gap-1 text-brand-600 dark:text-brand-400 font-medium">
                  Открыть план <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
