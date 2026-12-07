import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth, sanitizeProfile } from '@/lib/auth';
import { getMonthlyAiUsageSummary } from '@/lib/ai/pricing';
import { isGeminiConfigured } from '@/lib/ai/gemini';

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const [
      settings,
      profiles,
      activeFamilySession,
      activePersonalSessions,
      recentSessions,
      achievements,
      allAchievements,
      vocabCounts,
      mistakeCounts,
    ] = await Promise.all([
      prisma.familySettings.findUnique({ where: { id: 'default' } }),
      prisma.profile.findMany({
        include: {
          achievements: { include: { achievement: true } },
          _count: { select: { mistakes: { where: { resolved: false } } } },
        },
      }),
      prisma.lessonSession.findFirst({
        where: { mode: 'family', status: { in: ['in_progress', 'paused'] } },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.lessonSession.findMany({
        where: { mode: 'personal', status: { in: ['in_progress', 'paused'] } },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.lessonSession.findMany({
        where: { status: 'completed' },
        orderBy: { completedAt: 'desc' },
        take: 10,
        include: {
          ownerProfile: { select: { id: true, name: true, avatarEmoji: true } },
          participantStats: true,
        },
      }),
      prisma.profileAchievement.findMany({
        include: { achievement: true, profile: true },
        orderBy: { unlockedAt: 'desc' },
        take: 12,
      }),
      prisma.achievement.findMany(),
      prisma.userVocab.groupBy({
        by: ['profileId', 'status'],
        _count: { _all: true },
      }),
      prisma.mistakeRecord.findMany({
        where: { resolved: false },
        orderBy: { createdAt: 'desc' },
        take: 15,
        include: { profile: true },
      }),
    ]);

    const currentWeekNumber = settings?.currentWeek ?? 1;
    const currentWeek = await prisma.curriculumWeek.findUnique({
      where: { weekNumber: currentWeekNumber },
    });

    const completedInCurrentWeek = await prisma.lessonSession.count({
      where: { weekNumber: currentWeekNumber, status: 'completed', mode: 'family' },
    });

    const totalCompletedSessions = await prisma.lessonSession.count({
      where: { status: 'completed' },
    });

    const personalCompletedRows = await Promise.all(
      profiles.map(async (p) => ({
        profileId: p.id,
        count: await prisma.lessonSession.count({
          where: {
            mode: 'personal',
            ownerProfileId: p.id,
            weekNumber: p.currentWeek,
            status: 'completed',
          },
        }),
      }))
    );
    const personalCompletedMap = Object.fromEntries(
      personalCompletedRows.map((r) => [r.profileId, r.count])
    );

    const aiUsage = await getMonthlyAiUsageSummary(settings?.monthlyBudgetUsd ?? 5.0);

    const vocabStatsByProfile: Record<string, { total: number; mastered: number; learning: number }> = {};
    for (const p of profiles) {
      vocabStatsByProfile[p.id] = { total: 0, mastered: 0, learning: 0 };
    }
    for (const row of vocabCounts) {
      const target = vocabStatsByProfile[row.profileId];
      if (!target) continue;
      target.total += row._count._all;
      if (row.status === 'mastered') target.mastered += row._count._all;
      if (row.status === 'learning' || row.status === 'review') target.learning += row._count._all;
    }

    const totalFamilyMinutes = profiles.reduce((acc, p) => acc + p.totalMinutes, 0);
    const totalFamilyHours = Number((totalFamilyMinutes / 3 / 60).toFixed(1));

    const enParsed = currentWeek ? JSON.parse(currentWeek.enData) : null;
    const thParsed = currentWeek ? JSON.parse(currentWeek.thData) : null;
    const zhParsed = currentWeek ? JSON.parse(currentWeek.zhData) : null;

    const pickSample = (
      parsed: {
        expressions?: Array<{
          original: string;
          transcription: string;
          translationRu: string;
          toneInfo?: string;
        }>;
      } | null
    ) => {
      const first = parsed?.expressions?.[0];
      if (!first) return null;
      return {
        original: first.original,
        transcription: first.transcription,
        translationRu: first.translationRu,
        toneInfo: first.toneInfo ?? null,
      };
    };

    return NextResponse.json({
      settings: settings
        ? {
            ...settings,
            pinHash: undefined,
            hasPin: Boolean(settings.pinHash),
            scheduleDays: JSON.parse(settings.scheduleDays),
          }
        : null,
      geminiConfigured: isGeminiConfigured(),
      aiUsage,
      profiles: profiles.map((p) => {
        const activePersonal =
          activePersonalSessions.find((s) => s.ownerProfileId === p.id) ?? null;
        return {
          ...sanitizeProfile(p),
          vocabStats: vocabStatsByProfile[p.id] ?? { total: 0, mastered: 0, learning: 0 },
          unresolvedMistakes: p._count.mistakes,
          activePersonalSession: activePersonal,
          personalCompletedInWeek: personalCompletedMap[p.id] ?? 0,
        };
      }),
      activeSession: activeFamilySession,
      currentWeek: currentWeek
        ? {
            weekNumber: currentWeek.weekNumber,
            moduleNumber: currentWeek.moduleNumber,
            moduleTitle: currentWeek.moduleTitle,
            title: currentWeek.title,
            isCheckpoint: currentWeek.isCheckpoint,
            enTopic: enParsed.topic,
            thTopic: thParsed.topic,
            zhTopic: zhParsed.topic,
            enSample: pickSample(enParsed),
            thSample: pickSample(thParsed),
            zhSample: pickSample(zhParsed),
          }
        : null,
      completedInCurrentWeek,
      totalCompletedSessions,
      totalFamilyHours,
      targetTotalHours: 468,
      recentSessions,
      recentAchievements: achievements.map((a) => ({
        ...a,
        profile: sanitizeProfile(a.profile),
      })),
      allAchievementsCount: allAchievements.length,
      weakSpots: mistakeCounts.map((m) => ({
        ...m,
        profile: sanitizeProfile(m.profile),
      })),
    });
  } catch (err) {
    console.error('GET /api/dashboard error:', err);
    return NextResponse.json({ error: 'Ошибка загрузки главной панели' }, { status: 500 });
  }
}
