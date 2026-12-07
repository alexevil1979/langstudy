'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Layers,
  Plus,
  Brain,
  Search,
  RotateCw,
  CheckCircle2,
  Zap,
  Flame,
  Sparkles,
} from 'lucide-react';
import { SpeakButtons, VoicePracticeWidget } from '@/components/VoiceControls';
import { ConfettiBurst, ToneVisualizerBadge } from '@/components/EdTechUI';
import { useAuth } from '@/components/PinGate';
import { LanguageCode, ProfileRole } from '@/data/types';

interface UserVocabItem {
  id: string;
  status: 'new' | 'learning' | 'review' | 'mastered';
  intervalDays: number;
  repetitions: number;
  nextReviewAt: string;
  word: {
    id: string;
    language: LanguageCode;
    weekNumber: number;
    original: string;
    translationRu: string;
    transcription: string;
    toneInfo: string | null;
    exampleSentence: string;
    exampleTranslationRu: string;
    dialogueExample: string | null;
    category: string;
  };
}

interface QuizQuestion {
  target: UserVocabItem;
  options: string[];
}

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  new: { label: 'Новое', cls: 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300' },
  learning: { label: 'Изучается', cls: 'bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300' },
  review: { label: 'Закрепление', cls: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300' },
  mastered: { label: 'Освоено', cls: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300' },
};

const LANG_STRIPE: Record<LanguageCode, string> = {
  en: 'border-t-4 border-t-sky-500',
  th: 'border-t-4 border-t-amber-500',
  zh: 'border-t-4 border-t-rose-500',
};

export default function VocabularyPage() {
  const { user } = useAuth();
  const [profileId, setProfileId] = useState<ProfileRole>(user?.profileId ?? 'mother');
  const [language, setLanguage] = useState<LanguageCode | ''>('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<UserVocabItem[]>([]);
  const [dueCount, setDueCount] = useState(0);

  // SRS 3D Flip Card Studio state
  const [reviewMode, setReviewMode] = useState(false);
  const [reviewQueue, setReviewQueue] = useState<UserVocabItem[]>([]);
  const [totalReviewStart, setTotalReviewStart] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewedInSession, setReviewedInSession] = useState(0);
  const [confettiTrigger, setConfettiTrigger] = useState(0);

  // Quick 1-min Quiz Mini-Game state
  const [quizMode, setQuizMode] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizSelected, setQuizSelected] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizStreak, setQuizStreak] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  // Add custom word modal
  const [showAdd, setShowAdd] = useState(false);
  const [newWord, setNewWord] = useState({
    language: 'en' as LanguageCode,
    original: '',
    translationRu: '',
    transcription: '',
    toneInfo: '',
    exampleSentence: '',
    exampleTranslationRu: '',
  });

  const loadVocab = useCallback(async () => {
    const params = new URLSearchParams({ profileId });
    if (language) params.set('language', language);
    if (query.trim()) params.set('q', query.trim());
    const res = await fetch(`/api/vocab?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
      setDueCount(data.dueCount ?? 0);
    }
  }, [profileId, language, query]);

  useEffect(() => {
    loadVocab();
  }, [loadVocab]);

  async function startReviewSession() {
    setQuizMode(false);
    const params = new URLSearchParams({ profileId, dueOnly: 'true' });
    if (language) params.set('language', language);
    const res = await fetch(`/api/vocab?${params.toString()}`);
    const data = await res.json();
    const queue = (data.items?.length ? data.items : items).slice(0, 12);
    setReviewQueue(queue);
    setTotalReviewStart(queue.length);
    setFlipped(false);
    setReviewedInSession(0);
    setReviewMode(true);
  }

  const submitSrsQuality = useCallback(
    async (quality: 1 | 2 | 3 | 4) => {
      const current = reviewQueue[0];
      if (!current) return;

      await fetch('/api/vocab/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userVocabId: current.id, quality }),
      });

      setReviewedInSession((c) => c + 1);
      setFlipped(false);
      if (quality === 1) {
        setReviewQueue((prev) => [...prev.slice(1), current]);
      } else {
        setReviewQueue((prev) => {
          const next = prev.slice(1);
          if (next.length === 0) setConfettiTrigger((c) => c + 1);
          return next;
        });
      }
      loadVocab();
    },
    [reviewQueue, loadVocab]
  );

  // Keyboard shortcuts for 3D flashcard studio (Space to flip, 1-4 to rate)
  useEffect(() => {
    if (!reviewMode || reviewQueue.length === 0) return;
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((v) => !v);
      } else if (flipped && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        submitSrsQuality(Number(e.key) as 1 | 2 | 3 | 4);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [reviewMode, reviewQueue.length, flipped, submitSrsQuality]);

  function startQuickQuiz() {
    if (items.length < 4) return;
    setReviewMode(false);
    const pool = [...items].sort(() => Math.random() - 0.5).slice(0, 8);
    const questions: QuizQuestion[] = pool.map((target) => {
      const distractors = items
        .filter((x) => x.id !== target.id && x.word.translationRu !== target.word.translationRu)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3)
        .map((x) => x.word.translationRu);
      const options = [target.word.translationRu, ...distractors].sort(() => Math.random() - 0.5);
      return { target, options };
    });
    setQuizQuestions(questions);
    setQuizIndex(0);
    setQuizSelected(null);
    setQuizScore(0);
    setQuizStreak(0);
    setQuizDone(false);
    setQuizMode(true);
  }

  function answerQuiz(opt: string) {
    if (quizSelected !== null) return;
    const current = quizQuestions[quizIndex];
    if (!current) return;
    setQuizSelected(opt);
    const correct = opt === current.target.word.translationRu;
    if (correct) {
      setQuizScore((s) => s + 1);
      setQuizStreak((st) => st + 1);
    } else {
      setQuizStreak(0);
    }

    setTimeout(() => {
      if (quizIndex + 1 < quizQuestions.length) {
        setQuizIndex((i) => i + 1);
        setQuizSelected(null);
      } else {
        setQuizDone(true);
        setConfettiTrigger((c) => c + 1);
      }
    }, 950);
  }

  async function handleCreateWord(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/vocab', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...newWord, profileId }),
    });
    if (res.ok) {
      setShowAdd(false);
      setNewWord({
        language: 'en',
        original: '',
        translationRu: '',
        transcription: '',
        toneInfo: '',
        exampleSentence: '',
        exampleTranslationRu: '',
      });
      loadVocab();
    }
  }

  const reviewProgressPct =
    totalReviewStart > 0
      ? Math.min(100, Math.round(((totalReviewStart - reviewQueue.length) / totalReviewStart) * 100))
      : 0;

  return (
    <div className="space-y-6 animate-pop-in">
      <ConfettiBurst trigger={confettiTrigger} />

      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black flex items-center gap-2.5">
            <Layers className="w-7 h-7 text-amber-500" />
            Словарь, 3D-карточки и мини-квиз
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Лёгкие 5 минут повторения SM-2 или 1-минутная игровая викторина на слух
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={startReviewSession}
            disabled={items.length === 0}
            className="btn-3d btn-3d-emerald px-4 py-2.5 text-xs sm:text-sm"
          >
            <Brain className="w-4 h-4" />
            <span>3D-карточки ({dueCount})</span>
          </button>
          <button
            type="button"
            onClick={startQuickQuiz}
            disabled={items.length < 4}
            className="btn-3d btn-3d-amber px-4 py-2.5 text-xs sm:text-sm"
          >
            <Zap className="w-4 h-4" />
            <span>Быстрая викторина (1 мин)</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="btn-3d btn-3d-neutral px-4 py-2.5 text-xs sm:text-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Добавить слово</span>
          </button>
        </div>
      </div>

      {/* Profile & Language Filters */}
      <div className="studio-card p-4 flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['mother', '🌸 Мать'],
              ['son', '🧑‍🚀 Сын'],
              ['father', '👨‍💻 Отец'],
            ] as Array<[ProfileRole, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setProfileId(id);
                setReviewMode(false);
                setQuizMode(false);
              }}
              className={`px-4 py-2 rounded-2xl text-xs font-extrabold transition ${
                profileId === id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as LanguageCode | '')}
            className="px-3 py-2 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
          >
            <option value="">Все 3 языка</option>
            <option value="en">🇬🇧 Английский</option>
            <option value="th">🇹🇭 Тайский</option>
            <option value="zh">🇨🇳 Китайский</option>
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск слова..."
              className="pl-8 pr-3 py-2 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Add Word Modal Form */}
      {showAdd && (
        <form onSubmit={handleCreateWord} className="studio-card p-5 space-y-3 border-indigo-400 animate-pop-in">
          <h3 className="font-extrabold text-sm">Добавить новое слово в словарь</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={newWord.language}
              onChange={(e) => setNewWord({ ...newWord, language: e.target.value as LanguageCode })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="en">🇬🇧 Английский</option>
              <option value="th">🇹🇭 Тайский</option>
              <option value="zh">🇨🇳 Китайский</option>
            </select>
            <input
              required
              placeholder="Оригинал (слово/фраза)"
              value={newWord.original}
              onChange={(e) => setNewWord({ ...newWord, original: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <input
              required
              placeholder="Перевод на русский"
              value={newWord.translationRu}
              onChange={(e) => setNewWord({ ...newWord, translationRu: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <input
              placeholder="Транскрипция / Pinyin"
              value={newWord.transcription}
              onChange={(e) => setNewWord({ ...newWord, transcription: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <input
              placeholder="Тон (для тайского/китайского)"
              value={newWord.toneInfo}
              onChange={(e) => setNewWord({ ...newWord, toneInfo: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <input
              placeholder="Пример предложения"
              value={newWord.exampleSentence}
              onChange={(e) => setNewWord({ ...newWord, exampleSentence: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 text-xs font-semibold">
              Отмена
            </button>
            <button type="submit" className="btn-3d btn-3d-primary px-4 py-2 text-xs">
              Сохранить слово
            </button>
          </div>
        </form>
      )}

      {/* Quick 1-Minute Quiz Mini-Game */}
      {quizMode && (
        <div className="studio-card p-6 max-w-2xl mx-auto space-y-5 border-2 border-amber-400 animate-pop-in">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 font-extrabold text-amber-700 dark:text-amber-300">
              <Zap className="w-4 h-4" />
              <span>Блиц-викторина · {quizDone ? 'Финиш' : `${quizIndex + 1} / ${quizQuestions.length}`}</span>
              {quizStreak > 1 && (
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                  <Flame className="w-3 h-3" /> ×{quizStreak}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setQuizMode(false)}
              className="font-bold text-slate-500 hover:text-slate-800"
            >
              Закрыть
            </button>
          </div>

          {quizDone ? (
            <div className="text-center py-6 space-y-3">
              <div className="text-4xl">🏆</div>
              <h3 className="text-xl font-black">
                Результат викторины: {quizScore} из {quizQuestions.length}
              </h3>
              <p className="text-sm text-slate-500">
                Отличная тренировка зрительного и слухового узнавания слов!
              </p>
              <div className="flex justify-center gap-2 pt-2">
                <button type="button" onClick={startQuickQuiz} className="btn-3d btn-3d-amber px-5 py-2.5 text-xs">
                  Сыграть ещё раз
                </button>
                <button type="button" onClick={() => setQuizMode(false)} className="btn-3d btn-3d-neutral px-5 py-2.5 text-xs">
                  К словарю
                </button>
              </div>
            </div>
          ) : (
            (() => {
              const q = quizQuestions[quizIndex];
              if (!q) return null;
              return (
                <div className="space-y-5">
                  <div className="p-5 rounded-3xl bg-slate-50 dark:bg-slate-900/70 text-center space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {q.target.word.language.toUpperCase()} · Как переводится это выражение?
                    </div>
                    <div className="text-3xl font-display font-black">{q.target.word.original}</div>
                    <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                      {q.target.word.transcription}
                    </div>
                    <div className="flex justify-center pt-1">
                      <SpeakButtons
                        text={q.target.word.original}
                        language={q.target.word.language}
                        highlightSlow={profileId === 'mother'}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt, idx) => {
                      const isPicked = quizSelected === opt;
                      const isCorrect = opt === q.target.word.translationRu;
                      let cls = 'btn-3d-neutral';
                      if (quizSelected !== null) {
                        if (isCorrect) cls = 'btn-3d-emerald';
                        else if (isPicked) cls = 'btn-3d-rose';
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => answerQuiz(opt)}
                          className={`btn-3d ${cls} p-3.5 text-sm justify-start text-left`}
                        >
                          <span className="w-6 h-6 rounded-lg bg-black/10 dark:bg-white/10 text-xs flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* 3D Flip Flashcard SRS Studio */}
      {reviewMode && (
        <div className="studio-card p-6 max-w-2xl mx-auto space-y-5 border-2 border-emerald-400 dark:border-emerald-700 animate-pop-in">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                3D-тренажёр SM-2 · Повторено: {reviewedInSession}
              </span>
              <button
                type="button"
                onClick={() => setReviewMode(false)}
                className="font-bold text-slate-500 hover:text-slate-800"
              >
                Выйти к списку
              </button>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                style={{ width: `${Math.max(8, reviewProgressPct)}%` }}
              />
            </div>
          </div>

          {reviewQueue.length === 0 ? (
            <div className="text-center py-8 space-y-3">
              <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto animate-bounce" />
              <h3 className="text-xl font-black">Отлично! Короткое повторение завершено</h3>
              <p className="text-sm text-slate-500">
                Повторено карточек: {reviewedInSession}. Следующие интервалы пересчитаны персонально.
              </p>
              <button
                type="button"
                onClick={() => setReviewMode(false)}
                className="btn-3d btn-3d-primary px-6 py-3 text-sm"
              >
                Вернуться в словарь
              </button>
            </div>
          ) : (
            (() => {
              const card = reviewQueue[0];
              return (
                <div className="space-y-4">
                  {/* 3D Flip Card */}
                  <div className="perspective-1000">
                    <div
                      onClick={() => setFlipped((f) => !f)}
                      className={`relative min-h-[220px] w-full cursor-pointer transition-transform duration-500 preserve-3d ${
                        flipped ? 'rotate-y-180' : ''
                      }`}
                    >
                      {/* Front Side */}
                      <div className="absolute inset-0 backface-hidden rounded-3xl bg-gradient-to-br from-slate-50 to-indigo-50/60 dark:from-slate-900 dark:to-indigo-950/30 border border-slate-200 dark:border-slate-700 p-6 flex flex-col items-center justify-center text-center space-y-3">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          {card.word.language.toUpperCase()} · Неделя {card.word.weekNumber}
                        </div>
                        <div className="text-3xl sm:text-4xl font-display font-black text-slate-900 dark:text-white">
                          {card.word.original}
                        </div>
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="pt-1"
                        >
                          <SpeakButtons
                            text={card.word.original}
                            language={card.word.language}
                            highlightSlow={profileId === 'mother'}
                          />
                        </div>
                        <span className="text-[11px] text-slate-400 font-semibold pt-2">
                          Нажмите на карточку или Space, чтобы перевернуть
                        </span>
                      </div>

                      {/* Back Side */}
                      <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-3xl bg-gradient-to-br from-emerald-50/70 to-white dark:from-emerald-950/30 dark:to-slate-900 border border-emerald-200 dark:border-emerald-800 p-6 flex flex-col items-center justify-center text-center space-y-2.5">
                        <div className="font-mono text-sm font-bold text-indigo-600 dark:text-indigo-400">
                          {card.word.transcription}
                        </div>
                        <ToneVisualizerBadge language={card.word.language} toneInfo={card.word.toneInfo} />
                        <div className="text-2xl font-display font-black text-slate-900 dark:text-white">
                          {card.word.translationRu}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 max-w-md">
                          {card.word.exampleSentence} — {card.word.exampleTranslationRu}
                        </div>
                      </div>
                    </div>
                  </div>

                  {!flipped ? (
                    <button
                      type="button"
                      onClick={() => setFlipped(true)}
                      className="btn-3d btn-3d-primary w-full py-3 text-sm"
                    >
                      <RotateCw className="w-4 h-4" />
                      <span>Перевернуть карточку (Space)</span>
                    </button>
                  ) : (
                    <div className="space-y-4 animate-pop-in">
                      <VoicePracticeWidget
                        language={card.word.language}
                        speakerRole={profileId}
                        expectedPhrase={card.word.original}
                        expectedTranscription={card.word.transcription}
                        toneInfo={card.word.toneInfo ?? undefined}
                        mode="practice"
                      />

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <button
                          type="button"
                          onClick={() => submitSrsQuality(1)}
                          className="btn-3d btn-3d-rose py-2.5 text-xs flex-col gap-0.5"
                        >
                          <span>1 · Снова</span>
                          <span className="text-[10px] opacity-85 font-normal">сейчас</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => submitSrsQuality(2)}
                          className="btn-3d btn-3d-amber py-2.5 text-xs flex-col gap-0.5"
                        >
                          <span>2 · Трудно</span>
                          <span className="text-[10px] opacity-85 font-normal">~1 дн.</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => submitSrsQuality(3)}
                          className="btn-3d btn-3d-primary py-2.5 text-xs flex-col gap-0.5"
                        >
                          <span>3 · Хорошо</span>
                          <span className="text-[10px] opacity-85 font-normal">по SM-2</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => submitSrsQuality(4)}
                          className="btn-3d btn-3d-emerald py-2.5 text-xs flex-col gap-0.5"
                        >
                          <span>4 · Легко</span>
                          <span className="text-[10px] opacity-85 font-normal">дальше</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* Vocabulary Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((uv) => {
          const badge = STATUS_BADGES[uv.status] ?? STATUS_BADGES.new;
          return (
            <div key={uv.id} className={`studio-card p-4 space-y-2.5 ${LANG_STRIPE[uv.word.language]}`}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-500">
                  {uv.word.language === 'en' ? '🇬🇧' : uv.word.language === 'th' ? '🇹🇭' : '🇨🇳'} Нед.{' '}
                  {uv.word.weekNumber}
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${badge.cls}`}>
                  {badge.label} {uv.intervalDays > 0 ? `(${uv.intervalDays} дн.)` : ''}
                </span>
              </div>

              <div>
                <div className="text-lg font-extrabold">{uv.word.original}</div>
                <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                  {uv.word.transcription}
                </div>
                <div className="mt-1">
                  <ToneVisualizerBadge language={uv.word.language} toneInfo={uv.word.toneInfo} />
                </div>
              </div>

              <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                {uv.word.translationRu}
              </div>

              {uv.word.exampleSentence && (
                <div className="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2">
                  <div>{uv.word.exampleSentence}</div>
                  <div>{uv.word.exampleTranslationRu}</div>
                </div>
              )}

              <div className="pt-1">
                <SpeakButtons
                  text={uv.word.original}
                  language={uv.word.language}
                  highlightSlow={profileId === 'mother'}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
