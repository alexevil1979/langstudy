'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Play, CheckCircle2, Users, BookOpen } from 'lucide-react';
import { SpeakButtons } from '@/components/VoiceControls';
import { JointScenarioData, LanguageCode, LanguageWeekData } from '@/data/types';

interface WeekPayload {
  weekNumber: number;
  moduleNumber: number;
  moduleTitle: string;
  title: string;
  isDetailed: boolean;
  isCheckpoint: boolean;
  enData: LanguageWeekData;
  thData: LanguageWeekData;
  zhData: LanguageWeekData;
  jointScenario: JointScenarioData;
}

export default function CurriculumWeekPage({
  params,
}: {
  params: Promise<{ week: string }>;
}) {
  const { week: weekParam } = use(params);
  const router = useRouter();
  const [week, setWeek] = useState<WeekPayload | null>(null);
  const [activeLang, setActiveLang] = useState<LanguageCode>('en');
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    fetch(`/api/curriculum/${weekParam}`)
      .then((r) => r.json())
      .then((d) => setWeek(d.week ?? null));
  }, [weekParam]);

  async function startWeekLesson() {
    if (!week) return;
    setStarting(true);
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weekNumber: week.weekNumber }),
      });
      const data = await res.json();
      if (data.session?.id) {
        router.push(`/lesson/${data.session.id}`);
      }
    } finally {
      setStarting(false);
    }
  }

  if (!week) {
    return <div className="p-8 text-center text-sm text-slate-500">Загрузка материалов недели...</div>;
  }

  const langData =
    activeLang === 'en' ? week.enData : activeLang === 'th' ? week.thData : week.zhData;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/curriculum"
            className="inline-flex items-center gap-1 text-xs text-brand-600 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Ко всем 104 неделям
          </Link>
          <div className="text-xs text-slate-500">{week.moduleTitle}</div>
          <h1 className="text-2xl font-bold">{week.title}</h1>
        </div>

        <button
          type="button"
          onClick={startWeekLesson}
          disabled={starting}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>{starting ? 'Запуск...' : `Провести урок Недели ${week.weekNumber}`}</span>
        </button>
      </div>

      {/* Language Tabs */}
      <div className="flex gap-2">
        {(
          [
            ['en', '🇬🇧 Английский (30 мин)'],
            ['th', '🇹🇭 Тайский (30 мин)'],
            ['zh', '🇨🇳 Китайский (30 мин)'],
          ] as Array<[LanguageCode, string]>
        ).map(([code, label]) => (
          <button
            key={code}
            type="button"
            onClick={() => setActiveLang(code)}
            className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition ${
              activeLang === code
                ? 'bg-brand-600 text-white shadow'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-brand-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Topic, Objectives & Note */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-card p-5 space-y-3">
          <h2 className="font-bold flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-brand-500" />
            Тема: {langData.topic}
          </h2>
          <ul className="space-y-1.5 text-sm">
            {langData.objectives.map((o, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>{o}</span>
              </li>
            ))}
          </ul>
          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-xs text-slate-700 dark:text-slate-300">
            <strong>Методический акцент:</strong> {langData.grammarOrPhoneticsNoteRu}
          </div>
        </div>

        <div className="glass-card p-5 space-y-3">
          <h2 className="font-bold flex items-center gap-2">
            <Users className="w-4 h-4 text-violet-500" />
            Задания для трёх участников
          </h2>
          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
              <strong>🌸 Мать (бережно, медленно):</strong> {langData.tasks.mother}
            </div>
            <div className="p-3 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-900">
              <strong>🧑‍🚀 Сын (игровой формат):</strong> {langData.tasks.son}
            </div>
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900">
              <strong>👨‍💻 Отец (свободная речь):</strong> {langData.tasks.father}
            </div>
          </div>
        </div>
      </div>

      {/* Expressions with Audio */}
      <div className="glass-card p-5 space-y-3">
        <h2 className="font-bold">Новые выражения и аудиоматериалы</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {langData.expressions.map((e, i) => (
            <div key={i} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-lg font-bold">{e.original}</div>
                  <div className="text-xs font-mono text-brand-600 dark:text-brand-400">
                    {e.transcription}
                  </div>
                  {e.toneInfo && <div className="text-[11px] text-amber-600">Тоны: {e.toneInfo}</div>}
                </div>
                <SpeakButtons text={e.original} language={activeLang} highlightSlow />
              </div>
              <div className="text-sm font-medium">{e.translationRu}</div>
              <div className="text-xs text-slate-500">
                Пример: {e.exampleSentence} — {e.exampleTranslationRu}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Practice Dialogue & Audio Script */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-card p-5 space-y-3">
          <h2 className="font-bold">Практический семейный диалог</h2>
          <div className="space-y-2.5">
            {langData.dialogue.map((line, i) => (
              <div key={i} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-brand-600 dark:text-brand-400">{line.speaker}</span>
                  <SpeakButtons text={line.text} language={activeLang} />
                </div>
                <div className="text-sm font-semibold">{line.text}</div>
                <div className="font-mono text-slate-500">{line.transcription}</div>
                <div className="text-slate-600 dark:text-slate-300">{line.translationRu}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="glass-card p-5 space-y-2">
            <h2 className="font-bold">Домашнее необязательное повторение (5–10 мин)</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">{langData.optionalReview}</p>
            <div className="pt-2">
              <SpeakButtons text={langData.audioScript} language={activeLang} highlightSlow />
            </div>
          </div>

          <div className="glass-card p-5 space-y-2">
            <h2 className="font-bold">Критерии освоения</h2>
            <ul className="space-y-1 text-sm">
              {langData.masteryCriteria.map((c, i) => (
                <li key={i} className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="glass-card p-5 space-y-2">
            <h2 className="font-bold">Совместный сценарий: {week.jointScenario.title}</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">{week.jointScenario.settingRu}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
