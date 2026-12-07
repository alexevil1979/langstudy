import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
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

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const session = await prisma.lessonSession.findUnique({
      where: { id },
      include: {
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
      session,
      profiles,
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
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Некорректные данные обновления урока' }, { status: 400 });
    }

    const existing = await prisma.lessonSession.findUnique({
      where: { id },
      include: { participantStats: true, turns: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Сессия не найдена' }, { status: 404 });
    }

    const isCompleting = parsed.data.status === 'completed' && existing.status !== 'completed';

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
        return vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 80;
      });
      familyScore =
        avgTurnScores.length > 0
          ? Math.round(avgTurnScores.reduce((a, b) => a + b, 0) / avgTurnScores.length)
          : 82;

      const totalMinutes = Math.max(10, Math.round((elapsedEn + elapsedTh + elapsedZh) / 60) || 90);
      summary = `Неделя ${existing.weekNumber}, занятие ${existing.sessionIndex}/3. Семейный результат: ${familyScore}/100. Продолжительность: ${totalMinutes} мин.`;

      // Award attendance & update profile totals + add week expressions to personal dictionaries
      for (const s of stats) {
        const attendancePoints = 30;
        await prisma.sessionParticipantStat.update({
          where: { id: s.id },
          data: {
            pointsEarned: { increment: attendancePoints },
            feedbackRu: `Участник активно работал в совместном уроке недели ${existing.weekNumber} (${s.turnsCount} реплик).`,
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

      // Add week's expressions to each profile's UserVocab if not present yet (or ensure Week words exist)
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

        const profiles = await prisma.profile.findMany({ select: { id: true } });
        for (const p of profiles) {
          for (const w of weekWords) {
            await prisma.userVocab.upsert({
              where: { profileId_wordId: { profileId: p.id, wordId: w.id } },
              update: {},
              create: {
                profileId: p.id,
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

      // Unlock achievements
      const firstAch = await unlockAchievementForFamily('first_joint_lesson');
      if (firstAch.length > 0) unlockedAchievements.push(firstAch[0].titleRu);

      const usedLangs = new Set(existing.turns.map((t) => t.language));
      if (usedLangs.has('en') && usedLangs.has('th') && usedLangs.has('zh')) {
        const marathon = await unlockAchievementForFamily('three_languages_one_day');
        if (marathon.length > 0) unlockedAchievements.push(marathon[0].titleRu);
      }

      const completedThisWeek = await prisma.lessonSession.count({
        where: { weekNumber: existing.weekNumber, status: 'completed' },
      });
      if (completedThisWeek + 1 >= 3) {
        const trio = await unlockAchievementForFamily('weekly_trio');
        if (trio.length > 0) unlockedAchievements.push(trio[0].titleRu);
        // Advance currentWeek if we finished 3 sessions on currentWeek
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

    const updated = await prisma.lessonSession.update({
      where: { id },
      data: {
        ...parsed.data,
        familyScore,
        summary,
        ...(isCompleting ? { completedAt: new Date() } : {}),
      },
      include: {
        participantStats: { include: { profile: true } },
      },
    });

    return NextResponse.json({
      session: updated,
      unlockedAchievements,
    });
  } catch (err) {
    console.error('PATCH /api/sessions/[id] error:', err);
    return NextResponse.json({ error: 'Ошибка сохранения урока' }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    await prisma.lessonSession.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/sessions/[id] error:', err);
    return NextResponse.json({ error: 'Не удалось удалить сессию' }, { status: 500 });
  }
}
