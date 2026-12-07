'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Settings,
  Save,
  Sparkles,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ShieldAlert,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '@/components/PinGate';

interface AdminSettings {
  familyName: string;
  scheduleDays: number[];
  scheduleTime: string;
  blockMinutes: number;
  aiModel: string;
  ttsModel: string;
  useGeminiTts: boolean;
  economyMode: boolean;
  aiDifficulty: 'gentle' | 'adaptive' | 'challenging';
  monthlyBudgetUsd: number;
  requirePin: boolean;
  hasPin: boolean;
  germanEnabled: boolean;
  currentWeek: number;
}

interface AdminProfile {
  id: string;
  username?: string;
  isAdmin?: boolean;
  name: string;
  bio: string;
  pedagogicalNotes: string;
  speechRate: number;
  levelEn: string;
  targetEn: string;
  levelTh: string;
  targetTh: string;
  levelZh: string;
  targetZh: string;
}

const WEEKDAYS = [
  { id: 1, label: 'Понедельник' },
  { id: 2, label: 'Вторник' },
  { id: 3, label: 'Среда' },
  { id: 4, label: 'Четверг' },
  { id: 5, label: 'Пятница' },
  { id: 6, label: 'Суббота' },
  { id: 7, label: 'Воскресенье' },
];

export default function AdminPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'profiles' | 'schedule' | 'content' | 'ai' | 'backup'>('profiles');
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [profiles, setProfiles] = useState<AdminProfile[]>([]);
  const [sessions, setSessions] = useState<Array<{ id: string; weekNumber: number; status: string }>>([]);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [supportedModels, setSupportedModels] = useState<Record<string, { label: string; descriptionRu: string }>>({});
  const [usageSummary, setUsageSummary] = useState<{
    totalCalls: number;
    cachedCalls: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    totalCostUsd: number;
    monthlyBudgetUsd: number;
    budgetRatio: number;
    budgetStatus: string;
  } | null>(null);
  const [cacheCount, setCacheCount] = useState(0);

  const [passwordDrafts, setPasswordDrafts] = useState<Record<string, string>>({});
  const [statusMsg, setStatusMsg] = useState('');
  const [testAiResult, setTestAiResult] = useState<{ ok: boolean; messageRu: string; models?: string[] } | null>(null);

  // Content editor state
  const [editWeekNum, setEditWeekNum] = useState(1);
  const [editWeekTitle, setEditWeekTitle] = useState('');
  const [newWordForm, setNewWordForm] = useState({
    language: 'en',
    weekNumber: 1,
    original: '',
    translationRu: '',
    transcription: '',
    toneInfo: '',
    exampleSentence: '',
    exampleTranslationRu: '',
  });

  async function loadAll() {
    const [aRes, pRes, sRes] = await Promise.all([
      fetch('/api/admin/settings'),
      fetch('/api/profiles'),
      fetch('/api/sessions'),
    ]);
    if (aRes.ok) {
      const aData = await aRes.json();
      setSettings(aData.settings);
      setGeminiConfigured(aData.geminiConfigured);
      setSupportedModels(aData.supportedModels ?? {});
      setUsageSummary(aData.usageSummary);
      setCacheCount(aData.cacheCount ?? 0);
    }
    if (pRes.ok) {
      const pData = await pRes.json();
      setProfiles(pData.profiles ?? []);
    }
    if (sRes.ok) {
      const sData = await sRes.json();
      setSessions(sData.sessions ?? []);
    }
  }

  useEffect(() => {
    if (user?.isAdmin) {
      loadAll();
    }
  }, [user]);

  useEffect(() => {
    if (!user?.isAdmin) return;
    fetch(`/api/curriculum/${editWeekNum}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.week?.title) setEditWeekTitle(d.week.title);
      });
  }, [editWeekNum, user]);

  function flash(msg: string) {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3000);
  }

  async function saveSettings(partial?: Partial<AdminSettings> & { newPin?: string }) {
    if (!settings) return;
    const payload = { ...settings, ...partial };
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const d = await res.json();
      setSettings(d.settings);
      flash('Настройки сохранены!');
    } else {
      const e = await res.json();
      flash(e.error || 'Ошибка сохранения');
    }
  }

  async function saveProfile(p: AdminProfile) {
    const res = await fetch(`/api/profiles/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: p.name,
        bio: p.bio,
        pedagogicalNotes: p.pedagogicalNotes,
        speechRate: Number(p.speechRate),
        levelEn: p.levelEn,
        targetEn: p.targetEn,
        levelTh: p.levelTh,
        targetTh: p.targetTh,
        levelZh: p.levelZh,
        targetZh: p.targetZh,
      }),
    });
    if (res.ok) flash(`Профиль «${p.name}» обновлён!`);
  }

  async function testGeminiConnection() {
    setTestAiResult(null);
    const res = await fetch('/api/admin/test-ai', { method: 'POST' });
    const data = await res.json();
    setTestAiResult(data);
  }

  async function saveWeekTitle() {
    const res = await fetch(`/api/curriculum/${editWeekNum}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: editWeekTitle }),
    });
    if (res.ok) flash(`Неделя ${editWeekNum} обновлена!`);
  }

  async function addVocabWord(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/vocab', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newWordForm),
    });
    if (res.ok) {
      setNewWordForm({
        language: 'en',
        weekNumber: 1,
        original: '',
        translationRu: '',
        transcription: '',
        toneInfo: '',
        exampleSentence: '',
        exampleTranslationRu: '',
      });
      flash('Слово добавлено всем участникам!');
    }
  }

  async function handleRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await fetch('/api/admin/backup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: text,
    });
    const d = await res.json();
    flash(d.messageRu || d.error || 'Готово');
    loadAll();
  }

  async function updateUserPassword(profileId: string, name: string) {
    const newPassword = (passwordDrafts[profileId] || '').trim();
    if (newPassword.length < 6) {
      flash('Пароль должен содержать не менее 6 символов');
      return;
    }
    const res = await fetch(`/api/profiles/${profileId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword }),
    });
    if (res.ok) {
      setPasswordDrafts((prev) => ({ ...prev, [profileId]: '' }));
      flash(`Пароль для «${name}» обновлён!`);
    } else {
      const e = await res.json().catch(() => ({}));
      flash(e.error || 'Не удалось обновить пароль');
    }
  }

  function toggleDay(dayId: number) {
    if (!settings) return;
    const current = settings.scheduleDays;
    if (current.includes(dayId)) {
      if (current.length <= 1) return;
      setSettings({ ...settings, scheduleDays: current.filter((d) => d !== dayId) });
    } else {
      const next = [...current.slice(-2), dayId].sort((a, b) => a - b);
      setSettings({ ...settings, scheduleDays: next });
    }
  }

  if (!user?.isAdmin) {
    return (
      <div className="studio-card max-w-lg mx-auto p-8 text-center space-y-4 mt-8">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-black">Доступ только для администратора</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Раздел управления школой, AI-настройками и паролями открыт только для аккаунта Отца (<code className="font-mono">papa</code>).
        </p>
        <Link href="/" className="btn-3d btn-3d-primary px-5 py-2.5 text-xs">
          Вернуться на главную
        </Link>
      </div>
    );
  }

  if (!settings) {
    return <div className="p-8 text-center text-sm text-slate-500">Загрузка панели управления...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Settings className="w-6 h-6 text-brand-600" />
            Административная панель
          </h1>
          <p className="text-sm text-slate-500">
            Профили, расписание, материалы, модели Gemini AI, расходы, пароли и резервные копии
          </p>
        </div>
        {statusMsg && (
          <div className="px-4 py-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {statusMsg}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['profiles', '1. Профили и уровни'],
            ['schedule', '2. Расписание и языки'],
            ['content', '3. Программа и слова'],
            ['ai', '4. AI и бюджет'],
            ['backup', '5. Уроки, пароли и бэкап'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              tab === id
                ? 'bg-brand-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab 1: Profiles */}
      {tab === 'profiles' && (
        <div className="space-y-4">
          {profiles.map((p, idx) => (
            <div key={p.id} className="glass-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base">{p.name}</h3>
                <button
                  type="button"
                  onClick={() => saveProfile(p)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold"
                >
                  <Save className="w-3.5 h-3.5" /> Сохранить
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="font-semibold text-slate-500">Имя</label>
                  <input
                    value={p.name}
                    onChange={(e) =>
                      setProfiles((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                    }
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-500">Скорость речи (0.5–1.5)</label>
                  <input
                    type="number"
                    step="0.05"
                    min="0.5"
                    max="1.5"
                    value={p.speechRate}
                    onChange={(e) =>
                      setProfiles((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, speechRate: Number(e.target.value) } : x))
                      )
                    }
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <div>
                    <label className="font-semibold text-slate-500">EN</label>
                    <input
                      value={p.levelEn}
                      onChange={(e) =>
                        setProfiles((prev) => prev.map((x, i) => (i === idx ? { ...x, levelEn: e.target.value } : x)))
                      }
                      className="w-full mt-1 px-2 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-500">TH</label>
                    <input
                      value={p.levelTh}
                      onChange={(e) =>
                        setProfiles((prev) => prev.map((x, i) => (i === idx ? { ...x, levelTh: e.target.value } : x)))
                      }
                      className="w-full mt-1 px-2 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-500">ZH</label>
                    <input
                      value={p.levelZh}
                      onChange={(e) =>
                        setProfiles((prev) => prev.map((x, i) => (i === idx ? { ...x, levelZh: e.target.value } : x)))
                      }
                      className="w-full mt-1 px-2 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                </div>
              </div>
              <div className="text-xs">
                <label className="font-semibold text-slate-500">Методические инструкции для AI</label>
                <textarea
                  rows={2}
                  value={p.pedagogicalNotes}
                  onChange={(e) =>
                    setProfiles((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, pedagogicalNotes: e.target.value } : x))
                    )
                  }
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 2: Schedule & Optional German */}
      {tab === 'schedule' && (
        <div className="glass-card p-6 space-y-5">
          <h2 className="font-bold text-lg">Расписание занятий (строго 3 раза в неделю по 90 мин)</h2>
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-500">Выберите 3 дня недели:</div>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((d) => {
                const active = settings.scheduleDays.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDay(d.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border ${
                      active
                        ? 'bg-brand-600 text-white border-brand-600'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="font-semibold text-slate-500">Время начала занятия</label>
              <input
                type="time"
                value={settings.scheduleTime}
                onChange={(e) => setSettings({ ...settings, scheduleTime: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-500">Минут на каждый из 3 языков</label>
              <input
                type="number"
                min={10}
                max={60}
                value={settings.blockMinutes}
                onChange={(e) => setSettings({ ...settings, blockMinutes: Number(e.target.value) })}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-500">Текущая учебная неделя (1–104)</label>
              <input
                type="number"
                min={1}
                max={104}
                value={settings.currentWeek}
                onChange={(e) => setSettings({ ...settings, currentWeek: Number(e.target.value) })}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm pt-2">
            <input
              type="checkbox"
              checked={settings.germanEnabled}
              onChange={(e) => setSettings({ ...settings, germanEnabled: e.target.checked })}
              className="w-4 h-4 rounded"
            />
            <span>
              <strong>Немецкий язык (дополнительно позже):</strong> отобразить отметку о возможности добавить немецкий для Мамы (не включается в обязательные 90 минут).
            </span>
          </label>

          <button
            type="button"
            onClick={() => saveSettings()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold"
          >
            <Save className="w-4 h-4" /> Сохранить расписание
          </button>
        </div>
      )}

      {/* Tab 3: Curriculum & Vocab Editing */}
      {tab === 'content' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="glass-card p-5 space-y-3">
            <h2 className="font-bold">Редактирование темы недели</h2>
            <div className="flex gap-2">
              <select
                value={editWeekNum}
                onChange={(e) => setEditWeekNum(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {Array.from({ length: 104 }, (_, i) => i + 1).map((w) => (
                  <option key={w} value={w}>
                    Неделя {w}
                  </option>
                ))}
              </select>
              <Link
                href={`/curriculum/${editWeekNum}`}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center"
              >
                Открыть →
              </Link>
            </div>
            <input
              value={editWeekTitle}
              onChange={(e) => setEditWeekTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <button
              type="button"
              onClick={saveWeekTitle}
              className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold"
            >
              Сохранить название недели
            </button>
          </div>

          <form onSubmit={addVocabWord} className="glass-card p-5 space-y-3">
            <h2 className="font-bold">Добавить слово в семейные словари</h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <select
                value={newWordForm.language}
                onChange={(e) => setNewWordForm({ ...newWordForm, language: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="en">🇬🇧 Английский</option>
                <option value="th">🇹🇭 Тайский</option>
                <option value="zh">🇨🇳 Китайский</option>
              </select>
              <input
                type="number"
                min={1}
                max={104}
                value={newWordForm.weekNumber}
                onChange={(e) => setNewWordForm({ ...newWordForm, weekNumber: Number(e.target.value) })}
                placeholder="Неделя"
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <input
                required
                placeholder="Оригинал"
                value={newWordForm.original}
                onChange={(e) => setNewWordForm({ ...newWordForm, original: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <input
                required
                placeholder="Перевод на русский"
                value={newWordForm.translationRu}
                onChange={(e) => setNewWordForm({ ...newWordForm, translationRu: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <input
                placeholder="Транскрипция / Pinyin"
                value={newWordForm.transcription}
                onChange={(e) => setNewWordForm({ ...newWordForm, transcription: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <input
                placeholder="Тоны"
                value={newWordForm.toneInfo}
                onChange={(e) => setNewWordForm({ ...newWordForm, toneInfo: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold">
              Добавить слово
            </button>
          </form>
        </div>
      )}

      {/* Tab 4: AI Settings, Cost & Budget */}
      {tab === 'ai' && (
        <div className="space-y-4">
          <div className="glass-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-lg flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-brand-500" />
                  Управление Gemini API и экономией ресурсов
                </h2>
                <p className="text-xs text-slate-500">
                  API-ключ GEMINI_API_KEY хранится только на сервере в <code>.env</code> и никогда не передаётся в браузер.
                </p>
              </div>
              <button
                type="button"
                onClick={testGeminiConnection}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold"
              >
                Проверить подключение Gemini API
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
              Статус серверного ключа:{' '}
              <strong>
                {geminiConfigured
                  ? '✅ GEMINI_API_KEY настроен на сервере'
                  : '⚠️ Ключ не задан — активен локальный методический AI-движок'}
              </strong>
            </div>

            {testAiResult && (
              <div
                className={`p-3 rounded-xl text-xs border ${
                  testAiResult.ok
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 text-emerald-800 dark:text-emerald-300'
                    : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 text-amber-800 dark:text-amber-300'
                }`}
              >
                <div className="font-semibold">{testAiResult.messageRu}</div>
                {testAiResult.models && testAiResult.models.length > 0 && (
                  <div className="mt-1 font-mono text-[11px]">
                    Модели: {testAiResult.models.slice(0, 8).join(', ')}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="font-semibold text-slate-500">Основная модель Gemini</label>
                <select
                  value={settings.aiModel}
                  onChange={(e) => setSettings({ ...settings, aiModel: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  {Object.entries(supportedModels).map(([id, info]) => (
                    <option key={id} value={id}>
                      {info.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-500">Сложность AI-преподавателя</label>
                <select
                  value={settings.aiDifficulty}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      aiDifficulty: e.target.value as AdminSettings['aiDifficulty'],
                    })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  <option value="gentle">Бережная (максимум поддержки)</option>
                  <option value="adaptive">Адаптивная (под каждого участника)</option>
                  <option value="challenging">Разговорный вызов</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-500">Месячный лимит бюджета (USD)</label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  value={settings.monthlyBudgetUsd}
                  onChange={(e) => setSettings({ ...settings, monthlyBudgetUsd: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div className="flex flex-col justify-center gap-2 pt-3">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={settings.economyMode}
                    onChange={(e) => setSettings({ ...settings, economyMode: e.target.checked })}
                  />
                  <span>Режим экономии (максимальное кэширование и оффлайн-шаблоны)</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={settings.useGeminiTts}
                    onChange={(e) => setSettings({ ...settings, useGeminiTts: e.target.checked })}
                  />
                  <span>Озвучка через Gemini TTS (с серверным кэшем, иначе бесплатный голос браузера)</span>
                </label>
              </div>
            </div>

            <button
              type="button"
              onClick={() => saveSettings()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold"
            >
              <Save className="w-4 h-4" /> Сохранить настройки AI
            </button>
          </div>

          {usageSummary && (
            <div className="glass-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold">Расходы и токены за текущий месяц</h3>
                {usageSummary.budgetStatus !== 'ok' && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                    <AlertTriangle className="w-4 h-4" />
                    {usageSummary.budgetStatus === 'exceeded'
                      ? 'Превышен месячный бюджет!'
                      : 'Расход приближается к лимиту (>80%)'}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <div className="text-slate-500">Запросы / из кэша</div>
                  <div className="text-lg font-bold">
                    {usageSummary.totalCalls} / {usageSummary.cachedCalls}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <div className="text-slate-500">Токены (вход / выход)</div>
                  <div className="text-lg font-bold">
                    {usageSummary.totalInputTokens} / {usageSummary.totalOutputTokens}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <div className="text-slate-500">Оценка расхода</div>
                  <div className="text-lg font-bold">${usageSummary.totalCostUsd}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <div className="text-slate-500">Кэш в БД</div>
                  <div className="text-lg font-bold">{cacheCount} записей</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Unfinished Lessons, Account Passwords & Backup */}
      {tab === 'backup' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="studio-card p-5 space-y-4">
            <h2 className="font-extrabold flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-indigo-600" />
              Аккаунты и смена паролей семьи
            </h2>
            <p className="text-xs text-slate-500">
              Все участники входят по личному логину и паролю. Как администратор, вы можете в любой момент задать новый пароль любому члену семьи.
            </p>
            <div className="space-y-3">
              {profiles.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold">
                      {p.name} (<code className="font-mono text-indigo-600 dark:text-indigo-400">{p.username || p.id}</code>)
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        p.isAdmin
                          ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {p.isAdmin ? 'Администратор' : 'Участник'}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={passwordDrafts[p.id] || ''}
                      onChange={(e) =>
                        setPasswordDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                      }
                      placeholder="Новый пароль (мин. 6 символов)"
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => updateUserPassword(p.id, p.name)}
                      className="btn-3d btn-3d-primary px-3.5 py-2 text-xs shrink-0"
                    >
                      Сменить
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card p-5 space-y-4">
            <h2 className="font-bold">Резервное копирование базы данных</h2>
            <p className="text-xs text-slate-500">
              Скачайте полный JSON-снимок профилей, прогресса, словарей и истории уроков или восстановите их.
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href="/api/admin/backup"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" /> Скачать резервную копию (JSON)
              </a>
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
                <Upload className="w-4 h-4" />
                <span>Восстановить из файла</span>
                <input type="file" accept="application/json" onChange={handleRestoreFile} className="hidden" />
              </label>
            </div>
          </div>

          <div className="glass-card p-5 space-y-3 lg:col-span-2">
            <h2 className="font-bold">Незавершённые уроки (повторить / продолжить)</h2>
            {sessions.filter((s) => s.status !== 'completed').length === 0 ? (
              <p className="text-xs text-slate-500">Все начатые уроки завершены.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {sessions
                  .filter((s) => s.status !== 'completed')
                  .map((s) => (
                    <Link
                      key={s.id}
                      href={`/lesson/${s.id}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 text-xs font-semibold"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Продолжить Неделю {s.weekNumber}
                    </Link>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
