'use client';

import React, { use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Pause,
  Play,
  Save,
  Send,
  Lightbulb,
  RefreshCw,
  Zap,
  HelpCircle,
  CheckCircle2,
  ArrowRight,
  Users,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { SpeakButtons, VoicePracticeWidget } from '@/components/VoiceControls';
import { JointScenarioData, LanguageCode, LanguageWeekData, ProfileRole } from '@/data/types';

interface ProfileItem {
  id: ProfileRole;
  name: string;
  avatarEmoji: string;
  speechRate: number;
  levelEn: string;
  levelTh: string;
  levelZh: string;
}

interface TurnItem {
  id: string;
  language: LanguageCode;
  stage: number;
  sender: 'ai' | 'participant' | 'system';
  profileId: string | null;
  profile?: { name: string; avatarEmoji: string } | null;
  targetText: string;
  transcription?: string | null;
  russianText?: string | null;
  isError: boolean;
  correctionData?: string | null;
  score?: number | null;
}

interface SessionDetail {
  id: string;
  weekNumber: number;
  sessionIndex: number;
  status: 'in_progress' | 'paused' | 'completed';
  currentLang: LanguageCode;
  currentStage: number;
  activeSpeakerRole: ProfileRole;
  elapsedEnSec: number;
  elapsedThSec: number;
  elapsedZhSec: number;
  scenarioTwist: string | null;
  familyScore: number;
  summary: string | null;
  turns: TurnItem[];
  participantStats: Array<{
    profileId: string;
    scoreEn: number;
    scoreTh: number;
    scoreZh: number;
    turnsCount: number;
    pointsEarned: number;
    profile: ProfileItem;
  }>;
}

const LANG_ORDER: LanguageCode[] = ['en', 'th', 'zh'];
const LANG_LABELS: Record<LanguageCode, string> = {
  en: '🇬🇧 Английский',
  th: '🇹🇭 Тайский',
  zh: '🇨🇳 Китайский',
};

const STAGES = [
  { id: 1, label: '1. Приветствие' },
  { id: 2, label: '2. Выражения и голос' },
  { id: 3, label: '3. Совместный диалог' },
  { id: 4, label: '4. Испытание и квиз' },
];

function formatTimer(sec: number, blockSeconds: number) {
  const remaining = Math.max(0, blockSeconds - sec);
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export default function JointLessonPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = use(params);

  const [session, setSession] = useState<SessionDetail | null>(null);
  const [profiles, setProfiles] = useState<ProfileItem[]>([]);
  const [week, setWeek] = useState<{
    weekNumber: number;
    title: string;
    enData: LanguageWeekData;
    thData: LanguageWeekData;
    zhData: LanguageWeekData;
    jointScenario: JointScenarioData;
  } | null>(null);
  const [blockMinutes, setBlockMinutes] = useState(30);

  const [currentLang, setCurrentLang] = useState<LanguageCode>('en');
  const [currentStage, setCurrentStage] = useState(1);
  const [activeSpeaker, setActiveSpeaker] = useState<ProfileRole>('mother');
  const [elapsed, setElapsed] = useState({ en: 0, th: 0, zh: 0 });
  const [isPaused, setIsPaused] = useState(false);

  const [textInput, setTextInput] = useState('');
  const [sending, setSending] = useState(false);
  const [savingText, setSavingText] = useState('');
  const [completionInfo, setCompletionInfo] = useState<{
    summary: string;
    familyScore: number;
    unlockedAchievements: string[];
  } | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const loadSession = useCallback(async () => {
    const res = await fetch(`/api/sessions/${sessionId}`);
    if (!res.ok) return;
    const data = await res.json();
    setSession(data.session);
    setProfiles(data.profiles ?? []);
    setWeek(data.week);
    if (data.settings?.blockMinutes) setBlockMinutes(data.settings.blockMinutes);
    if (data.session) {
      setCurrentLang(data.session.currentLang);
      setCurrentStage(data.session.currentStage);
      setActiveSpeaker(data.session.activeSpeakerRole);
      setElapsed({
        en: data.session.elapsedEnSec,
        th: data.session.elapsedThSec,
        zh: data.session.elapsedZhSec,
      });
      setIsPaused(data.session.status === 'paused');
    }
  }, [sessionId]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  // 1-second timer tick
  useEffect(() => {
    if (!session || session.status === 'completed' || isPaused) return;
    const timer = setInterval(() => {
      setElapsed((prev) => ({
        ...prev,
        [currentLang]: prev[currentLang] + 1,
      }));
    }, 1000);
    return () => clearInterval(timer);
  }, [session, isPaused, currentLang]);

  // Auto-save progress every 15 seconds
  const saveProgress = useCallback(
    async (overrides?: Partial<{ status: 'in_progress' | 'paused' | 'completed'; lang: LanguageCode; stage: number; speaker: ProfileRole }>) => {
      if (!session || session.status === 'completed') return;
      setSavingText('Сохраняем...');
      const res = await fetch(`/api/sessions/${session.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: overrides?.status ?? (isPaused ? 'paused' : 'in_progress'),
          currentLang: overrides?.lang ?? currentLang,
          currentStage: overrides?.stage ?? currentStage,
          activeSpeakerRole: overrides?.speaker ?? activeSpeaker,
          elapsedEnSec: elapsed.en,
          elapsedThSec: elapsed.th,
          elapsedZhSec: elapsed.zh,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (overrides?.status === 'completed') {
          setCompletionInfo({
            summary: json.session.summary,
            familyScore: json.session.familyScore,
            unlockedAchievements: json.unlockedAchievements ?? [],
          });
          await loadSession();
        }
        setSavingText('Сохранено');
        setTimeout(() => setSavingText(''), 1500);
      }
    },
    [session, isPaused, currentLang, currentStage, activeSpeaker, elapsed, loadSession]
  );

  useEffect(() => {
    if (!session || session.status === 'completed' || isPaused) return;
    const auto = setInterval(() => {
      saveProgress();
    }, 15000);
    return () => clearInterval(auto);
  }, [session, isPaused, saveProgress]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session?.turns?.length, currentLang]);

  async function callTutor(
    action: 'greet' | 'respond' | 'hint' | 'swap_roles' | 'twist' | 'quiz' | 'next_speaker',
    input?: string,
    overrideLang?: LanguageCode,
    overrideStage?: number
  ) {
    if (!session) return;
    setSending(true);
    try {
      const res = await fetch('/api/ai/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: session.id,
          action,
          language: overrideLang ?? currentLang,
          stage: overrideStage ?? currentStage,
          speakerRole: activeSpeaker,
          userInput: input,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.nextSpeakerRole) {
          setActiveSpeaker(data.nextSpeakerRole);
        }
        await loadSession();
      }
    } finally {
      setSending(false);
    }
  }

  async function switchLanguage(lang: LanguageCode) {
    setCurrentLang(lang);
    setCurrentStage(1);
    await saveProgress({ lang, stage: 1 });
    const hasTurnsForLang = session?.turns.some((t) => t.language === lang);
    if (!hasTurnsForLang) {
      await callTutor('greet', undefined, lang, 1);
    }
  }

  async function togglePause() {
    const nextPaused = !isPaused;
    setIsPaused(nextPaused);
    await saveProgress({ status: nextPaused ? 'paused' : 'in_progress' });
  }

  async function handleSendText(e: React.FormEvent) {
    e.preventDefault();
    if (!textInput.trim()) return;
    const msg = textInput.trim();
    setTextInput('');
    await callTutor('respond', msg);
  }

  if (!session || !week) {
    return <div className="p-8 text-center text-sm text-slate-500">Загружаем классную комнату...</div>;
  }

  const blockSec = blockMinutes * 60;
  const langData =
    currentLang === 'en' ? week.enData : currentLang === 'th' ? week.thData : week.zhData;
  const langTurns = session.turns.filter((t) => t.language === currentLang);
  const currentSpeakerObj = profiles.find((p) => p.id === activeSpeaker);

  return (
    <div className="space-y-4">
      {/* Top Lesson Header & 3x30m Timer Bar */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {week.title} · Занятие {session.sessionIndex}/3
            </div>
            <h1 className="text-lg sm:text-xl font-bold flex items-center gap-2">
              <span>{LANG_LABELS[currentLang]}:</span>
              <span className="text-brand-600 dark:text-brand-400">{langData.topic}</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {savingText && <span className="text-xs text-emerald-600 font-medium">{savingText}</span>}
            {session.status !== 'completed' && (
              <>
                <button
                  type="button"
                  onClick={togglePause}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  <span>{isPaused ? 'Продолжить' : 'Пауза'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => saveProgress()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Save className="w-4 h-4" />
                  <span>Сохранить</span>
                </button>
                <button
                  type="button"
                  onClick={() => saveProgress({ status: 'completed' })}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Завершить урок</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* 3 Language Blocks (30 + 30 + 30 min) */}
        <div className="grid grid-cols-3 gap-2">
          {LANG_ORDER.map((l) => {
            const active = currentLang === l;
            return (
              <button
                key={l}
                type="button"
                onClick={() => switchLanguage(l)}
                className={`p-2.5 rounded-xl border text-left transition ${
                  active
                    ? 'bg-brand-600 text-white border-brand-600 shadow'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-brand-400'
                }`}
              >
                <div className="text-xs font-bold truncate">{LANG_LABELS[l]}</div>
                <div className={`text-sm font-mono mt-0.5 ${active ? 'text-blue-100' : 'text-slate-500'}`}>
                  {formatTimer(elapsed[l], blockSec)}
                </div>
              </button>
            );
          })}
        </div>

        {/* 4 Stages */}
        <div className="flex flex-wrap gap-1.5">
          {STAGES.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => {
                setCurrentStage(st.id);
                saveProgress({ stage: st.id });
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                currentStage === st.id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Completion Banner */}
      {(completionInfo || session.status === 'completed') && (
        <div className="glass-card p-6 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/30 border-emerald-300 dark:border-emerald-800 space-y-4">
          <div className="flex items-center gap-3">
            <Trophy className="w-8 h-8 text-emerald-600" />
            <div>
              <h2 className="text-lg font-bold">Совместное занятие завершено!</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {completionInfo?.summary || session.summary}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {session.participantStats.map((ps) => (
              <div key={ps.profileId} className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 text-xs space-y-1">
                <div className="font-bold text-sm">
                  {ps.profile.avatarEmoji} {ps.profile.name}
                </div>
                <div>Реплик в диалоге: {ps.turnsCount}</div>
                <div>Начислено баллов: +{ps.pointsEarned}</div>
              </div>
            ))}
          </div>

          {completionInfo && completionInfo.unlockedAchievements.length > 0 && (
            <div className="text-xs font-semibold text-violet-700 dark:text-violet-300">
              Открыты достижения: {completionInfo.unlockedAchievements.join(', ')}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Link
              href="/"
              className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold"
            >
              На главную панель
            </Link>
            <Link
              href="/vocabulary"
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
            >
              Повторить новые слова (5 мин)
            </Link>
          </div>
        </div>
      )}

      {/* Active Speaker Selector (Who is answering right now?) */}
      <div className="glass-card p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold flex items-center gap-1.5">
            <Users className="w-4 h-4 text-brand-500" />
            Сейчас отвечает участник (AI адаптирует сложность под него):
          </span>
          <span className="text-slate-500">Нажмите на имя при передаче микрофона</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(['mother', 'son', 'father'] as ProfileRole[]).map((role) => {
            const p = profiles.find((pr) => pr.id === role);
            const selected = activeSpeaker === role;
            const roleLevel =
              currentLang === 'en' ? p?.levelEn : currentLang === 'th' ? p?.levelTh : p?.levelZh;
            return (
              <button
                key={role}
                type="button"
                onClick={() => setActiveSpeaker(role)}
                className={`p-3 rounded-xl border text-left transition ${
                  selected
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-md ring-2 ring-indigo-300 dark:ring-indigo-800'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm">
                    {p?.avatarEmoji} {p?.name}
                  </span>
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full ${
                      selected ? 'bg-white/20' : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  >
                    {roleLevel || 'A0'}
                  </span>
                </div>
                <p className={`text-[11px] mt-1 line-clamp-2 ${selected ? 'text-indigo-100' : 'text-slate-500'}`}>
                  {langData.tasks[role]}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Stage 2: Expressions, Phonetics/Tones & Pronunciation Practice */}
      {currentStage === 2 && (
        <div className="space-y-3">
          <div className="glass-card p-4 bg-blue-50/60 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900 text-xs space-y-1">
            <div className="font-bold text-blue-800 dark:text-blue-300">
              Методическая подсказка по языку:
            </div>
            <p className="text-slate-700 dark:text-slate-300">{langData.grammarOrPhoneticsNoteRu}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {langData.expressions.map((expr, idx) => (
              <div key={idx} className="glass-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xl font-bold tracking-tight">{expr.original}</div>
                    <div className="text-xs font-mono text-brand-600 dark:text-brand-400 mt-0.5">
                      {expr.transcription}
                    </div>
                    {expr.toneInfo && (
                      <div className="text-[11px] text-amber-700 dark:text-amber-400 font-medium mt-0.5">
                        Тоны: {expr.toneInfo}
                      </div>
                    )}
                  </div>
                  <SpeakButtons
                    text={expr.original}
                    language={currentLang}
                    highlightSlow={activeSpeaker === 'mother'}
                  />
                </div>

                <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {expr.translationRu}
                </div>

                {expr.readingNoteRu && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 p-2 rounded-lg">
                    {expr.readingNoteRu}
                  </p>
                )}

                <div className="text-xs text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-2">
                  <div>Пример: {expr.exampleSentence}</div>
                  <div className="text-slate-400">{expr.exampleTranslationRu}</div>
                </div>

                <VoicePracticeWidget
                  language={currentLang}
                  speakerRole={activeSpeaker}
                  expectedPhrase={expr.original}
                  expectedTranscription={expr.transcription}
                  toneInfo={expr.toneInfo}
                  sessionId={session.id}
                  mode="practice"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setCurrentStage(3);
                saveProgress({ stage: 3 });
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold"
            >
              <span>Перейти к живому диалогу</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Stages 1, 3, 4: Live Joint AI Classroom */}
      {currentStage !== 2 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Left 2 cols: Interactive Dialogue Feed & Voice/Text Controls */}
          <div className="lg:col-span-2 glass-card p-4 sm:p-5 flex flex-col justify-between min-h-[520px] space-y-4">
            {/* Dialogue History */}
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {langTurns.map((t) => {
                const isAi = t.sender === 'ai';
                const correction = t.correctionData ? JSON.parse(t.correctionData) : null;
                return (
                  <div
                    key={t.id}
                    className={`flex flex-col ${isAi ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[92%] rounded-2xl p-3.5 text-sm space-y-2 ${
                        isAi
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                          : 'bg-brand-600 text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-xs opacity-80">
                        <span className="font-bold">
                          {isAi
                            ? '🎓 AI-Преподаватель'
                            : `${t.profile?.avatarEmoji ?? '👤'} ${t.profile?.name ?? t.profileId}`}
                        </span>
                        {t.score && <span>{t.score}/100</span>}
                      </div>

                      <div className="font-semibold text-base leading-snug">{t.targetText}</div>

                      {t.transcription && (
                        <div className="text-xs font-mono opacity-80">{t.transcription}</div>
                      )}

                      {t.russianText && (
                        <div className="text-xs leading-relaxed border-t border-slate-200/60 dark:border-slate-700 pt-2">
                          {t.russianText}
                        </div>
                      )}

                      {isAi && (
                        <div className="pt-1">
                          <SpeakButtons
                            text={t.targetText}
                            language={currentLang}
                            highlightSlow={activeSpeaker === 'mother'}
                          />
                        </div>
                      )}

                      {correction && (
                        <div className="mt-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-slate-900 dark:text-slate-100 text-xs space-y-1.5">
                          <div className="font-bold text-amber-800 dark:text-amber-300">
                            Разбор ошибки (4 шага):
                          </div>
                          <div>1. {correction.explanationRu}</div>
                          <div className="font-semibold">2. Как правильно: {correction.correctPhrase}</div>
                          <div>3. {correction.repeatPrompt}</div>
                          <div className="text-slate-600 dark:text-slate-300">4. {correction.followUpPrompt}</div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>

            {/* Action Toolbar + Voice + Text Input */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => callTutor('hint')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-medium"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                  <span>Подсказка</span>
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => callTutor('swap_roles')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-medium"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-brand-500" />
                  <span>Сменить роли</span>
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => callTutor('twist')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-medium"
                >
                  <Zap className="w-3.5 h-3.5 text-violet-500" />
                  <span>Неожиданный поворот</span>
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => callTutor('quiz')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-medium"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Викторина</span>
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => callTutor('next_speaker')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-medium"
                >
                  <Sparkles className="w-3.5 h-3.5 text-rose-500" />
                  <span>Передать ход</span>
                </button>
              </div>

              {/* Voice Input with Audio Replay */}
              <VoicePracticeWidget
                language={currentLang}
                speakerRole={activeSpeaker}
                expectedPhrase={langData.expressions[0]?.original ?? ''}
                expectedTranscription={langData.expressions[0]?.transcription}
                toneInfo={langData.expressions[0]?.toneInfo}
                sessionId={session.id}
                mode="dialogue"
                onTranscriptReady={(transcript) => {
                  if (transcript) {
                    setTextInput(transcript);
                  }
                }}
              />

              <form onSubmit={handleSendText} className="flex gap-2">
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder={`Отвечает ${currentSpeakerObj?.name ?? activeSpeaker} на изучаемом языке...`}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                <button
                  type="submit"
                  disabled={sending || !textInput.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>{sending ? '...' : 'Ответить'}</span>
                </button>
              </form>
            </div>
          </div>

          {/* Right Col: Scenario Guide & Quick Expressions Reference */}
          <div className="space-y-4">
            <div className="glass-card p-4 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                Сценарий недели
              </div>
              <h3 className="font-bold text-sm">{week.jointScenario.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {week.jointScenario.settingRu}
              </p>
              <div className="text-xs space-y-1 pt-1 border-t border-slate-100 dark:border-slate-800">
                <div><strong>🌸 Мать:</strong> {week.jointScenario.roles.mother}</div>
                <div><strong>🧑‍🚀 Сын:</strong> {week.jointScenario.roles.son}</div>
                <div><strong>👨‍💻 Отец:</strong> {week.jointScenario.roles.father}</div>
              </div>
            </div>

            <div className="glass-card p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Шпаргалка выражений
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentStage(2)}
                  className="text-xs text-brand-600 hover:underline"
                >
                  Тренажёр →
                </button>
              </div>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {langData.expressions.map((e, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1">
                    <div className="font-bold">{e.original}</div>
                    <div className="text-[11px] font-mono text-brand-600 dark:text-brand-400">
                      {e.transcription}
                    </div>
                    <div className="text-slate-500">{e.translationRu}</div>
                    <SpeakButtons
                      text={e.original}
                      language={currentLang}
                      highlightSlow={activeSpeaker === 'mother'}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
