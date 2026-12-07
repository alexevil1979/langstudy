'use client';

import React, { useEffect, useRef } from 'react';
import { LanguageCode } from '@/data/types';

/**
 * HelloChinese-inspired color-coded tone contour pill visualizer
 * for Mandarin Chinese (1–4 + neutral) and Thai (5 tones).
 */
export function ToneVisualizerBadge({
  language,
  toneInfo,
  compact = false,
}: {
  language: LanguageCode;
  toneInfo?: string | null;
  compact?: boolean;
}) {
  if (!toneInfo || language === 'en') return null;

  const zhTones = [
    { match: /1|ровн|высок/i, badge: '1 →', cls: 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800' },
    { match: /2|восход/i, badge: '2 ↗', cls: 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800' },
    { match: /3|нисх.*восх|ныр/i, badge: '3 ∨', cls: 'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800' },
    { match: /4|пада/i, badge: '4 ↘', cls: 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800' },
    { match: /нейтр|0|лёгк/i, badge: '·', cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' },
  ];

  const thTones = [
    { match: /средн|mid/i, badge: 'средн. →', cls: 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800' },
    { match: /низк|low/i, badge: 'низк. ↘', cls: 'bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800' },
    { match: /пада|fall/i, badge: 'падающ. ∧', cls: 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800' },
    { match: /высок|high/i, badge: 'высок. ↗', cls: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800' },
    { match: /восход|ris/i, badge: 'восход. ∨', cls: 'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800' },
  ];

  const palette = language === 'zh' ? zhTones : thTones;
  const matched = palette.filter((item) => item.match.test(toneInfo));

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {matched.slice(0, 4).map((t, idx) => (
        <span
          key={idx}
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${t.cls}`}
        >
          {t.badge}
        </span>
      ))}
      {!compact && (
        <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/70 px-2 py-0.5 rounded-full">
          🎵 {toneInfo}
        </span>
      )}
    </div>
  );
}

/**
 * Speak-inspired animated AI Coach Orb showing explicit state:
 * idle | listening | thinking | speaking
 */
export function AiCoachOrb({
  state = 'idle',
  label,
  sublabel,
}: {
  state?: 'idle' | 'listening' | 'thinking' | 'speaking';
  label: string;
  sublabel?: string;
}) {
  const orbColors =
    state === 'listening'
      ? 'from-rose-500 to-amber-500 ring-rose-300/60 dark:ring-rose-800/60'
      : state === 'thinking'
        ? 'from-violet-600 to-indigo-600 ring-violet-300/60 dark:ring-violet-800/60'
        : state === 'speaking'
          ? 'from-emerald-500 to-teal-500 ring-emerald-300/60 dark:ring-emerald-800/60'
          : 'from-indigo-600 via-brand-600 to-sky-500 ring-indigo-200/70 dark:ring-indigo-900/60';

  const statusBadge =
    state === 'listening'
      ? 'Слушаю...'
      : state === 'thinking'
        ? 'Готовлю ответ...'
        : state === 'speaking'
          ? 'Говорю'
          : 'AI-наставник на связи';

  return (
    <div className="flex items-center gap-3">
      <div
        className={`relative w-12 h-12 rounded-2xl bg-gradient-to-br ${orbColors} text-white flex items-center justify-center shadow-md ring-4 shrink-0 ${
          state === 'thinking' || state === 'listening' || state === 'speaking'
            ? 'animate-orb-breathe'
            : ''
        }`}
      >
        {state === 'listening' || state === 'speaking' ? (
          <div className="flex items-center gap-0.5 h-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <span
                key={i}
                className="w-1 bg-white rounded-full animate-eq-bar"
                style={{
                  height: i % 2 === 0 ? '18px' : '12px',
                  animationDelay: `${i * 0.12}s`,
                }}
              />
            ))}
          </div>
        ) : state === 'thinking' ? (
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-bounce" style={{ animationDelay: '150ms' }} />
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-bounce" style={{ animationDelay: '300ms' }} />
          </div>
        ) : (
          <span className="text-xl" role="img" aria-label="AI Coach">
            🎓
          </span>
        )}
      </div>

      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-display font-extrabold text-sm text-slate-900 dark:text-white truncate">
            {label}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                state === 'listening'
                  ? 'bg-rose-500 animate-ping'
                  : state === 'thinking'
                    ? 'bg-amber-500 animate-pulse'
                    : 'bg-emerald-500'
              }`}
            />
            {statusBadge}
          </span>
        </div>
        {sublabel && (
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{sublabel}</p>
        )}
      </div>
    </div>
  );
}

/**
 * Crisp SVG progress ring for weekly targets & pronunciation scores.
 */
export function CircularProgressRing({
  value,
  max = 100,
  size = 76,
  strokeWidth = 7,
  colorClass = 'text-emerald-400',
  trackClass = 'text-white/20',
  label,
  sublabel,
}: {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  colorClass?: string;
  trackClass?: string;
  label?: string;
  sublabel?: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const offset = circumference * (1 - pct);

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className={trackClass}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={`${colorClass} transition-all duration-500 ease-out`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        {label && <span className="font-display font-black text-sm">{label}</span>}
        {sublabel && <span className="text-[10px] opacity-80 mt-0.5">{sublabel}</span>}
      </div>
    </div>
  );
}

const CEFR_LADDER = ['A0', 'A1', 'A2', 'A2+', 'B1', 'B1+', 'B2'];

function cefrRank(level: string): number {
  const clean = level.toUpperCase().trim();
  const idx = CEFR_LADDER.findIndex((l) => clean.startsWith(l));
  if (idx !== -1) return idx;
  if (clean.includes('B2')) return 6;
  if (clean.includes('B1')) return 4;
  if (clean.includes('A2')) return 2;
  if (clean.includes('A1')) return 1;
  return 0;
}

/**
 * Busuu-inspired CEFR Skill Passport progress track for a language.
 */
export function CefrPassportBar({
  language,
  currentLevel,
  targetLevel,
}: {
  language: LanguageCode;
  currentLevel: string;
  targetLevel: string;
}) {
  const meta =
    language === 'en'
      ? { flag: '🇬🇧', name: 'English', bar: 'from-sky-500 to-indigo-600', pill: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300' }
      : language === 'th'
        ? { flag: '🇹🇭', name: 'Thai', bar: 'from-amber-400 to-orange-500', pill: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' }
        : { flag: '🇨🇳', name: 'Mandarin', bar: 'from-rose-500 to-pink-600', pill: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300' };

  const currentRank = cefrRank(currentLevel);
  const targetRank = Math.max(currentRank + 1, cefrRank(targetLevel));
  const pct = Math.min(100, Math.max(12, Math.round(((currentRank + 0.5) / Math.max(1, targetRank)) * 100)));

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold flex items-center gap-1.5">
          <span>{meta.flag}</span>
          <span>{meta.name}</span>
        </span>
        <div className="flex items-center gap-1.5">
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${meta.pill}`}>
            {currentLevel}
          </span>
          <span className="text-[11px] text-slate-400">→ {targetLevel}</span>
        </div>
      </div>
      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${meta.bar} transition-all duration-500`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/**
 * Pure canvas micro-confetti celebration burst. Zero dependencies.
 */
export function ConfettiBurst({ trigger }: { trigger: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!trigger || typeof window === 'undefined') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#4F46E5', '#10B981', '#F59E0B', '#F43F5E', '#0EA5E9', '#8B5CF6'];
    const particles = Array.from({ length: 70 }, () => ({
      x: canvas.width * (0.3 + Math.random() * 0.4),
      y: canvas.height * 0.35,
      vx: (Math.random() - 0.5) * 12,
      vy: -Math.random() * 11 - 3,
      size: 5 + Math.random() * 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * 360,
      vr: (Math.random() - 0.5) * 12,
      alpha: 1,
    }));

    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.32;
        p.rotation += p.vr;
        p.alpha = Math.max(0, 1 - elapsed / 2100);

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      }

      if (elapsed < 2200) {
        raf = requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [trigger]);

  if (!trigger) return null;

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-50"
      aria-hidden="true"
    />
  );
}
