import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAuth, sanitizeProfile } from '@/lib/auth';
import { generateTutorTurn } from '@/lib/ai/gemini';
import { JointScenarioData, LanguageCode, LanguageWeekData, ProfileRole } from '@/data/types';

const createSessionSchema = z.object({
  mode: z.enum(['personal', 'family']).optional(),
  ownerProfileId: z.enum(['mother', 'son', 'father']).optional(),
  focusLanguage: z.enum(['all', 'en', 'th', 'zh']).optional(),
  weekNumber: z.number().int().min(1).max(104).optional(),
  sessionIndex: z.number().int().min(1).max(3).optional(),
  resumeExisting: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const profileId = req.nextUrl.searchParams.get('profileId');
    const mode = req.nextUrl.searchParams.get('mode');

    const where: Record<string, unknown> = {};
    if (mode === 'personal' || mode === 'family') where.mode = mode;
    if (profileId === 'mother' || profileId === 'son' || profileId === 'father') {
      where.ownerProfileId = profileId;
    }

    const sessions = await prisma.lessonSession.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: 40,
      include: {
        ownerProfile: { select: { id: true, name: true, avatarEmoji: true } },
        participantStats: { include: { profile: true } },
        _count: { select: { turns: true } },
      },
    });
    return NextResponse.json({
      sessions: sessions.map((s) => ({
        ...s,
        participantStats: s.participantStats.map((ps) => ({
          ...ps,
          profile: sanitizeProfile(ps.profile),
        })),
      })),
    });
  } catch (err) {
    console.error('GET /api/sessions error:', err);
    return NextResponse.json({ error: 'Не удалось загрузить историю занятий' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = createSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Некорректные параметры урока' }, { status: 400 });
    }

    const mode = parsed.data.mode ?? (parsed.data.ownerProfileId ? 'personal' : 'family');
    const ownerProfileId = parsed.data.ownerProfileId;

    if (mode === 'personal' && !ownerProfileId) {
      return NextResponse.json(
        { error: 'Для персонального урока необходимо выбрать участника семьи' },
        { status: 400 }
      );
    }

    if (parsed.data.resumeExisting) {
      const existing = await prisma.lessonSession.findFirst({
        where: {
          mode,
          ...(mode === 'personal' ? { ownerProfileId } : {}),
          status: { in: ['in_progress', 'paused'] },
        },
        orderBy: { updatedAt: 'desc' },
      });
      if (existing) {
        return NextResponse.json({ session: existing, resumed: true });
      }
    }

    const [settings, profiles] = await Promise.all([
      prisma.familySettings.findUnique({ where: { id: 'default' } }),
      prisma.profile.findMany(),
    ]);

    const owner = ownerProfileId ? profiles.find((p) => p.id === ownerProfileId) : null;
    if (mode === 'personal' && !owner) {
      return NextResponse.json({ error: 'Профиль участника не найден' }, { status: 404 });
    }

    const weekNumber =
      parsed.data.weekNumber ??
      (mode === 'personal' ? owner?.currentWeek : settings?.currentWeek) ??
      settings?.currentWeek ??
      1;

    const completedInWeek = await prisma.lessonSession.count({
      where: {
        weekNumber,
        status: 'completed',
        mode,
        ...(mode === 'personal' && ownerProfileId ? { ownerProfileId } : {}),
      },
    });
    const sessionIndex = parsed.data.sessionIndex ?? Math.min(3, completedInWeek + 1);

    const weekRow = await prisma.curriculumWeek.findUnique({ where: { weekNumber } });
    if (!weekRow) {
      return NextResponse.json({ error: 'Неделя программы не найдена' }, { status: 404 });
    }

    const focusLanguage = parsed.data.focusLanguage ?? 'all';
    const initialLang: LanguageCode =
      focusLanguage === 'all' ? 'en' : (focusLanguage as LanguageCode);

    const jointScenario = JSON.parse(weekRow.jointScenario) as JointScenarioData;
    const langData = JSON.parse(
      initialLang === 'en' ? weekRow.enData : initialLang === 'th' ? weekRow.thData : weekRow.zhData
    ) as LanguageWeekData;
    const twist = jointScenario.twists[0] ?? 'Собеседник просит уточнить детали вежливой фразой.';

    const targetProfiles = mode === 'personal' && owner ? [owner] : profiles;
    const initialSpeaker: ProfileRole =
      mode === 'personal' && owner ? (owner.id as ProfileRole) : 'mother';

    const session = await prisma.lessonSession.create({
      data: {
        mode,
        ownerProfileId: mode === 'personal' ? ownerProfileId : null,
        focusLanguage: mode === 'personal' ? focusLanguage : 'all',
        weekNumber,
        sessionIndex,
        status: 'in_progress',
        currentLang: initialLang,
        currentStage: 1,
        activeSpeakerRole: initialSpeaker,
        scenarioTwist: twist,
        participantStats: {
          create: targetProfiles.map((p) => ({
            profileId: p.id,
            scoreEn: 0,
            scoreTh: 0,
            scoreZh: 0,
            turnsCount: 0,
            pointsEarned: 0,
          })),
        },
      },
    });

    // Generate qualification-adapted opening turn
    const greeting = await generateTutorTurn({
      action: 'greet',
      language: initialLang,
      stage: 1,
      speakerRole: initialSpeaker,
      weekNumber,
      weekTitle: weekRow.title,
      langData,
      jointScenario,
      turnCount: 0,
      lessonMode: mode,
      participantProfile: owner
        ? {
            id: owner.id as ProfileRole,
            name: owner.name,
            bio: owner.bio,
            pedagogicalNotes: owner.pedagogicalNotes,
            speechRate: owner.speechRate,
            levelEn: owner.levelEn,
            targetEn: owner.targetEn,
            levelTh: owner.levelTh,
            targetTh: owner.targetTh,
            levelZh: owner.levelZh,
            targetZh: owner.targetZh,
          }
        : undefined,
      aiModel: settings?.aiModel ?? 'gemini-3.5-flash-lite',
      economyMode: settings?.economyMode ?? false,
      aiDifficulty: settings?.aiDifficulty ?? 'adaptive',
      recentMistakesRu: [],
      learnedVocabCount: 0,
      recentSessionSummaries: [],
      profilesSummary: targetProfiles
        .map((p) => `${p.name}: EN=${p.levelEn}, TH=${p.levelTh}, ZH=${p.levelZh}`)
        .join('; '),
    });

    await prisma.lessonTurn.create({
      data: {
        sessionId: session.id,
        language: initialLang,
        stage: 1,
        sender: 'ai',
        profileId: null,
        targetText: greeting.targetText,
        transcription: greeting.transcription,
        russianText: greeting.russianText,
        isError: false,
        score: greeting.score,
      },
    });

    return NextResponse.json({ session, resumed: false }, { status: 201 });
  } catch (err) {
    console.error('POST /api/sessions error:', err);
    return NextResponse.json({ error: 'Не удалось создать учебное занятие' }, { status: 500 });
  }
}
