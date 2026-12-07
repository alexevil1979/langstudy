import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAuth, sanitizeProfile } from '@/lib/auth';
import { unlockAchievementForFamily, unlockAchievementForProfile } from '@/lib/achievements';
import { LanguageWeekData } from '@/data/types';

const patchSessionSchema = z.object({
  status: z.enum(['in_progress', 'paused', 'completed']).optional(),
  currentLang: z.enum(['en', 'th', 'zh']).optional(),
  currentStage: z.number().int().min(1).max(4).optional(),
  activeSpeakerRole: z.enum(['mother', 'son', 'father']).optional(),
  elapsedEnSec: z.number().int().min(0).optional(),
  elapsedThSec: z.number().int().min(0).optional(),
  elapsedZhSec: z.number().int().min(0).optional(),
  scenarioTwist: z.string().max(400).optional(),
});

const LANG_NAMES_RU: Record<string, string> = {
  all: 'все 3 языка',
  en: 'Английский',
  th: 'Тайский',
  zh: 'Китайский',
};

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const { id } = await context.params;
    const session = await prisma.lessonSession.findUnique({
      where: { id },
      include: {
        ownerProfile: true,
        turns: { orderBy: { createdAt: 'asc' }, include: { profile: true } },
        participantStats: { include: { profile: true } },
      },
    });

    if (!session) {
      return NextResponse.json({ error: 'Учебная сессия не найдена' }, { status: 404 });
    }

    const week = await prisma.curriculumWeek.findUnique({
      where: { weekNumber: session.weekNumber },
    });

    const profiles = await prisma.profile.findMany();
    const settings = await prisma.familySettings.findUnique({ where: { id: 'default' } });

    return NextResponse.json({
      session: {
        ...session,
        ownerProfile: session.ownerProfile ? sanitizeProfile(session.ownerProfile) : null,
        turns: session.turns.map((t) => ({
          ...t,
          profile: t.profile ? sanitizeProfile(t.profile) : null,
        })),
        participantStats: session.participantStats.map((ps) => ({
          ...ps,
          profile: sanitizeProfile(ps.profile),
        })),
      },
      profiles: profiles.map((p) => sanitizeProfile(p)),
      settings: settings
        ? {
            blockMinutes: settings.blockMinutes,
            aiModel: settings.aiModel,
            useGeminiTts: settings.useGeminiTts,
            economyMode: settings.economyMode,
          }
        : null,
      week: week
        ? {
            weekNumber: week.weekNumber,
            moduleNumber: week.moduleNumber,
            moduleTitle: week.moduleTitle,
            title: week.title,
            isCheckpoint: week.isCheckpoint,
            enData: JSON.parse(week.enData),
            thData: JSON.parse(week.thData),
            zhData: JSON.parse(week.zhData),
            jointScenario: JSON.parse(week.jointScenario),
          }
        : null,
    });
  } catch (err) {
    console.error('GET /api/sessions/[id] error:', err);
    return NextResponse.json({ error: 'Ошибка загрузки урока' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Некорректные данные обновления урока' }, { status: 400 });
    }

    const existing = await prisma.lessonSession.findUnique({
      where: { id },
      include: {
        ownerProfile: true,
        participantStats: true,
        turns: true,
      },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Сессия не найдена' }, { status: 404 });
    }

    const isCompleting = parsed.data.status === 'completed' && existing.status !== 'completed';
    const isPersonal = existing.mode === 'personal' && Boolean(existing.ownerProfileId);

    const elapsedEn = parsed.data.elapsedEnSec ?? existing.elapsedEnSec;
    const elapsedTh = parsed.data.elapsedThSec ?? existing.elapsedThSec;
    const elapsedZh = parsed.data.elapsedZhSec ?? existing.elapsedZhSec;

    let familyScore = existing.familyScore;
    let summary = existing.summary;
    const unlockedAchievements: string[] = [];

    if (isCompleting) {
      const stats = existing.participantStats;
      const avgTurnScores = stats.map((s) => {
        const vals = [s.scoreEn, s.scoreTh, s.scoreZh].filter((v) => v > 0);
        return vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 82;
      });
      familyScore =
        avgTurnScores.length > 0
          ? Math.round(avgTurnScores.reduce((a, b) => a + b, 0) / avgTurnScores.length)
          : 82;

      const elapsedSum = elapsedEn + elapsedTh + elapsedZh;
      const fallbackMin = isPersonal && existing.focusLanguage !== 'all' ? 30 : 90;
      const totalMinutes = elapsedSum > 0 ? Math.max(5, Math.round(elapsedSum / 60)) : fallbackMin;

      if (isPersonal && existing.ownerProfileId) {
        const ownerName = existing.ownerProfile?.name ?? 'Ученик';
        const langDesc = LANG_NAMES_RU[existing.focusLanguage] ?? 'все 3 языка';
        summary = `Персональный урок (${ownerName} · ${langDesc}), неделя ${existing.weekNumber}, занятие ${existing.sessionIndex}/3. Результат: ${familyScore}/100. Время: ${totalMinutes} мин.`;
      } else {
        summary = `Неделя ${existing.weekNumber}, занятие ${existing.sessionIndex}/3. Семейный результат: ${familyScore}/100. Продолжительность: ${totalMinutes} мин.`;
      }

      // Award attendance & update ONLY the relevant participant(s)
      const targetStats = isPersonal
        ? stats.filter((s) => s.profileId === existing.ownerProfileId)
        : stats;

      for (const s of targetStats) {
        const attendancePoints = 30;
        await prisma.sessionParticipantStat.update({
          where: { id: s.id },
          data: {
            pointsEarned: { increment: attendancePoints },
            feedbackRu: isPersonal
              ? `Персональный урок недели ${existing.weekNumber} выполнен с учётом уровня (${s.turnsCount} реплик).`
              : `Участник активно работал в совместном уроке недели ${existing.weekNumber} (${s.turnsCount} реплик).`,
          },
        });

        await prisma.profile.update({
          where: { id: s.profileId },
          data: {
            points: { increment: attendancePoints },
            streakCount: { increment: 1 },
            totalMinutes: { increment: totalMinutes },
          },
        });
      }

      // Add week's expressions to participant UserVocab (filtered by focusLanguage in single-lang personal mode)
      const weekRow = await prisma.curriculumWeek.findUnique({ where: { weekNumber: existing.weekNumber } });
      if (weekRow) {
        let weekWords = await prisma.vocabWord.findMany({ where: { weekNumber: existing.weekNumber } });
        if (weekWords.length === 0) {
          const langs: Array<['en' | 'th' | 'zh', LanguageWeekData]> = [
            ['en', JSON.parse(weekRow.enData) as LanguageWeekData],
            ['th', JSON.parse(weekRow.thData) as LanguageWeekData],
            ['zh', JSON.parse(weekRow.zhData) as LanguageWeekData],
          ];
          for (const [lang, lData] of langs) {
            for (const expr of lData.expressions) {
              await prisma.vocabWord.create({
                data: {
                  language: lang,
                  weekNumber: existing.weekNumber,
                  original: expr.original,
                  translationRu: expr.translationRu,
                  transcription: expr.transcription,
                  toneInfo: expr.toneInfo ?? null,
                  exampleSentence: expr.exampleSentence,
                  exampleTranslationRu: expr.exampleTranslationRu,
                  dialogueExample: expr.dialogueExample ?? null,
                  category: expr.category ?? 'general',
                  difficulty: existing.weekNumber <= 24 ? 1 : existing.weekNumber <= 60 ? 2 : 3,
                },
              });
            }
          }
          weekWords = await prisma.vocabWord.findMany({ where: { weekNumber: existing.weekNumber } });
        }

        const relevantWords =
          isPersonal && existing.focusLanguage !== 'all'
            ? weekWords.filter((w) => w.language === existing.focusLanguage)
            : weekWords;

        const targetProfileIds =
          isPersonal && existing.ownerProfileId
            ? [existing.ownerProfileId]
            : (await prisma.profile.findMany({ select: { id: true } })).map((p) => p.id);

        for (const pid of targetProfileIds) {
          for (const w of relevantWords) {
            await prisma.userVocab.upsert({
              where: { profileId_wordId: { profileId: pid, wordId: w.id } },
              update: {},
              create: {
                profileId: pid,
                wordId: w.id,
                status: 'learning',
                easeFactor: 2.5,
                intervalDays: 1,
                repetitions: 1,
                nextReviewAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
              },
            });
          }
        }
      }

      // Unlock achievements & advance week
      const usedLangs = new Set(existing.turns.map((t) => t.language));

      if (isPersonal && existing.ownerProfileId) {
        const ownerId = existing.ownerProfileId;
        if (usedLangs.has('en') && usedLangs.has('th') && usedLangs.has('zh')) {
          const marathon = await unlockAchievementForProfile(ownerId, 'three_languages_one_day');
          if (marathon) unlockedAchievements.push(marathon.titleRu);
        }

        const ownerStat = targetStats[0];
        if (ownerStat && ownerStat.turnsCount >= 1) {
          const conf = await unlockAchievementForProfile(ownerId, 'gentle_confidence');
          if (conf) unlockedAchievements.push(conf.titleRu);
        }

        const completedThisWeekPersonal = await prisma.lessonSession.count({
          where: {
            mode: 'personal',
            ownerProfileId: ownerId,
            weekNumber: existing.weekNumber,
            status: 'completed',
          },
        });
        if (completedThisWeekPersonal + 1 >= 3) {
          const ownerProfile = await prisma.profile.findUnique({ where: { id: ownerId } });
          if (ownerProfile && ownerProfile.currentWeek === existing.weekNumber && ownerProfile.currentWeek < 104) {
            await prisma.profile.update({
              where: { id: ownerId },
              data: { currentWeek: existing.weekNumber + 1 },
            });
          }
        }
      } else {
        const firstAch = await unlockAchievementForFamily('first_joint_lesson');
        if (firstAch.length > 0) unlockedAchievements.push(firstAch[0].titleRu);

        if (usedLangs.has('en') && usedLangs.has('th') && usedLangs.has('zh')) {
          const marathon = await unlockAchievementForFamily('three_languages_one_day');
          if (marathon.length > 0) unlockedAchievements.push(marathon[0].titleRu);
        }

        const completedThisWeek = await prisma.lessonSession.count({
          where: { weekNumber: existing.weekNumber, status: 'completed', mode: 'family' },
        });
        if (completedThisWeek + 1 >= 3) {
          const trio = await unlockAchievementForFamily('weekly_trio');
          if (trio.length > 0) unlockedAchievements.push(trio[0].titleRu);
          const settings = await prisma.familySettings.findUnique({ where: { id: 'default' } });
          if (settings && settings.currentWeek === existing.weekNumber && settings.currentWeek < 104) {
            await prisma.familySettings.update({
              where: { id: 'default' },
              data: { currentWeek: existing.weekNumber + 1 },
            });
          }
        }

        for (const s of stats) {
          if (s.turnsCount >= 1) {
            const conf = await unlockAchievementForProfile(s.profileId, 'gentle_confidence');
            if (conf) unlockedAchievements.push(conf.titleRu);
          }
        }
      }
    }

    const updated = await prisma.lessonSession.update({
      where: { id },
      data: {
        ...parsed.data,
        ...(isPersonal && existing.ownerProfileId
          ? { activeSpeakerRole: existing.ownerProfileId }
          : {}),
        familyScore,
        summary,
        ...(isCompleting ? { completedAt: new Date() } : {}),
      },
      include: {
        ownerProfile: true,
        participantStats: { include: { profile: true } },
      },
    });

    return NextResponse.json({
      session: {
        ...updated,
        ownerProfile: updated.ownerProfile ? sanitizeProfile(updated.ownerProfile) : null,
        participantStats: updated.participantStats.map((ps) => ({
          ...ps,
          profile: sanitizeProfile(ps.profile),
        })),
      },
      unlockedAchievements,
    });
  } catch (err) {
    console.error('PATCH /api/sessions/[id] error:', err);
    return NextResponse.json({ error: 'Ошибка сохранения урока' }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const { id } = await context.params;
    await prisma.lessonSession.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/sessions/[id] error:', err);
    return NextResponse.json({ error: 'Не удалось удалить сессию' }, { status: 500 });
  }
}
