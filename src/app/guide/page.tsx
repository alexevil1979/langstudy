/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  HelpCircle,
  Search,
  X,
  CheckCircle2,
  Circle,
  ZoomIn,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowRight,
  Sparkles,
  BookOpen,
  Keyboard,
  MessageSquare,
  Users,
  UserCheck,
  Volume2,
} from 'lucide-react';
import {
  FAQ_ITEMS,
  FAMILY_PLAYBOOKS,
  GuideSectionId,
  HOTKEYS_AND_TOOLS,
  HOW_TO_GUIDES,
  POPULAR_SEARCH_CHIPS,
  QUICK_START_STEPS,
  SCREEN_TOURS,
} from '@/data/guide-content';
import { ToneVisualizerBadge } from '@/components/EdTechUI';

const STORAGE_KEY = 'fla_guide_checklist_v1';

const SECTION_TABS: Array<{ id: 'all' | GuideSectionId; label: string }> = [
  { id: 'all', label: 'Все разделы' },
  { id: 'quickstart', label: 'Быстрый старт' },
  { id: 'playbooks', label: 'Для каждого' },
  { id: 'tours', label: 'Скриншоты' },
  { id: 'howto', label: 'How-To' },
  { id: 'voice', label: 'Голос и клавиши' },
  { id: 'faq', label: 'FAQ' },
];

type FaqCategory = 'Все' | 'Уроки' | 'Голос и AI' | 'Прогресс' | 'Настройки';
const FAQ_CATEGORIES: FaqCategory[] = ['Все', 'Уроки', 'Голос и AI', 'Прогресс', 'Настройки'];

function matchesQuery(q: string, ...fields: Array<string | string[] | undefined>): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const hay = fields
    .flatMap((f) => (Array.isArray(f) ? f : f ? [f] : []))
    .join(' ')
    .toLowerCase();
  return hay.includes(needle);
}

export default function GuidePage() {
  const [query, setQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState<'all' | GuideSectionId>('all');
  const [faqCategory, setFaqCategory] = useState<FaqCategory>('Все');
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [openHowToIds, setOpenHowToIds] = useState<string[]>(['howto_4_stages', 'howto_personal_vs_family']);
  const [openFaqIds, setOpenFaqIds] = useState<string[]>(['faq_personal_vs_family', 'faq_pause']);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setCheckedIds(parsed);
      }
    } catch {}
  }, []);

  function toggleChecklist(id: string) {
    setCheckedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  function toggleHowTo(id: string) {
    setOpenHowToIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleFaq(id: string) {
    setOpenFaqIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const filteredQuickStart = useMemo(
    () =>
      QUICK_START_STEPS.filter((s) =>
        matchesQuery(query, s.title, s.description, s.ctaLabel, s.tags)
      ),
    [query]
  );

  const filteredPlaybooks = useMemo(
    () =>
      FAMILY_PLAYBOOKS.filter((p) =>
        matchesQuery(query, p.name, p.subtitle, p.howToStart, p.paceAndVoice, p.weeklyRoutine, p.proTip, p.tags)
      ),
    [query]
  );

  const filteredTours = useMemo(
    () =>
      SCREEN_TOURS.filter((t) =>
        matchesQuery(query, t.title, t.badge, t.summary, t.callouts, t.tags)
      ),
    [query]
  );

  const filteredHowTos = useMemo(
    () =>
      HOW_TO_GUIDES.filter((h) =>
        matchesQuery(
          query,
          h.title,
          h.badge,
          h.summary,
          h.steps,
          h.exampleBlock?.title,
          h.exampleBlock?.lines.map((l) => `${l.speaker} ${l.text}`),
          h.tags
        )
      ),
    [query]
  );

  const filteredHotkeys = useMemo(
    () =>
      HOTKEYS_AND_TOOLS.filter((k) =>
        matchesQuery(query, k.keys, k.where, k.action, k.tags)
      ),
    [query]
  );

  const filteredFaqs = useMemo(
    () =>
      FAQ_ITEMS.filter((f) => {
        if (faqCategory !== 'Все' && f.category !== faqCategory) return false;
        return matchesQuery(query, f.category, f.question, f.answer, f.tags);
      }),
    [query, faqCategory]
  );

  const totalMatches =
    filteredQuickStart.length +
    filteredPlaybooks.length +
    filteredTours.length +
    filteredHowTos.length +
    filteredHotkeys.length +
    filteredFaqs.length;

  const showSection = (id: GuideSectionId) => sectionFilter === 'all' || sectionFilter === id;

  const closeLightbox = useCallback(() => setLightboxIdx(null), []);
  const prevLightbox = useCallback(() => {
    setLightboxIdx((idx) =>
      idx === null || filteredTours.length === 0
        ? null
        : (idx - 1 + filteredTours.length) % filteredTours.length
    );
  }, [filteredTours.length]);
  const nextLightbox = useCallback(() => {
    setLightboxIdx((idx) =>
      idx === null || filteredTours.length === 0 ? null : (idx + 1) % filteredTours.length
    );
  }, [filteredTours.length]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') prevLightbox();
      if (e.key === 'ArrowRight') nextLightbox();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, closeLightbox, prevLightbox, nextLightbox]);

  const checklistPct = Math.round((checkedIds.length / QUICK_START_STEPS.length) * 100);
  const activeLightboxTour = lightboxIdx !== null ? filteredTours[lightboxIdx] ?? null : null;

  return (
    <div className="space-y-8 animate-pop-in">
      {/* Hero + Instant Search Bar */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-600 via-indigo-600 to-violet-700 text-white p-6 sm:p-8 shadow-xl">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="relative z-10 space-y-5 max-w-4xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-xs font-bold uppercase tracking-wider">
            <HelpCircle className="w-4 h-4 text-amber-300" />
            <span>Руководство пользователя · Скриншоты · How-To · FAQ</span>
          </div>

          <div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
              Как пользоваться FAMILY LANGUAGE ACADEMY
            </h1>
            <p className="text-sm sm:text-base text-blue-100 mt-1.5 max-w-2xl">
              Подробный путеводитель по всем экранам, персональным урокам 1-на-1, озвучке, тонам тайского и китайского, 3D-карточкам и настройкам.
            </p>
          </div>

          {/* Search Input */}
          <div className="relative max-w-2xl">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 top-3.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по руководству: микрофон, персональный урок, тоны, 3D-карточки, бэкап..."
              className="w-full pl-12 pr-12 py-3.5 rounded-2xl bg-white text-slate-900 placeholder:text-slate-400 text-sm font-medium shadow-lg focus:outline-none focus:ring-4 focus:ring-amber-300/60"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-3 top-2.5 p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Очистить поиск"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Popular Search Chips + Match Counter */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-blue-100">Часто ищут:</span>
            {POPULAR_SEARCH_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setQuery(chip)}
                className={`px-3 py-1 rounded-full font-bold transition ${
                  query.toLowerCase() === chip.toLowerCase()
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {chip}
              </button>
            ))}
            {query.trim() && (
              <span className="ml-auto px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-100 font-bold">
                Найдено: {totalMatches}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Section Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {SECTION_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSectionFilter(tab.id)}
            className={`px-4 py-2 rounded-full text-xs font-extrabold transition ${
              sectionFilter === tab.id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Empty Search State */}
      {query.trim() && totalMatches === 0 && (
        <div className="studio-card p-10 text-center space-y-3">
          <div className="text-4xl">🔍</div>
          <h2 className="text-lg font-black">Ничего не найдено по запросу «{query}»</h2>
          <p className="text-xs text-slate-500">
            Попробуйте другие слова (например: «микрофон», «тоны», «персональный», «пауза» или «словарь»).
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSectionFilter('all');
              setFaqCategory('Все');
            }}
            className="btn-3d btn-3d-primary px-5 py-2.5 text-xs"
          >
            Сбросить поиск
          </button>
        </div>
      )}

      {/* 1. Quick-Start Interactive Checklist */}
      {showSection('quickstart') && filteredQuickStart.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-black flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-500" />
                Быстрый старт за 5 минут (интерактивный чеклист)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Отмечайте шаги по мере знакомства с платформой — прогресс сохраняется в браузере
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-extrabold">
              <span className="text-emerald-600 dark:text-emerald-400">
                Готово: {checkedIds.length} из {QUICK_START_STEPS.length}
              </span>
              <div className="w-28 h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${Math.max(4, checklistPct)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
            {filteredQuickStart.map((step) => {
              const done = checkedIds.includes(step.id);
              return (
                <div
                  key={step.id}
                  className={`studio-card p-4 flex flex-col justify-between gap-3 border-t-4 transition ${
                    done
                      ? 'border-t-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-t-indigo-500'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => toggleChecklist(step.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700 dark:text-slate-200 hover:text-indigo-600"
                      >
                        {done ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600 shrink-0" />
                        )}
                        <span>Шаг {step.stepNumber}</span>
                      </button>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                        {step.durationHint}
                      </span>
                    </div>
                    <h3 className={`font-extrabold text-sm leading-snug ${done ? 'line-through opacity-75' : ''}`}>
                      {step.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {step.description}
                    </p>
                  </div>

                  <Link
                    href={step.href}
                    className="inline-flex items-center justify-between gap-1 text-xs font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline pt-2 border-t border-slate-100 dark:border-slate-800"
                  >
                    <span>{step.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Role-Based Playbooks (Mother, Son, Father) */}
      {showSection('playbooks') && filteredPlaybooks.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-black flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" />
              Как заниматься каждому члену семьи
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Персональный режим 1-на-1 учитывает ваш стартовый уровень и подбирает свою методику
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {filteredPlaybooks.map((pb) => (
              <div key={pb.id} className="studio-card overflow-hidden flex flex-col justify-between">
                <div className={`bg-gradient-to-r ${pb.accentGradient} text-white p-5 space-y-1.5`}>
                  <div className="flex items-center justify-between">
                    <span className="text-3xl">{pb.emoji}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">
                      {pb.badgeText}
                    </span>
                  </div>
                  <h3 className="text-lg font-black">{pb.name}</h3>
                  <div className="text-xs text-white/90 font-semibold">{pb.subtitle}</div>
                </div>

                <div className="p-5 space-y-3 text-xs flex-1 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div>
                      <div className="font-extrabold text-slate-700 dark:text-slate-200 mb-0.5">
                        Как начать:
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{pb.howToStart}</p>
                    </div>
                    <div>
                      <div className="font-extrabold text-slate-700 dark:text-slate-200 mb-0.5">
                        Темп и голос:
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{pb.paceAndVoice}</p>
                    </div>
                    <ul className="space-y-1.5 pt-1">
                      {pb.weeklyRoutine.map((item, i) => (
                        <li key={i} className="flex items-start gap-2 text-slate-600 dark:text-slate-300">
                          <span className="w-4 h-4 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {i + 1}
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="p-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900 text-slate-700 dark:text-slate-200">
                      💡 <strong>Совет:</strong> {pb.proTip}
                    </div>
                  </div>

                  <Link
                    href={pb.href}
                    className="btn-3d btn-3d-neutral w-full py-2.5 text-xs mt-2"
                  >
                    <span>Открыть паспорт участника</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Visual Screen Tour Grid + Lightbox */}
      {showSection('tours') && filteredTours.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-black flex items-center gap-2">
              <ZoomIn className="w-5 h-5 text-sky-500" />
              Экскурсия по экранам (живые скриншоты)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Нажмите на любой скриншот, чтобы увеличить и посмотреть подробные пояснения
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredTours.map((tour, idx) => (
              <div key={tour.id} className="studio-card overflow-hidden flex flex-col justify-between">
                <div>
                  {/* Browser Frame + Screenshot */}
                  <div className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3.5 py-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    </div>
                    <span className="text-[10px] font-mono text-slate-500 truncate">
                      langstudy.1tlt.ru{tour.route}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                      {tour.badge}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="relative block w-full overflow-hidden group bg-slate-50 dark:bg-slate-950 text-left"
                    title="Увеличить скриншот"
                  >
                    <img
                      src={tour.imageSrc}
                      alt={tour.title}
                      className="w-full h-56 sm:h-64 object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/80 text-white text-xs font-bold shadow opacity-90 group-hover:opacity-100 transition">
                      <ZoomIn className="w-3.5 h-3.5" /> Увеличить
                    </span>
                  </button>

                  <div className="p-5 space-y-3">
                    <h3 className="font-black text-base">{tour.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {tour.summary}
                    </p>
                    <ul className="space-y-1.5 text-xs">
                      {tour.callouts.map((c, cIdx) => (
                        <li key={cIdx} className="flex items-start gap-2 text-slate-600 dark:text-slate-300">
                          <span className="w-5 h-5 rounded-full bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                            {cIdx + 1}
                          </span>
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="text-xs font-bold text-slate-500 hover:text-indigo-600"
                  >
                    Открыть во весь экран
                  </button>
                  <Link
                    href={tour.route}
                    className="inline-flex items-center gap-1 text-xs font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Перейти в раздел <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Step-by-Step How-To Guides + Examples + Mode Comparison */}
      {showSection('howto') && filteredHowTos.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-black flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-violet-600" />
                Пошаговые инструкции (How-To) и примеры
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Как работают уроки, разбор ошибок, тоны, 3D-карточки и контрольные испытания
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setOpenHowToIds((prev) =>
                  prev.length === filteredHowTos.length ? [] : filteredHowTos.map((h) => h.id)
                )
              }
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              {openHowToIds.length === filteredHowTos.length ? 'Свернуть все' : 'Раскрыть все'}
            </button>
          </div>

          {/* Quick Visual Mode Comparison Banner */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="studio-card p-5 border-l-4 border-l-indigo-600 space-y-2">
              <div className="font-black text-sm flex items-center gap-2 text-indigo-700 dark:text-indigo-300">
                <UserCheck className="w-4 h-4" />
                Персональный урок (1-на-1 с AI)
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                AI общается только с одним участником, не передаёт ход другим, учитывает личный уровень (например, EN A2+ у Отца или A0 0.75× у Мамы), позволяет выбрать 1 язык на 30 мин и ведёт отдельный счёт недель и слов.
              </p>
            </div>
            <div className="studio-card p-5 border-l-4 border-l-emerald-500 space-y-2">
              <div className="font-black text-sm flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
                <Users className="w-4 h-4" />
                Совместный семейный урок (3 человека)
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Общий 90-минутный сценарий (30м EN → 30м TH → 30м ZH) с передачей микрофона по кругу «Мать → Сын → Отец», общими семейными достижениями и совместной ролевой игрой.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {filteredHowTos.map((guide) => {
              const isOpen = openHowToIds.includes(guide.id) || Boolean(query.trim());
              return (
                <div key={guide.id} className="studio-card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleHowTo(guide.id)}
                    className="w-full p-5 flex items-center justify-between gap-4 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                  >
                    <div className="space-y-1">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 text-[10px] font-extrabold">
                        {guide.badge}
                      </span>
                      <h3 className="font-black text-base">{guide.title}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{guide.summary}</p>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-400 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-indigo-600' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-4">
                      <ol className="space-y-2 text-xs sm:text-sm">
                        {guide.steps.map((st, idx) => (
                          <li key={idx} className="flex items-start gap-2.5 text-slate-700 dark:text-slate-200">
                            <span className="w-6 h-6 rounded-xl bg-indigo-600 text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                              {idx + 1}
                            </span>
                            <span className="leading-relaxed">{st}</span>
                          </li>
                        ))}
                      </ol>

                      {guide.exampleBlock && (
                        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2.5">
                          <div className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                            {guide.exampleBlock.title}
                          </div>
                          <div className="space-y-2">
                            {guide.exampleBlock.lines.map((line, lIdx) => (
                              <div
                                key={lIdx}
                                className="p-2.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                              >
                                <div>
                                  <strong className="text-slate-900 dark:text-white">{line.speaker}:</strong>{' '}
                                  <span className="text-slate-700 dark:text-slate-200">{line.text}</span>
                                </div>
                                {line.note && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 shrink-0">
                                    {line.note}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {guide.id === 'howto_tones' && (
                        <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900 space-y-2.5 text-xs">
                          <div className="font-extrabold">Живой пример цветовых контуров тонов в интерфейсе:</div>
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold">🇨🇳 你好 (nǐ hǎo — Привет):</span>
                              <ToneVisualizerBadge language="zh" toneInfo="3 тон + 3 тон (меняется в речи на 2+3)" />
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold">🇹🇭 สวัสดีครับ / ค่ะ:</span>
                              <ToneVisualizerBadge language="th" toneInfo="низкий + низкий + средний + высокий / падающий" />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. Hotkeys & Voice Tools Reference */}
      {showSection('voice') && filteredHotkeys.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-black flex items-center gap-2">
              <Keyboard className="w-5 h-5 text-amber-500" />
              Шпаргалка: клавиши, озвучка и голос
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Быстрые действия для тренировки слов, произношения и навигации
            </p>
          </div>

          <div className="studio-card overflow-hidden">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredHotkeys.map((hk, idx) => (
                <div key={idx} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3">
                    <kbd className="px-3 py-1.5 rounded-xl bg-slate-900 text-white dark:bg-slate-800 font-mono font-bold text-xs shrink-0 inline-flex items-center gap-1">
                      {hk.keys.includes('Медленно') || hk.keys.includes('Записать') ? (
                        <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : null}
                      {hk.keys}
                    </kbd>
                    <span className="font-bold text-slate-800 dark:text-slate-100">{hk.action}</span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                    {hk.where}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. Searchable Accordion FAQ */}
      {showSection('faq') && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-black flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-teal-600" />
                Частые вопросы (FAQ)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ответы про расписание, микрофон, Gemini API, ошибки и резервные копии
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setOpenFaqIds((prev) =>
                    prev.length === filteredFaqs.length ? [] : filteredFaqs.map((f) => f.id)
                  )
                }
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                {openFaqIds.length === filteredFaqs.length ? 'Свернуть все' : 'Раскрыть все'}
              </button>
            </div>
          </div>

          {/* FAQ Category Sub-Filters */}
          <div className="flex flex-wrap gap-1.5">
            {FAQ_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFaqCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                  faqCategory === cat
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredFaqs.length === 0 ? (
            <div className="studio-card p-6 text-xs text-slate-500">
              В этой категории по запросу «{query}» вопросов не найдено.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredFaqs.map((item) => {
                const isOpen = openFaqIds.includes(item.id) || Boolean(query.trim());
                return (
                  <div key={item.id} className="studio-card overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleFaq(item.id)}
                      className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-[10px] font-extrabold shrink-0">
                          {item.category}
                        </span>
                        <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                          {item.question}
                        </span>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180 text-indigo-600' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 sm:px-5 pb-4 pt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800">
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Lightbox Modal for Screenshots */}
      {activeLightboxTour && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closeLightbox}
        >
          <div
            className="bg-white dark:bg-[#12192E] rounded-3xl max-w-5xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                  {activeLightboxTour.badge} · langstudy.1tlt.ru{activeLightboxTour.route}
                </div>
                <h3 className="font-black text-base sm:text-lg">{activeLightboxTour.title}</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={prevLightbox}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Предыдущий экран"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={nextLightbox}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Следующий экран"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={closeLightbox}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 hover:text-rose-700"
                  aria-label="Закрыть просмотр"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              <img
                src={activeLightboxTour.imageSrc}
                alt={activeLightboxTour.title}
                className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 shadow-md"
              />
              <p className="text-sm text-slate-700 dark:text-slate-200">{activeLightboxTour.summary}</p>
              <ul className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                {activeLightboxTour.callouts.map((c, i) => (
                  <li
                    key={i}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 flex items-start gap-2"
                  >
                    <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
              <div className="flex justify-end">
                <Link
                  href={activeLightboxTour.route}
                  onClick={closeLightbox}
                  className="btn-3d btn-3d-primary px-5 py-2.5 text-xs"
                >
                  <span>Открыть этот раздел</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
