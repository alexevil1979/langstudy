'use client';

import React, { useEffect, useState } from 'react';
import { Theater, Shuffle, Send, RefreshCw } from 'lucide-react';
import { SpeakButtons, VoicePracticeWidget } from '@/components/VoiceControls';
import { LanguageCode, ParticipantTasks, ProfileRole, ScenarioStarterPhrase } from '@/data/types';

interface ScenarioItem {
  id: string;
  slug: string;
  titleRu: string;
  category: string;
  difficulty: number;
  descriptionRu: string;
  settingRu: string;
  aiRoleRu: string;
  roles: ParticipantTasks;
  twists: string[];
  starterPhrases: Record<LanguageCode, ScenarioStarterPhrase[]>;
}

interface TurnBubble {
  sender: 'ai' | 'user';
  speakerName: string;
  targetText: string;
  transcription?: string;
  russianText?: string;
}

export default function ScenariosPage() {
  const [scenarios, setScenarios] = useState<ScenarioItem[]>([]);
  const [selected, setSelected] = useState<ScenarioItem | null>(null);
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [speakerRole, setSpeakerRole] = useState<ProfileRole>('mother');
  const [activeTwist, setActiveTwist] = useState('');
  const [roleSwapped, setRoleSwapped] = useState(false);
  const [turns, setTurns] = useState<TurnBubble[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    fetch('/api/scenarios')
      .then((r) => r.json())
      .then((d) => {
        const list = d.scenarios ?? [];
        setScenarios(list);
        if (list[0]) selectScenario(list[0]);
      });
  }, []);

  function selectScenario(s: ScenarioItem) {
    setSelected(s);
    const twist = s.twists[Math.floor(Math.random() * s.twists.length)] ?? s.twists[0];
    setActiveTwist(twist);
    setRoleSwapped(false);
    setTurns([
      {
        sender: 'ai',
        speakerName: s.aiRoleRu,
        targetText: s.starterPhrases[language]?.[0]?.original ?? 'Hello!',
        transcription: s.starterPhrases[language]?.[0]?.transcription,
        russianText: `Ситуация: ${s.settingRu} Неожиданная деталь: «${twist}». Мама, ваш ход первый — скажите простую вежливую фразу!`,
      },
    ]);
  }

  function randomizeDetails() {
    if (!selected) return;
    const otherTwists = selected.twists.filter((t) => t !== activeTwist);
    const pool = otherTwists.length ? otherTwists : selected.twists;
    const next = pool[Math.floor(Math.random() * pool.length)];
    setActiveTwist(next);
    setTurns((prev) => [
      ...prev,
      {
        sender: 'ai',
        speakerName: 'Ведущий',
        targetText: 'New detail!',
        russianText: `AI изменил детали ситуации, чтобы не заучивать шаблон: «${next}». Реагируйте по очереди!`,
      },
    ]);
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !input.trim()) return;
    const msg = input.trim();
    setInput('');
    const speakerLabel =
      speakerRole === 'mother' ? '🌸 Мать' : speakerRole === 'son' ? '🧑‍🚀 Сын' : '👨‍💻 Отец';

    setTurns((prev) => [...prev, { sender: 'user', speakerName: speakerLabel, targetText: msg }]);
    setSending(true);
    try {
      const res = await fetch(`/api/scenarios/${selected.slug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          speakerRole,
          userInput: msg,
          activeTwist,
          turnIndex: turns.length,
        }),
      });
      const data = await res.json();
      if (data.reply) {
        setTurns((prev) => [
          ...prev,
          {
            sender: 'ai',
            speakerName: selected.aiRoleRu,
            targetText: data.reply.targetText,
            transcription: data.reply.transcription,
            russianText: data.reply.russianText,
          },
        ]);
        if (data.reply.nextSpeakerRole) {
          setSpeakerRole(data.reply.nextSpeakerRole);
        }
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Theater className="w-6 h-6 text-brand-600" />
          Библиотека жизненных сценариев (15 ситуаций)
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          AI каждый раз меняет детали ситуации, чтобы семья училась спонтанному общению, а не зубрёжке
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Scenario Picker */}
        <div className="space-y-2 max-h-[680px] overflow-y-auto pr-1">
          {scenarios.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => selectScenario(s)}
              className={`w-full text-left p-3.5 rounded-2xl border transition ${
                selected?.id === s.id
                  ? 'bg-brand-600 text-white border-brand-600 shadow'
                  : 'glass-card hover:border-brand-400'
              }`}
            >
              <div className="flex items-center justify-between text-xs opacity-80">
                <span>{s.category}</span>
                <span>Сложность: {'★'.repeat(s.difficulty)}</span>
              </div>
              <div className="font-bold text-sm mt-0.5">{s.titleRu}</div>
              <div className={`text-xs mt-1 line-clamp-2 ${selected?.id === s.id ? 'text-blue-100' : 'text-slate-500'}`}>
                {s.descriptionRu}
              </div>
            </button>
          ))}
        </div>

        {/* Active Roleplay Studio */}
        {selected && (
          <div className="lg:col-span-2 space-y-4">
            <div className="glass-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold">{selected.titleRu}</h2>
                  <p className="text-xs text-slate-500">{selected.settingRu}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={randomizeDetails}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Новый поворот</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoleSwapped((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Поменять роли</span>
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs">
                <strong>Случайная деталь:</strong> {activeTwist}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30">
                  <strong>🌸 Мать:</strong>{' '}
                  {roleSwapped ? selected.roles.son : selected.roles.mother}
                </div>
                <div className="p-2.5 rounded-xl bg-violet-50 dark:bg-violet-950/30">
                  <strong>🧑‍🚀 Сын:</strong>{' '}
                  {roleSwapped ? selected.roles.father : selected.roles.son}
                </div>
                <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/30">
                  <strong>👨‍💻 Отец:</strong>{' '}
                  {roleSwapped ? selected.roles.mother : selected.roles.father}
                </div>
              </div>

              {/* Language & Speaker switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex gap-1.5">
                  {(['en', 'th', 'zh'] as LanguageCode[]).map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setLanguage(l)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        language === l
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                          : 'bg-slate-100 dark:bg-slate-800'
                      }`}
                    >
                      {l === 'en' ? '🇬🇧 EN' : l === 'th' ? '🇹🇭 TH' : '🇨🇳 ZH'}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1.5">
                  {(
                    [
                      ['mother', '🌸 Мать'],
                      ['son', '🧑‍🚀 Сын'],
                      ['father', '👨‍💻 Отец'],
                    ] as Array<[ProfileRole, string]>
                  ).map(([r, label]) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSpeakerRole(r)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        speakerRole === r
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Starter Phrases */}
            <div className="glass-card p-4 space-y-2">
              <div className="text-xs font-bold text-slate-500">Опорные фразы для сцены:</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {selected.starterPhrases[language]?.map((ph, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1">
                    <div className="font-bold">{ph.original}</div>
                    <div className="font-mono text-brand-600 dark:text-brand-400">{ph.transcription}</div>
                    <div className="text-slate-500">{ph.translationRu}</div>
                    <SpeakButtons text={ph.original} language={language} highlightSlow={speakerRole === 'mother'} />
                  </div>
                ))}
              </div>
            </div>

            {/* Live Roleplay Dialogue */}
            <div className="glass-card p-4 space-y-3">
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {turns.map((t, i) => (
                  <div
                    key={i}
                    className={`p-3 rounded-2xl text-xs space-y-1 ${
                      t.sender === 'ai'
                        ? 'bg-slate-100 dark:bg-slate-800 mr-8'
                        : 'bg-brand-600 text-white ml-8'
                    }`}
                  >
                    <div className="font-bold opacity-80">{t.speakerName}</div>
                    <div className="text-sm font-semibold">{t.targetText}</div>
                    {t.transcription && <div className="font-mono opacity-80">{t.transcription}</div>}
                    {t.russianText && <div className="pt-1 opacity-90">{t.russianText}</div>}
                    {t.sender === 'ai' && <SpeakButtons text={t.targetText} language={language} />}
                  </div>
                ))}
              </div>

              <VoicePracticeWidget
                language={language}
                speakerRole={speakerRole}
                expectedPhrase={selected.starterPhrases[language]?.[0]?.original ?? ''}
                mode="dialogue"
                onTranscriptReady={(tr) => {
                  if (tr) setInput(tr);
                }}
              />

              <form onSubmit={sendReply} className="flex gap-2">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ответ в сценарии..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>Отправить</span>
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
