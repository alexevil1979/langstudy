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
  ArrowLeft,
  Users,
  Sparkles,
  Trophy,
  Eye,
  EyeOff,
  Target,
  LayoutGrid,
  CornerDownRight,
  GraduationCap,
} from 'lucide-react';
import { SpeakButtons, VoicePracticeWidget } from '@/components/VoiceControls';
import { AiCoachOrb, ConfettiBurst, ToneVisualizerBadge } from '@/components/EdTechUI';
import { JointScenarioData, LanguageCode, LanguageWeekData, ProfileRole } from '@/data/types';

interface ProfileItem {
  id: ProfileRole;
  name: string;
  avatarEmoji: string;
  bio?: string;
  pedagogicalNotes?: string;
  speechRate: number;
  levelEn: string;
  targetEn?: string;
  levelTh: string;
  targetTh?: string;
  levelZh: string;
  targetZh?: string;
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
  mode: 'personal' | 'family' | string;
  ownerProfileId: string | null;
  ownerProfile?: ProfileItem | null;
  focusLanguage: 'all' | LanguageCode | string;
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
const LANG_META: Record<
  LanguageCode,
  { label: string; activeCls: string; barCls: string }
> = {
  en: {
    label: '🇬🇧 Английский',
    activeCls: 'bg-gradient-to-br from-sky-600 to-indigo-600 text-white border-indigo-700 shadow-md',
    barCls: 'bg-sky-300',
  },
  th: {
    label: '🇹🇭 Тайский',
    activeCls: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white border-orange-700 shadow-md',
    barCls: 'bg-amber-200',
  },
  zh: {
    label: '🇨🇳 Китайский',
    activeCls: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white border-rose-700 shadow-md',
    barCls: 'bg-rose-200',
  },
};

const STAGES = [
  { id: 1, label: '1. Приветствие' },
  { id: 2, label: '2. Фразы и голос' },
  { id: 3, label: '3. Живой диалог' },
  { id: 4, label: '4. Квиз и финал' },
];

const ROLE_LABELS_RU: Record<ProfileRole, string> = {
  mother: '🌸 Мать',
  son: '🧑‍🚀 Сын',
  father: '👨‍💻 Отец',
};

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

  const [showTranscription, setShowTranscription] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);
  const [trainerMode, setTrainerMode] = useState<'focus' | 'grid'>('focus');
  const [focusIdx, setFocusIdx] = useState(0);
  const [showAllLangsInSingleFocus, setShowAllLangsInSingleFocus] = useState(false);
  const [confettiTrigger, setConfettiTrigger] = useState(0);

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
      setActiveSpeaker(
        data.session.mode === 'personal' && data.session.ownerProfileId
          ? (data.session.ownerProfileId as ProfileRole)
          : data.session.activeSpeakerRole
      );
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

  const isPersonal = Boolean(session?.mode === 'personal' && session?.ownerProfileId);
  const lockedRole: ProfileRole =
    isPersonal && session?.ownerProfileId
      ? (session.ownerProfileId as ProfileRole)
      : activeSpeaker;

  // Auto-save progress every 15 seconds
  const saveProgress = useCallback(
    async (
      overrides?: Partial<{
        status: 'in_progress' | 'paused' | 'completed';
        lang: LanguageCode;
        stage: number;
        speaker: ProfileRole;
      }>
    ) => {
      if (!session || session.status === 'completed') return;
      setSavingText('Сохраняем...');
      const res = await fetch(`/api/sessions/${session.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: overrides?.status ?? (isPaused ? 'paused' : 'in_progress'),
          currentLang: overrides?.lang ?? currentLang,
          currentStage: overrides?.stage ?? currentStage,
          activeSpeakerRole: isPersonal ? lockedRole : (overrides?.speaker ?? activeSpeaker),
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
          setConfettiTrigger((c) => c + 1);
          await loadSession();
        }
        setSavingText('Сохранено');
        setTimeout(() => setSavingText(''), 1500);
      }
    },
    [session, isPaused, currentLang, currentStage, activeSpeaker, isPersonal, lockedRole, elapsed, loadSession]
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

  useEffect(() => {
    setFocusIdx(0);
  }, [currentLang]);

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
          speakerRole: lockedRole,
          userInput: input,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (!isPersonal && data.nextSpeakerRole) {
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
    return (
      <div className="studio-card p-10 text-center space-y-2 animate-pulse">
        <div className="text-3xl">🎓</div>
        <div className="text-sm font-semibold text-slate-500">Загружаем классную комнату...</div>
      </div>
    );
  }

  const blockSec = blockMinutes * 60;
  const langData =
    currentLang === 'en' ? week.enData : currentLang === 'th' ? week.thData : week.zhData;
  const langTurns = session.turns.filter((t) => t.language === currentLang);
  const currentSpeakerObj =
    profiles.find((p) => p.id === lockedRole) ?? session.ownerProfile ?? undefined;
  const focusedExpr = langData.expressions[focusIdx] ?? langData.expressions[0];

  const activeLevel =
    currentLang === 'en'
      ? currentSpeakerObj?.levelEn ?? 'A0'
      : currentLang === 'th'
        ? currentSpeakerObj?.levelTh ?? 'A0'
        : currentSpeakerObj?.levelZh ?? 'A0';
  const activeTarget =
    currentLang === 'en'
      ? currentSpeakerObj?.targetEn ?? 'B1'
      : currentLang === 'th'
        ? currentSpeakerObj?.targetTh ?? 'A2–B1'
        : currentSpeakerObj?.targetZh ?? 'A2–B1';

  const highlightSlow = (currentSpeakerObj?.speechRate ?? (lockedRole === 'mother' ? 0.75 : 1)) < 0.85;
  const visibleLangs: LanguageCode[] =
    isPersonal && session.focusLanguage !== 'all' && !showAllLangsInSingleFocus
      ? [currentLang]
      : LANG_ORDER;

  return (
    <div className="space-y-4 animate-pop-in">
      <ConfettiBurst trigger={confettiTrigger} />

      {/* Compact Studio Header & Timer Bar */}
      <div className="studio-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-extrabold">
                {isPersonal && currentSpeakerObj
                  ? `${currentSpeakerObj.avatarEmoji} Персональный урок: ${currentSpeakerObj.name}`
                  : '👨‍👩‍👦 Совместный семейный урок'}
              </span>
              <span>{week.title}</span>
              <span>·</span>
              <span>Занятие {session.sessionIndex}/3</span>
            </div>
            <h1 className="text-lg sm:text-xl font-black flex flex-wrap items-center gap-2 mt-1">
              <span>{LANG_META[currentLang].label}:</span>
              <span className="text-indigo-600 dark:text-indigo-400">{langData.topic}</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {savingText && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold px-2">
                ✓ {savingText}
              </span>
            )}
            {session.status !== 'completed' && (
              <>
                <button
                  type="button"
                  onClick={togglePause}
                  className="btn-3d btn-3d-neutral px-3.5 py-2 text-xs"
                >
                  {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  <span>{isPaused ? 'Продолжить' : 'Пауза'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => saveProgress()}
                  className="btn-3d btn-3d-neutral px-3.5 py-2 text-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Сохранить</span>
                </button>
                <button
                  type="button"
                  onClick={() => saveProgress({ status: 'completed' })}
                  className="btn-3d btn-3d-emerald px-4 py-2 text-xs"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Завершить урок</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Language Blocks (single focused language or all 3) */}
        <div className="space-y-2">
          <div className={`grid gap-2.5 ${visibleLangs.length === 1 ? 'grid-cols-1' : 'grid-cols-3'}`}>
            {visibleLangs.map((l) => {
              const active = currentLang === l;
              const meta = LANG_META[l];
              const pct = Math.min(100, Math.round((elapsed[l] / Math.max(1, blockSec)) * 100));
              return (
                <button
                  key={l}
                  type="button"
                  onClick={() => switchLanguage(l)}
                  className={`p-3 rounded-2xl border text-left transition-all ${
                    active
                      ? meta.activeCls
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-extrabold truncate">{meta.label}</span>
                    <span className={`text-xs font-mono font-bold ${active ? 'text-white/95' : 'text-slate-500'}`}>
                      {formatTimer(elapsed[l], blockSec)}
                    </span>
                  </div>
                  <div className={`w-full h-1.5 rounded-full mt-2 overflow-hidden ${active ? 'bg-white/25' : 'bg-slate-200 dark:bg-slate-700'}`}>
                    <div
                      className={`h-full rounded-full transition-all ${active ? meta.barCls : 'bg-indigo-500'}`}
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {isPersonal && session.focusLanguage !== 'all' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowAllLangsInSingleFocus((v) => !v)}
                className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                {showAllLangsInSingleFocus
                  ? 'Свернуть к выбранному языку'
                  : 'Переключиться на другой язык урока →'}
              </button>
            </div>
          )}
        </div>

        {/* 4 Stages + Display Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap gap-1.5">
            {STAGES.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  setCurrentStage(st.id);
                  saveProgress({ stage: st.id });
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                  currentStage === st.id
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowTranscription((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                showTranscription
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
              }`}
              title="Показать или скрыть транскрипцию / Pinyin"
            >
              {showTranscription ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span>Транскрипция</span>
            </button>
            <button
              type="button"
              onClick={() => setShowTranslation((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                showTranslation
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
              }`}
              title="Показать или скрыть русский перевод"
            >
              {showTranslation ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span>Перевод</span>
            </button>
          </div>
        </div>
      </div>

      {/* Completion Banner */}
      {(completionInfo || session.status === 'completed') && (
        <div className="studio-card p-6 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/30 border-emerald-300 dark:border-emerald-800 space-y-4 animate-pop-in">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black">
                {isPersonal ? 'Персональное занятие завершено!' : 'Совместное занятие завершено!'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {completionInfo?.summary || session.summary}
              </p>
            </div>
          </div>

          <div className={`grid gap-3 ${isPersonal ? 'grid-cols-1 max-w-sm' : 'grid-cols-1 sm:grid-cols-3'}`}>
            {session.participantStats.map((ps) => (
              <div key={ps.profileId} className="p-3.5 rounded-2xl bg-white/90 dark:bg-slate-900/80 text-xs space-y-1 border border-emerald-200/70 dark:border-emerald-900">
                <div className="font-extrabold text-sm">
                  {ps.profile.avatarEmoji} {ps.profile.name}
                </div>
                <div>Реплик в диалоге: <strong>{ps.turnsCount}</strong></div>
                <div className="text-emerald-600 dark:text-emerald-400 font-bold">
                  Начислено: +{ps.pointsEarned} XP
                </div>
              </div>
            ))}
          </div>

          {completionInfo && completionInfo.unlockedAchievements.length > 0 && (
            <div className="text-xs font-bold text-violet-700 dark:text-violet-300">
              🏆 Открыты достижения: {completionInfo.unlockedAchievements.join(', ')}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Link href="/" className="btn-3d btn-3d-primary px-5 py-2.5 text-xs">
              На главную панель
            </Link>
            <Link href="/vocabulary" className="btn-3d btn-3d-neutral px-5 py-2.5 text-xs">
              Повторить слова (5 мин)
            </Link>
          </div>
        </div>
      )}

      {/* Qualification Context Banner (Personal 1-on-1 vs Family Pass-the-Mic) */}
      {isPersonal && currentSpeakerObj ? (
        <div className="studio-card p-4 bg-gradient-to-r from-indigo-50/90 to-violet-50/80 dark:from-indigo-950/40 dark:to-violet-950/30 border-indigo-200/80 dark:border-indigo-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 flex items-center justify-center text-3xl shadow-sm shrink-0">
              {currentSpeakerObj.avatarEmoji}
            </span>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-sm flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-indigo-600" />
                  Персональная траектория: {currentSpeakerObj.name}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-600 text-white text-[11px] font-extrabold">
                  {currentLang.toUpperCase()}: {activeLevel} → {activeTarget}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white/80 dark:bg-slate-900/70 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Темп: {currentSpeakerObj.speechRate}×
                </span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200">
                <strong>Ваша задача в этой теме:</strong> {langData.tasks[lockedRole]}
              </p>
              {currentSpeakerObj.pedagogicalNotes && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Методика AI: {currentSpeakerObj.pedagogicalNotes}
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="studio-card p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold flex items-center gap-1.5">
              <Users className="w-4 h-4 text-indigo-500" />
              Передача микрофона — сейчас отвечает:
            </span>
            <span className="text-slate-500">AI автоматически подстроит сложность и темп</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
                  className={`p-3 rounded-2xl border text-left transition-all ${
                    selected
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-indigo-700 shadow-md ring-2 ring-indigo-300 dark:ring-indigo-800'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-sm">
                      {p?.avatarEmoji} {p?.name}
                    </span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                        selected ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700'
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
      )}

      {/* Stage 2: Interactive Expression & Tone Trainer (Focus or Grid) */}
      {currentStage === 2 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 studio-card p-4 bg-sky-50/70 dark:bg-sky-950/20 border-sky-200 dark:border-sky-900">
            <div className="text-xs space-y-1 flex-1 min-w-[240px]">
              <div className="font-extrabold text-sky-800 dark:text-sky-300">
                💡 Методическая подсказка по языку:
              </div>
              <p className="text-slate-700 dark:text-slate-300">{langData.grammarOrPhoneticsNoteRu}</p>
            </div>

            <div className="inline-flex rounded-xl bg-white dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-700 text-xs font-bold shrink-0">
              <button
                type="button"
                onClick={() => setTrainerMode('focus')}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg transition ${
                  trainerMode === 'focus' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Target className="w-3.5 h-3.5" />
                Фокус (1 фраза)
              </button>
              <button
                type="button"
                onClick={() => setTrainerMode('grid')}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg transition ${
                  trainerMode === 'grid' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Все ({langData.expressions.length})
              </button>
            </div>
          </div>

          {trainerMode === 'focus' && focusedExpr ? (
            <div className="studio-card p-6 sm:p-8 max-w-3xl mx-auto space-y-5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-indigo-600 dark:text-indigo-400">
                  Фраза {focusIdx + 1} из {langData.expressions.length}
                </span>
                <div className="flex items-center gap-1.5">
                  {langData.expressions.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setFocusIdx(idx)}
                      className={`h-2 rounded-full transition-all ${
                        idx === focusIdx
                          ? 'w-6 bg-indigo-600'
                          : 'w-2 bg-slate-200 dark:bg-slate-700 hover:bg-indigo-300'
                      }`}
                      aria-label={`Фраза ${idx + 1}`}
                    />
                  ))}
                </div>
              </div>

              <div className="p-5 sm:p-6 rounded-3xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 space-y-3 text-center">
                <div className="text-2xl sm:text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white">
                  {focusedExpr.original}
                </div>
                {showTranscription && (
                  <div className="text-sm font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                    {focusedExpr.transcription}
                  </div>
                )}
                <div className="flex justify-center">
                  <ToneVisualizerBadge language={currentLang} toneInfo={focusedExpr.toneInfo} />
                </div>
                {showTranslation && (
                  <div className="text-lg font-bold text-slate-800 dark:text-slate-100 pt-1">
                    {focusedExpr.translationRu}
                  </div>
                )}
                <div className="flex justify-center pt-1">
                  <SpeakButtons
                    text={focusedExpr.original}
                    language={currentLang}
                    highlightSlow={highlightSlow}
                  />
                </div>
              </div>

              {focusedExpr.readingNoteRu && (
                <div className="text-xs text-slate-600 dark:text-slate-300 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900 p-3.5 rounded-2xl">
                  📖 <strong>Как читать и произносить:</strong> {focusedExpr.readingNoteRu}
                </div>
              )}

              <div className="text-xs text-slate-600 dark:text-slate-300 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
                <div><strong>Пример в речи:</strong> {focusedExpr.exampleSentence}</div>
                {showTranslation && (
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">{focusedExpr.exampleTranslationRu}</div>
                )}
              </div>

              <VoicePracticeWidget
                language={currentLang}
                speakerRole={lockedRole}
                expectedPhrase={focusedExpr.original}
                expectedTranscription={focusedExpr.transcription}
                toneInfo={focusedExpr.toneInfo}
                sessionId={session.id}
                mode="practice"
              />

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={focusIdx === 0}
                  onClick={() => setFocusIdx((i) => Math.max(0, i - 1))}
                  className="btn-3d btn-3d-neutral px-4 py-2 text-xs"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Назад
                </button>
                {focusIdx < langData.expressions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setFocusIdx((i) => Math.min(langData.expressions.length - 1, i + 1))}
                    className="btn-3d btn-3d-primary px-5 py-2 text-xs"
                  >
                    Следующая фраза <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentStage(3);
                      saveProgress({ stage: 3 });
                    }}
                    className="btn-3d btn-3d-emerald px-5 py-2 text-xs"
                  >
                    К живому диалогу <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {langData.expressions.map((expr, idx) => (
                <div key={idx} className="studio-card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xl font-extrabold tracking-tight">{expr.original}</div>
                      {showTranscription && (
                        <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400 mt-0.5">
                          {expr.transcription}
                        </div>
                      )}
                      <div className="mt-1">
                        <ToneVisualizerBadge language={currentLang} toneInfo={expr.toneInfo} />
                      </div>
                    </div>
                    <SpeakButtons
                      text={expr.original}
                      language={currentLang}
                      highlightSlow={highlightSlow}
                    />
                  </div>

                  {showTranslation && (
                    <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      {expr.translationRu}
                    </div>
                  )}

                  {expr.readingNoteRu && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 p-2.5 rounded-xl">
                      {expr.readingNoteRu}
                    </p>
                  )}

                  <div className="text-xs text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-2">
                    <div>Пример: {expr.exampleSentence}</div>
                    {showTranslation && <div className="text-slate-400">{expr.exampleTranslationRu}</div>}
                  </div>

                  <VoicePracticeWidget
                    language={currentLang}
                    speakerRole={lockedRole}
                    expectedPhrase={expr.original}
                    expectedTranscription={expr.transcription}
                    toneInfo={expr.toneInfo}
                    sessionId={session.id}
                    mode="practice"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setCurrentStage(3);
                saveProgress({ stage: 3 });
              }}
              className="btn-3d btn-3d-primary px-6 py-3 text-sm"
            >
              <span>Перейти к живому диалогу</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Stages 1, 3, 4: Conversational AI Coach Studio */}
      {currentStage !== 2 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Left 2 cols: AI Coach Orb + Interactive Dialogue Feed */}
          <div className="lg:col-span-2 studio-card p-4 sm:p-5 flex flex-col justify-between min-h-[540px] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <AiCoachOrb
                state={sending ? 'thinking' : 'idle'}
                label={isPersonal ? 'Личный AI-преподаватель' : 'Семейный AI-наставник'}
                sublabel={
                  isPersonal
                    ? `1-на-1: ${currentSpeakerObj?.avatarEmoji ?? ''} ${currentSpeakerObj?.name ?? ''} (${activeLevel})`
                    : `Сейчас говорит: ${currentSpeakerObj?.avatarEmoji ?? ''} ${currentSpeakerObj?.name ?? activeSpeaker}`
                }
              />
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Реплик в блоке: {langTurns.length}
              </span>
            </div>

            {/* Dialogue History */}
            <div className="space-y-3.5 max-h-[420px] overflow-y-auto pr-1">
              {langTurns.map((t) => {
                const isAi = t.sender === 'ai';
                const correction = t.correctionData ? JSON.parse(t.correctionData) : null;
                return (
                  <div
                    key={t.id}
                    className={`flex flex-col ${isAi ? 'items-start' : 'items-end'} animate-pop-in`}
                  >
                    <div
                      className={`max-w-[92%] rounded-3xl p-4 text-sm space-y-2 ${
                        isAi
                          ? 'bg-slate-100/90 dark:bg-slate-800/90 text-slate-900 dark:text-slate-100 rounded-tl-md border border-slate-200/70 dark:border-slate-700'
                          : 'bg-gradient-to-br from-indigo-600 to-violet-600 text-white rounded-tr-md shadow-md'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-xs opacity-85">
                        <span className="font-extrabold">
                          {isAi
                            ? '🎓 AI-Преподаватель'
                            : `${t.profile?.avatarEmoji ?? '👤'} ${t.profile?.name ?? t.profileId}`}
                        </span>
                        {t.score && (
                          <span className="px-2 py-0.5 rounded-full bg-black/10 dark:bg-white/10 font-bold text-[11px]">
                            {t.score}/100
                          </span>
                        )}
                      </div>

                      <div className="font-bold text-base leading-snug">{t.targetText}</div>

                      {showTranscription && t.transcription && (
                        <div className="text-xs font-mono opacity-85">{t.transcription}</div>
                      )}

                      {showTranslation && t.russianText && (
                        <div className="text-xs leading-relaxed border-t border-slate-200/70 dark:border-slate-700 pt-2">
                          {t.russianText}
                        </div>
                      )}

                      {isAi && (
                        <div className="pt-1 flex flex-wrap items-center gap-2">
                          <SpeakButtons
                            text={t.targetText}
                            language={currentLang}
                            highlightSlow={highlightSlow}
                          />
                        </div>
                      )}

                      {correction && (
                        <div className="mt-2 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-slate-900 dark:text-slate-100 text-xs space-y-2">
                          <div className="font-extrabold text-amber-800 dark:text-amber-300">
                            Мягкий разбор ошибки (4 шага):
                          </div>
                          <div className="flex gap-2">
                            <span className="w-5 h-5 rounded-full bg-amber-200 dark:bg-amber-800 font-bold flex items-center justify-center shrink-0">1</span>
                            <span>{correction.explanationRu}</span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 bg-white/80 dark:bg-slate-900/60 p-2 rounded-xl">
                            <div className="flex items-center gap-2 font-bold">
                              <span className="w-5 h-5 rounded-full bg-emerald-200 dark:bg-emerald-800 text-emerald-900 dark:text-emerald-100 flex items-center justify-center shrink-0">2</span>
                              <span>{correction.correctPhrase}</span>
                            </div>
                            <SpeakButtons text={correction.correctPhrase} language={currentLang} highlightSlow />
                          </div>
                          <div className="flex gap-2">
                            <span className="w-5 h-5 rounded-full bg-indigo-200 dark:bg-indigo-800 font-bold flex items-center justify-center shrink-0">3</span>
                            <span>{correction.repeatPrompt}</span>
                          </div>
                          <div className="flex gap-2 text-slate-600 dark:text-slate-300">
                            <span className="w-5 h-5 rounded-full bg-violet-200 dark:bg-violet-800 font-bold flex items-center justify-center shrink-0">4</span>
                            <span>{correction.followUpPrompt}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>

            {/* Action Toolbar + Quick Replies + Voice + Text Input */}
            <div className="border-t border-slate-200/80 dark:border-slate-800 pt-3.5 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => callTutor('hint')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 text-xs font-bold text-amber-800 dark:text-amber-300"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Подсказка</span>
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => callTutor('swap_roles')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 text-xs font-bold text-sky-800 dark:text-sky-300"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Сменить роли</span>
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => callTutor('twist')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800 hover:bg-violet-100 text-xs font-bold text-violet-800 dark:text-violet-300"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Поворот сюжета</span>
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => callTutor('quiz')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 text-xs font-bold text-emerald-800 dark:text-emerald-300"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Викторина</span>
                </button>
                {!isPersonal && (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => callTutor('next_speaker')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 text-xs font-bold text-rose-800 dark:text-rose-300"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Следующий</span>
                  </button>
                )}
              </div>

              {/* Quick-Reply Suggestion Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-400 mr-1">Быстрая вставка:</span>
                {langData.expressions.slice(0, 3).map((expr, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setTextInput(expr.original)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-950/60 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition"
                    title={expr.translationRu}
                  >
                    <CornerDownRight className="w-3 h-3 text-indigo-500" />
                    <span>{expr.original}</span>
                  </button>
                ))}
              </div>

              {/* Voice Input with Live Mic Waveform */}
              <VoicePracticeWidget
                language={currentLang}
                speakerRole={lockedRole}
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
                  placeholder={`Отвечает ${currentSpeakerObj?.name ?? lockedRole} на изучаемом языке...`}
                  className="flex-1 px-4 py-3 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  disabled={sending || !textInput.trim()}
                  className="btn-3d btn-3d-primary px-5 py-3 text-sm"
                >
                  <Send className="w-4 h-4" />
                  <span>{sending ? '...' : 'Ответить'}</span>
                </button>
              </form>
            </div>
          </div>

          {/* Right Col: Scenario Guide & Quick Expressions Reference */}
          <div className="space-y-4">
            <div className="studio-card p-5 space-y-3 border-t-4 border-t-violet-500">
              <div className="text-xs font-extrabold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                🎭 Сценарий недели
              </div>
              <h3 className="font-extrabold text-base">{week.jointScenario.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {week.jointScenario.settingRu}
              </p>

              {isPersonal ? (
                <div className="text-xs space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="p-3 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800">
                    <strong>{ROLE_LABELS_RU[lockedRole]} (ваша роль 1-на-1):</strong>{' '}
                    {week.jointScenario.roles[lockedRole]}
                  </div>
                </div>
              ) : (
                <div className="text-xs space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="p-2 rounded-xl bg-rose-50/70 dark:bg-rose-950/30">
                    <strong>🌸 Мать:</strong> {week.jointScenario.roles.mother}
                  </div>
                  <div className="p-2 rounded-xl bg-violet-50/70 dark:bg-violet-950/30">
                    <strong>🧑‍🚀 Сын:</strong> {week.jointScenario.roles.son}
                  </div>
                  <div className="p-2 rounded-xl bg-sky-50/70 dark:bg-sky-950/30">
                    <strong>👨‍💻 Отец:</strong> {week.jointScenario.roles.father}
                  </div>
                </div>
              )}
            </div>

            <div className="studio-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Шпаргалка выражений
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentStage(2)}
                  className="text-xs font-bold text-indigo-600 hover:underline"
                >
                  Тренажёр →
                </button>
              </div>
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {langData.expressions.map((e, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 text-xs space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-extrabold text-sm">{e.original}</div>
                      <button
                        type="button"
                        onClick={() => setTextInput(e.original)}
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 shrink-0 hover:bg-indigo-200"
                      >
                        + В ответ
                      </button>
                    </div>
                    {showTranscription && (
                      <div className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
                        {e.transcription}
                      </div>
                    )}
                    <ToneVisualizerBadge language={currentLang} toneInfo={e.toneInfo} compact />
                    {showTranslation && <div className="text-slate-500 dark:text-slate-400">{e.translationRu}</div>}
                    <SpeakButtons
                      text={e.original}
                      language={currentLang}
                      highlightSlow={highlightSlow}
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
