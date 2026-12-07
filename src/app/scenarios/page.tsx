'use client';

import React, { useEffect, useState } from 'react';
import { Theater, Shuffle, Send, RefreshCw, Dice5, CornerDownRight } from 'lucide-react';
import { SpeakButtons, VoicePracticeWidget } from '@/components/VoiceControls';
import { AiCoachOrb } from '@/components/EdTechUI';
import { useAuth } from '@/components/PinGate';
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

function getCategoryVisual(category: string): { emoji: string; gradient: string } {
  const c = category.toLowerCase();
  if (c.includes('кафе') || c.includes('еда') || c.includes('рестор')) {
    return { emoji: '🍜', gradient: 'from-amber-500 to-orange-600' };
  }
  if (c.includes('аэро') || c.includes('транспорт') || c.includes('такси') || c.includes('дорог')) {
    return { emoji: '✈️', gradient: 'from-sky-500 to-indigo-600' };
  }
  if (c.includes('отель') || c.includes('жиль') || c.includes('быт')) {
    return { emoji: '🏨', gradient: 'from-emerald-500 to-teal-600' };
  }
  if (c.includes('магаз') || c.includes('рынок') || c.includes('покуп')) {
    return { emoji: '🛍️', gradient: 'from-rose-500 to-pink-600' };
  }
  if (c.includes('врач') || c.includes('аптек') || c.includes('здоров')) {
    return { emoji: '🩺', gradient: 'from-cyan-500 to-blue-600' };
  }
  return { emoji: '🎭', gradient: 'from-violet-600 to-indigo-600' };
}

export default function ScenariosPage() {
  const { user } = useAuth();
  const [scenarios, setScenarios] = useState<ScenarioItem[]>([]);
  const [selected, setSelected] = useState<ScenarioItem | null>(null);
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [speakerRole, setSpeakerRole] = useState<ProfileRole>(user?.profileId ?? 'mother');
  const [activeTwist, setActiveTwist] = useState('');
  const [roleSwapped, setRoleSwapped] = useState(false);
  const [turns, setTurns] = useState<TurnBubble[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const selectScenario = (s: ScenarioItem, lang: LanguageCode = language) => {
    setSelected(s);
    const twist = s.twists[Math.floor(Math.random() * s.twists.length)] ?? s.twists[0];
    setActiveTwist(twist);
    setRoleSwapped(false);
    setTurns([
      {
        sender: 'ai',
        speakerName: s.aiRoleRu,
        targetText: s.starterPhrases[lang]?.[0]?.original ?? 'Hello!',
        transcription: s.starterPhrases[lang]?.[0]?.transcription,
        russianText: `Ситуация: ${s.settingRu} Неожиданная деталь: «${twist}». Мама, ваш ход первый — скажите простую вежливую фразу!`,
      },
    ]);
  };

  useEffect(() => {
    fetch('/api/scenarios')
      .then((r) => r.json())
      .then((d) => {
        const list = d.scenarios ?? [];
        setScenarios(list);
        if (list[0]) selectScenario(list[0], 'en');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pickRandomScenario() {
    if (scenarios.length === 0) return;
    const pool = scenarios.filter((s) => s.id !== selected?.id);
    const target = (pool.length ? pool : scenarios)[Math.floor(Math.random() * (pool.length || scenarios.length))];
    selectScenario(target);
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

  const selectedVisual = selected ? getCategoryVisual(selected.category) : null;

  return (
    <div className="space-y-6 animate-pop-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black flex items-center gap-2.5">
            <Theater className="w-7 h-7 text-violet-600" />
            Ролевая студия (15 живых ситуаций)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            AI каждый раз меняет детали сцены, чтобы семья училась спонтанной речи, а не заученным диалогам
          </p>
        </div>

        <button
          type="button"
          onClick={pickRandomScenario}
          className="btn-3d btn-3d-violet px-4 py-2.5 text-xs sm:text-sm shrink-0"
        >
          <Dice5 className="w-4 h-4" />
          <span>Случайная ситуация</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Scenario Picker */}
        <div className="space-y-2.5 max-h-[720px] overflow-y-auto pr-1">
          {scenarios.map((s) => {
            const vis = getCategoryVisual(s.category);
            const active = selected?.id === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => selectScenario(s)}
                className={`w-full text-left p-4 rounded-2xl border transition-all flex items-start gap-3 ${
                  active
                    ? `bg-gradient-to-r ${vis.gradient} text-white border-transparent shadow-lg`
                    : 'studio-card hover:border-indigo-400'
                }`}
              >
                <span
                  className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 ${
                    active ? 'bg-white/20' : 'bg-slate-100 dark:bg-slate-800'
                  }`}
                >
                  {vis.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between text-[11px] opacity-85 font-semibold">
                    <span>{s.category}</span>
                    <span>{'★'.repeat(s.difficulty)}</span>
                  </div>
                  <div className="font-extrabold text-sm mt-0.5 truncate">{s.titleRu}</div>
                  <div className={`text-xs mt-1 line-clamp-2 ${active ? 'text-white/90' : 'text-slate-500'}`}>
                    {s.descriptionRu}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Roleplay Studio */}
        {selected && selectedVisual && (
          <div className="lg:col-span-2 space-y-4">
            <div className="studio-card overflow-hidden">
              <div className={`bg-gradient-to-r ${selectedVisual.gradient} text-white p-5 flex flex-wrap items-center justify-between gap-3`}>
                <div className="flex items-center gap-3">
                  <span className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center text-2xl">
                    {selectedVisual.emoji}
                  </span>
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider opacity-85">
                      {selected.category} · AI играет: {selected.aiRoleRu}
                    </div>
                    <h2 className="text-xl font-black">{selected.titleRu}</h2>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={randomizeDetails}
                    className="btn-3d bg-white text-slate-900 border-slate-200 px-3.5 py-2 text-xs"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Новый поворот</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoleSwapped((v) => !v)}
                    className="btn-3d bg-white/20 hover:bg-white/30 text-white border-white/30 px-3.5 py-2 text-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Поменять роли</span>
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300">{selected.settingRu}</p>

                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs">
                  ⚡ <strong>Неожиданная деталь сцены:</strong> {activeTwist}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="p-3 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900">
                    <strong>🌸 Мать:</strong>{' '}
                    {roleSwapped ? selected.roles.son : selected.roles.mother}
                  </div>
                  <div className="p-3 rounded-2xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200/60 dark:border-violet-900">
                    <strong>🧑‍🚀 Сын:</strong>{' '}
                    {roleSwapped ? selected.roles.father : selected.roles.son}
                  </div>
                  <div className="p-3 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/60 dark:border-sky-900">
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
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                          language === l
                            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                            : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200'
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
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                          speakerRole === r
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Starter Phrases */}
            <div className="studio-card p-4 space-y-2.5">
              <div className="text-xs font-extrabold text-slate-500">
                Опорные фразы (нажмите, чтобы вставить в ответ):
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {selected.starterPhrases[language]?.map((ph, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 text-xs space-y-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => setInput(ph.original)}
                      className="text-left w-full group"
                    >
                      <div className="font-extrabold group-hover:text-indigo-600 transition flex items-start justify-between gap-1">
                        <span>{ph.original}</span>
                        <CornerDownRight className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                      </div>
                      <div className="font-mono text-indigo-600 dark:text-indigo-400">{ph.transcription}</div>
                      <div className="text-slate-500 mt-0.5">{ph.translationRu}</div>
                    </button>
                    <SpeakButtons text={ph.original} language={language} highlightSlow={speakerRole === 'mother'} />
                  </div>
                ))}
              </div>
            </div>

            {/* Live Roleplay Dialogue */}
            <div className="studio-card p-5 space-y-4">
              <AiCoachOrb
                state={sending ? 'thinking' : 'idle'}
                label={`Собеседник AI: ${selected.aiRoleRu}`}
                sublabel={`Сейчас говорит: ${speakerRole === 'mother' ? '🌸 Мать' : speakerRole === 'son' ? '🧑‍🚀 Сын' : '👨‍💻 Отец'}`}
              />

              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {turns.map((t, i) => (
                  <div
                    key={i}
                    className={`p-3.5 rounded-2xl text-xs space-y-1.5 animate-pop-in ${
                      t.sender === 'ai'
                        ? 'bg-slate-100 dark:bg-slate-800 mr-8 rounded-tl-md'
                        : 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white ml-8 rounded-tr-md shadow'
                    }`}
                  >
                    <div className="font-extrabold opacity-85">{t.speakerName}</div>
                    <div className="text-sm font-bold">{t.targetText}</div>
                    {t.transcription && <div className="font-mono opacity-85">{t.transcription}</div>}
                    {t.russianText && <div className="pt-1 opacity-90">{t.russianText}</div>}
                    {t.sender === 'ai' && (
                      <div className="pt-1">
                        <SpeakButtons text={t.targetText} language={language} highlightSlow={speakerRole === 'mother'} />
                      </div>
                    )}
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
                  className="flex-1 px-4 py-3 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="btn-3d btn-3d-primary px-5 py-3 text-sm"
                >
                  <Send className="w-4 h-4" />
                  <span>{sending ? '...' : 'Отправить'}</span>
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
