'use client';

import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Play } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { SpeakButtons, VoicePracticeWidget } from '@/components/VoiceControls';
import { CircularProgressRing, ConfettiBurst } from '@/components/EdTechUI';
import { useAuth } from '@/components/PinGate';
import { LanguageCode, ProfileRole } from '@/data/types';

interface AssessmentAttempt {
  id: string;
  profileId: string;
  language: LanguageCode;
  weekNumber: number;
  comprehension: number;
  vocabulary: number;
  fluency: number;
  pronunciation: number;
  grammar: number;
  dialogue: number;
  problemSolving: number;
  overallScore: number;
  levelBefore: string;
  levelAfter: string;
  promoted: boolean;
  feedbackRu: string;
  createdAt: string;
  profile: { name: string; avatarEmoji: string };
}

interface PromptItem {
  promptRu: string;
  audioPrompt: string;
  expectedHint: string;
}

const CHECKPOINT_PROMPTS: Record<LanguageCode, PromptItem[]> = {
  en: [
    {
      promptRu: '1. Понимание речи: прослушайте и ответьте, как вы доберётесь или где вы живёте.',
      audioPrompt: 'Hi! Nice to meet you! Where are you from and how are you doing today?',
      expectedHint: 'Hello nice to meet you we are from Russia I am doing good thank you',
    },
    {
      promptRu: '2. Активный словарь: вежливо попросите воды или чая без сахара.',
      audioPrompt: 'What would you like to drink?',
      expectedHint: 'I would like some water or tea without sugar please',
    },
    {
      promptRu: '3. Спонтанный вопрос: спросите у собеседника цену или время открытия.',
      audioPrompt: 'Ask me about the price or opening time.',
      expectedHint: 'How much is this what time does it open',
    },
    {
      promptRu: '4. Решение задачи: вы не расслышали — попросите говорить медленнее и повторить.',
      audioPrompt: 'Sorry I spoke too fast.',
      expectedHint: 'Could you speak slower and say that again please',
    },
  ],
  th: [
    {
      promptRu: '1. Поприветствуйте преподавателя, назовите своё имя с правильной частицей ครับ/ค่ะ.',
      audioPrompt: 'สวัสดีครับ คุณชื่ออะไรครับ',
      expectedHint: 'สวัสดีครับ สวัสดีค่ะ ชื่อ สบายดี',
    },
    {
      promptRu: '2. Попросите обычной воды или скажите «не острое».',
      audioPrompt: 'รับอะไรดีครับ',
      expectedHint: 'ขอน้ำเปล่าหน่อย ไม่เผ็ด ครับ ค่ะ',
    },
    {
      promptRu: '3. Спросите «Сколько стоит?» или «Где находится туалет?».',
      audioPrompt: 'ลองถามราคาหรือถามทางครับ',
      expectedHint: 'เท่าไหร่ อยู่ที่ไหน ครับ คะ',
    },
    {
      promptRu: '4. Попросите говорить помедленнее и поблагодарите.',
      audioPrompt: 'เข้าใจไหมครับ',
      expectedHint: 'พูดช้าๆ หน่อย ขอบคุณ ครับ ค่ะ',
    },
  ],
  zh: [
    {
      promptRu: '1. Поздоровайтесь, назовите своё имя и скажите, как дела.',
      audioPrompt: '你好！你叫什么名字？你好吗？',
      expectedHint: '你好 我叫 我很好 谢谢',
    },
    {
      promptRu: '2. Попросите стакан воды и скажите, что любите или не любите.',
      audioPrompt: '你想喝什么？',
      expectedHint: '我想喝水 请给我 我喜欢',
    },
    {
      promptRu: '3. Спросите цену («Сколько стоит?») или где что-то находится.',
      audioPrompt: '请问你想问什么？',
      expectedHint: '这个多少钱 在哪里 请问',
    },
    {
      promptRu: '4. Попросите повторить или говорить медленнее, если не расслышали.',
      audioPrompt: '你听懂了吗？',
      expectedHint: '我听不懂 请说慢一点 再见',
    },
  ],
};

export default function AssessmentsPage() {
  const { user } = useAuth();
  const [attempts, setAttempts] = useState<AssessmentAttempt[]>([]);
  const [profileId, setProfileId] = useState<ProfileRole>(user?.profileId ?? 'mother');
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [weekNumber, setWeekNumber] = useState(4);

  const [running, setRunning] = useState(false);
  const [answers, setAnswers] = useState<Array<{ userAnswer: string; voiceScore?: number }>>([]);
  const [submitting, setSubmitting] = useState(false);
  const [latestResult, setLatestResult] = useState<AssessmentAttempt | null>(null);
  const [confettiTrigger, setConfettiTrigger] = useState(0);

  async function load() {
    const res = await fetch('/api/assessments');
    if (res.ok) {
      const data = await res.json();
      setAttempts(data.attempts ?? []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function startTest() {
    const prompts = CHECKPOINT_PROMPTS[language];
    setAnswers(prompts.map(() => ({ userAnswer: '' })));
    setLatestResult(null);
    setRunning(true);
  }

  async function submitTest(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const prompts = CHECKPOINT_PROMPTS[language];
    try {
      const res = await fetch('/api/assessments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId,
          language,
          weekNumber,
          answers: prompts.map((p, i) => ({
            prompt: p.promptRu,
            expectedHint: p.expectedHint,
            userAnswer: answers[i]?.userAnswer || '',
            voiceScore: answers[i]?.voiceScore,
          })),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setLatestResult(data.attempt);
        if (data.attempt?.overallScore >= 75) {
          setConfettiTrigger((c) => c + 1);
        }
        setRunning(false);
        load();
      }
    } finally {
      setSubmitting(false);
    }
  }

  const chartData = attempts
    .filter((a) => a.profileId === profileId)
    .map((a) => ({
      name: `Нед.${a.weekNumber} (${a.language.toUpperCase()})`,
      Общий: a.overallScore,
      Диалог: a.dialogue,
      Понимание: a.comprehension,
    }));

  const prompts = CHECKPOINT_PROMPTS[language];

  return (
    <div className="space-y-6 animate-pop-in">
      <ConfettiBurst trigger={confettiTrigger} />

      <div>
        <h1 className="text-2xl sm:text-3xl font-black flex items-center gap-2.5">
          <Award className="w-7 h-7 text-rose-500" />
          Контроль знаний (каждые 4 недели)
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Реальные разговорные испытания по 7 критериям. Уровень CEFR повышается только при фактическом умении общаться (≥75 баллов).
        </p>
      </div>

      {/* Config & Launch Card */}
      <div className="studio-card p-5 space-y-4 border-t-4 border-t-indigo-600">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="text-xs font-bold text-slate-500">Участник</label>
            <select
              value={profileId}
              onChange={(e) => setProfileId(e.target.value as ProfileRole)}
              className="w-full mt-1 px-3 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
            >
              <option value="mother">🌸 Мать</option>
              <option value="son">🧑‍🚀 Сын</option>
              <option value="father">👨‍💻 Отец</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500">Язык испытания</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="w-full mt-1 px-3 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
            >
              <option value="en">🇬🇧 Английский</option>
              <option value="th">🇹🇭 Тайский</option>
              <option value="zh">🇨🇳 Китайский</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500">Рубежная неделя</label>
            <select
              value={weekNumber}
              onChange={(e) => setWeekNumber(Number(e.target.value))}
              className="w-full mt-1 px-3 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
            >
              {Array.from({ length: 26 }, (_, i) => (i + 1) * 4).map((w) => (
                <option key={w} value={w}>
                  Неделя {w} (месяц {Math.round(w / 4.33) || 1})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={startTest}
            className="btn-3d btn-3d-primary px-5 py-2.5 text-sm"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Начать испытание</span>
          </button>
        </div>
      </div>

      {/* Active Checkpoint Runner */}
      {running && (
        <form onSubmit={submitTest} className="studio-card p-6 space-y-5 border-2 border-indigo-500 animate-pop-in">
          <h2 className="text-lg font-black">
            Разговорное испытание · Неделя {weekNumber} · {language.toUpperCase()}
          </h2>
          {prompts.map((p, idx) => (
            <div key={idx} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 space-y-3">
              <div className="font-extrabold text-sm">{p.promptRu}</div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono text-indigo-600 dark:text-indigo-400">{p.audioPrompt}</span>
                <SpeakButtons
                  text={p.audioPrompt}
                  language={language}
                  highlightSlow={profileId === 'mother'}
                />
              </div>

              <VoicePracticeWidget
                language={language}
                speakerRole={profileId}
                expectedPhrase={p.expectedHint}
                mode="dialogue"
                onTranscriptReady={(tr, _url, sc) => {
                  setAnswers((prev) =>
                    prev.map((item, i) =>
                      i === idx
                        ? { userAnswer: tr || item.userAnswer, voiceScore: sc ?? item.voiceScore }
                        : item
                    )
                  );
                }}
              />

              <input
                type="text"
                placeholder="Ваш ответ (заполнится с голоса или введите вручную)..."
                value={answers[idx]?.userAnswer || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setAnswers((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, userAnswer: val } : item))
                  );
                }}
                className="w-full px-4 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          ))}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRunning(false)}
              className="btn-3d btn-3d-neutral px-4 py-2 text-xs"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-3d btn-3d-emerald px-6 py-2.5 text-sm"
            >
              {submitting ? 'Оцениваем...' : 'Завершить и оценить по 7 критериям'}
            </button>
          </div>
        </form>
      )}

      {/* Latest Result Breakdown */}
      {latestResult && (
        <div className="studio-card p-6 bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 space-y-4 animate-pop-in">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <CircularProgressRing
                value={latestResult.overallScore}
                max={100}
                size={68}
                strokeWidth={7}
                colorClass={latestResult.overallScore >= 75 ? 'text-emerald-500' : 'text-amber-500'}
                trackClass="text-slate-200 dark:text-slate-700"
                label={`${latestResult.overallScore}`}
                sublabel="/100"
              />
              <div>
                <h3 className="text-lg font-black flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  Итог рубежного испытания
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">{latestResult.feedbackRu}</p>
              </div>
            </div>
            <span className="px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-900 text-xs font-extrabold border border-emerald-200 dark:border-emerald-800">
              Уровень CEFR: {latestResult.levelBefore} → {latestResult.levelAfter}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-center text-xs">
            {[
              ['Понимание', latestResult.comprehension],
              ['Словарь', latestResult.vocabulary],
              ['Беглость', latestResult.fluency],
              ['Произношение', latestResult.pronunciation],
              ['Грамматика', latestResult.grammar],
              ['Диалог', latestResult.dialogue],
              ['Задача', latestResult.problemSolving],
            ].map(([label, val]) => (
              <div key={String(label)} className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                <div className="text-slate-500 font-semibold">{label}</div>
                <div className="text-lg font-display font-black mt-0.5">{val}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Dynamics Chart & History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="studio-card p-5 space-y-3">
          <h3 className="font-extrabold">Динамика участника</h3>
          {chartData.length === 0 ? (
            <p className="text-xs text-slate-500">
              После прохождения первых испытаний здесь появится график роста по всем рубежам.
            </p>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="name" fontSize={11} />
                  <YAxis domain={[0, 100]} fontSize={11} />
                  <Tooltip />
                  <Line type="monotone" dataKey="Общий" stroke="#4f46e5" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="Диалог" stroke="#10b981" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="studio-card p-5 space-y-3">
          <h3 className="font-extrabold">История испытаний</h3>
          {attempts.length === 0 ? (
            <p className="text-xs text-slate-500">Испытаний пока нет.</p>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {attempts.map((a) => (
                <div key={a.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 text-xs space-y-1">
                  <div className="flex justify-between font-extrabold">
                    <span>
                      {a.profile.avatarEmoji} {a.profile.name} · {a.language.toUpperCase()} · Нед.{a.weekNumber}
                    </span>
                    <span className="text-indigo-600 dark:text-indigo-400">
                      {a.overallScore}/100 ({a.levelBefore}→{a.levelAfter})
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{a.feedbackRu}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
