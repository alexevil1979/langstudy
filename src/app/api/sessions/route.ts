import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { generateTutorTurn } from '@/lib/ai/gemini';
import { JointScenarioData, LanguageWeekData } from '@/data/types';

const createSessionSchema = z.object({
  weekNumber: z.number().int().min(1).max(104).optional(),
  sessionIndex: z.number().int().min(1).max(3).optional(),
  resumeExisting: z.boolean().optional(),
});

export async function GET() {
  try {
    const sessions = await prisma.lessonSession.findMany({
      orderBy: { updatedAt: 'desc' },
      take: 30,
      include: {
        participantStats: { include: { profile: true } },
        _count: { select: { turns: true } },
      },
    });
    return NextResponse.json({ sessions });
  } catch (err) {
    console.error('GET /api/sessions error:', err);
    return NextResponse.json({ error: 'Не удалось загрузить историю занятий' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = createSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Некорректные параметры урока' }, { status: 400 });
    }

    if (parsed.data.resumeExisting) {
      const existing = await prisma.lessonSession.findFirst({
        where: { status: { in: ['in_progress', 'paused'] } },
        orderBy: { updatedAt: 'desc' },
      });
      if (existing) {
        return NextResponse.json({ session: existing, resumed: true });
      }
    }

    const settings = await prisma.familySettings.findUnique({ where: { id: 'default' } });
    const weekNumber = parsed.data.weekNumber ?? settings?.currentWeek ?? 1;

    const completedInWeek = await prisma.lessonSession.count({
      where: { weekNumber, status: 'completed' },
    });
    const sessionIndex = parsed.data.sessionIndex ?? Math.min(3, completedInWeek + 1);

    const weekRow = await prisma.curriculumWeek.findUnique({ where: { weekNumber } });
    if (!weekRow) {
      return NextResponse.json({ error: 'Неделя программы не найдена' }, { status: 404 });
    }

    const profiles = await prisma.profile.findMany();
    const jointScenario = JSON.parse(weekRow.jointScenario) as JointScenarioData;
    const enData = JSON.parse(weekRow.enData) as LanguageWeekData;
    const twist = jointScenario.twists[0] ?? 'Собеседник просит уточнить детали вежливой фразой.';

    const session = await prisma.lessonSession.create({
      data: {
        weekNumber,
        sessionIndex,
        status: 'in_progress',
        currentLang: 'en',
        currentStage: 1,
        activeSpeakerRole: 'mother',
        scenarioTwist: twist,
        participantStats: {
          create: profiles.map((p) => ({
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

    // Generate welcoming opening turn from AI Tutor for all 3 family members
    const greeting = await generateTutorTurn({
      action: 'greet',
      language: 'en',
      stage: 1,
      speakerRole: 'mother',
      weekNumber,
      weekTitle: weekRow.title,
      langData: enData,
      jointScenario,
      turnCount: 0,
      aiModel: settings?.aiModel ?? 'gemini-2.5-flash',
      economyMode: settings?.economyMode ?? false,
      aiDifficulty: settings?.aiDifficulty ?? 'adaptive',
      recentMistakesRu: [],
      learnedVocabCount: 0,
      recentSessionSummaries: [],
      profilesSummary: profiles.map((p) => `${p.name}: EN=${p.levelEn}, TH=${p.levelTh}, ZH=${p.levelZh}`).join('; '),
    });

    await prisma.lessonTurn.create({
      data: {
        sessionId: session.id,
        language: 'en',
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
    return NextResponse.json({ error: 'Не удалось создать совместное занятие' }, { status: 500 });
  }
}
