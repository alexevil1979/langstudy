'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Layers, Plus, Brain, Search, RotateCw, CheckCircle2 } from 'lucide-react';
import { SpeakButtons, VoicePracticeWidget } from '@/components/VoiceControls';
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

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  new: { label: 'Новое', cls: 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300' },
  learning: { label: 'Изучается', cls: 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300' },
  review: { label: 'Закрепление', cls: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300' },
  mastered: { label: 'Освоено', cls: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300' },
};

export default function VocabularyPage() {
  const [profileId, setProfileId] = useState<ProfileRole>('mother');
  const [language, setLanguage] = useState<LanguageCode | ''>('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<UserVocabItem[]>([]);
  const [dueCount, setDueCount] = useState(0);

  // SRS Review Mode state
  const [reviewMode, setReviewMode] = useState(false);
  const [reviewQueue, setReviewQueue] = useState<UserVocabItem[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [reviewedInSession, setReviewedInSession] = useState(0);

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
    const params = new URLSearchParams({ profileId, dueOnly: 'true' });
    if (language) params.set('language', language);
    const res = await fetch(`/api/vocab?${params.toString()}`);
    const data = await res.json();
    const queue = (data.items?.length ? data.items : items).slice(0, 12);
    setReviewQueue(queue);
    setFlipped(false);
    setReviewedInSession(0);
    setReviewMode(true);
  }

  async function submitSrsQuality(quality: 1 | 2 | 3 | 4) {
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
      // Re-insert "Again" card to end of current short queue
      setReviewQueue((prev) => [...prev.slice(1), current]);
    } else {
      setReviewQueue((prev) => prev.slice(1));
    }
    loadVocab();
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Layers className="w-6 h-6 text-brand-600" />
            Персональные словари и интервальное повторение
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Необязательные 5–10 минут повторения по алгоритму SM-2 без перегрузки
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={startReviewSession}
            disabled={items.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50"
          >
            <Brain className="w-4 h-4" />
            <span>Повторение 5 мин ({dueCount} к повтору)</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" />
            <span>Добавить слово</span>
          </button>
        </div>
      </div>

      {/* Profile & Language Filters */}
      <div className="glass-card p-4 flex flex-col md:flex-row gap-3 md:items-center justify-between">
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
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                profileId === id
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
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
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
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
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Add Word Modal Form */}
      {showAdd && (
        <form onSubmit={handleCreateWord} className="glass-card p-5 space-y-3 border-brand-400">
          <h3 className="font-bold text-sm">Добавить новое слово в словарь</h3>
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
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 text-xs">
              Отмена
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold"
            >
              Сохранить слово
            </button>
          </div>
        </form>
      )}

      {/* SRS Flashcard Review Mode */}
      {reviewMode && (
        <div className="glass-card p-6 max-w-2xl mx-auto space-y-5 border-2 border-emerald-400 dark:border-emerald-700">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-emerald-600">
              Интервальное повторение SM-2 · Повторено: {reviewedInSession}
            </span>
            <button
              type="button"
              onClick={() => setReviewMode(false)}
              className="text-slate-500 hover:text-slate-800"
            >
              Выйти к списку
            </button>
          </div>

          {reviewQueue.length === 0 ? (
            <div className="text-center py-8 space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
              <h3 className="text-lg font-bold">Отлично! Короткое повторение завершено</h3>
              <p className="text-sm text-slate-500">
                Повторено карточек: {reviewedInSession}. Следующие интервалы пересчитаны персонально.
              </p>
              <button
                type="button"
                onClick={() => setReviewMode(false)}
                className="px-5 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold"
              >
                Вернуться в словарь
              </button>
            </div>
          ) : (
            (() => {
              const card = reviewQueue[0];
              return (
                <div className="space-y-4">
                  <div className="text-center space-y-3 py-4">
                    <div className="text-xs uppercase tracking-wider text-slate-400">
                      {card.word.language.toUpperCase()} · Неделя {card.word.weekNumber}
                    </div>
                    <div className="text-3xl font-bold">{card.word.original}</div>
                    <div className="flex justify-center">
                      <SpeakButtons
                        text={card.word.original}
                        language={card.word.language}
                        highlightSlow={profileId === 'mother'}
                      />
                    </div>
                  </div>

                  {!flipped ? (
                    <button
                      type="button"
                      onClick={() => setFlipped(true)}
                      className="w-full py-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold text-sm inline-flex items-center justify-center gap-2"
                    >
                      <RotateCw className="w-4 h-4" />
                      <span>Показать перевод, тоны и пример</span>
                    </button>
                  ) : (
                    <div className="space-y-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                      <div className="text-center space-y-1">
                        <div className="font-mono text-sm text-brand-600 dark:text-brand-400">
                          {card.word.transcription}
                        </div>
                        {card.word.toneInfo && (
                          <div className="text-xs text-amber-600 font-medium">
                            Тоны: {card.word.toneInfo}
                          </div>
                        )}
                        <div className="text-xl font-bold pt-1">{card.word.translationRu}</div>
                        <div className="text-xs text-slate-500 pt-1">
                          {card.word.exampleSentence} — {card.word.exampleTranslationRu}
                        </div>
                      </div>

                      <VoicePracticeWidget
                        language={card.word.language}
                        speakerRole={profileId}
                        expectedPhrase={card.word.original}
                        expectedTranscription={card.word.transcription}
                        toneInfo={card.word.toneInfo ?? undefined}
                        mode="practice"
                      />

                      <div className="grid grid-cols-4 gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => submitSrsQuality(1)}
                          className="py-2.5 rounded-xl bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-bold hover:opacity-90"
                        >
                          Снова
                        </button>
                        <button
                          type="button"
                          onClick={() => submitSrsQuality(2)}
                          className="py-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs font-bold hover:opacity-90"
                        >
                          Трудно
                        </button>
                        <button
                          type="button"
                          onClick={() => submitSrsQuality(3)}
                          className="py-2.5 rounded-xl bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-bold hover:opacity-90"
                        >
                          Хорошо
                        </button>
                        <button
                          type="button"
                          onClick={() => submitSrsQuality(4)}
                          className="py-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:opacity-90"
                        >
                          Легко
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
            <div key={uv.id} className="glass-card p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-500">
                  {uv.word.language === 'en' ? '🇬🇧' : uv.word.language === 'th' ? '🇹🇭' : '🇨🇳'} Нед.{' '}
                  {uv.word.weekNumber}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${badge.cls}`}>
                  {badge.label} {uv.intervalDays > 0 ? `(${uv.intervalDays} дн.)` : ''}
                </span>
              </div>

              <div>
                <div className="text-lg font-bold">{uv.word.original}</div>
                <div className="text-xs font-mono text-brand-600 dark:text-brand-400">
                  {uv.word.transcription}
                </div>
                {uv.word.toneInfo && (
                  <div className="text-[11px] text-amber-600">Тоны: {uv.word.toneInfo}</div>
                )}
              </div>

              <div className="text-sm font-semibold">{uv.word.translationRu}</div>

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
