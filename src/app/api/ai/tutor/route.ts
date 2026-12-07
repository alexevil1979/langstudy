import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { generateTutorTurn } from '@/lib/ai/gemini';
import { JointScenarioData, LanguageCode, LanguageWeekData, ProfileRole } from '@/data/types';

const tutorRequestSchema = z.object({
  sessionId: z.string().min(1),
  action: z.enum(['greet', 'respond', 'hint', 'swap_roles', 'twist', 'quiz', 'next_speaker']),
  language: z.enum(['en', 'th', 'zh']),
  stage: z.number().int().min(1).max(4).default(3),
  speakerRole: z.enum(['mother', 'son', 'father']),
  userInput: z.string().max(1500).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = tutorRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Некорректный запрос к AI-преподавателю' }, { status: 400 });
    }

    const { sessionId, action, language, stage, speakerRole, userInput } = parsed.data;

    const session = await prisma.lessonSession.findUnique({
      where: { id: sessionId },
      include: { turns: true },
    });
    if (!session) {
      return NextResponse.json({ error: 'Сессия урока не найдена' }, { status: 404 });
    }

    const [weekRow, settings, profiles, recentMistakes, learnedCount, recentSessions] =
      await Promise.all([
        prisma.curriculumWeek.findUnique({ where: { weekNumber: session.weekNumber } }),
        prisma.familySettings.findUnique({ where: { id: 'default' } }),
        prisma.profile.findMany(),
        prisma.mistakeRecord.findMany({
          where: { profileId: speakerRole, language, resolved: false },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
        prisma.userVocab.count({
          where: { profileId: speakerRole, status: { in: ['learning', 'review', 'mastered'] } },
        }),
        prisma.lessonSession.findMany({
          where: { status: 'completed' },
          orderBy: { completedAt: 'desc' },
          take: 3,
        }),
      ]);

    if (!weekRow) {
      return NextResponse.json({ error: 'Материалы недели не найдены' }, { status: 404 });
    }

    const langData = JSON.parse(
      language === 'en' ? weekRow.enData : language === 'th' ? weekRow.thData : weekRow.zhData
    ) as LanguageWeekData;
    const jointScenario = JSON.parse(weekRow.jointScenario) as JointScenarioData;

    // Persist participant turn if user sent text/voice transcript
    let userTurn = null;
    if (action === 'respond' && userInput && userInput.trim().length > 0) {
      userTurn = await prisma.lessonTurn.create({
        data: {
          sessionId,
          language,
          stage,
          sender: 'participant',
          profileId: speakerRole,
          targetText: userInput.trim(),
        },
        include: { profile: true },
      });
    }

    const langTurnCount = session.turns.filter((t) => t.language === language).length;

    const aiReply = await generateTutorTurn({
      action,
      language: language as LanguageCode,
      stage,
      speakerRole: speakerRole as ProfileRole,
      userInput,
      weekNumber: session.weekNumber,
      weekTitle: weekRow.title,
      langData,
      jointScenario,
      turnCount: langTurnCount,
      mistakeCount: recentMistakes.length,
      aiModel: settings?.aiModel ?? 'gemini-3.5-flash-lite',
      economyMode: settings?.economyMode ?? false,
      aiDifficulty: settings?.aiDifficulty ?? 'adaptive',
      recentMistakesRu: recentMistakes.map((m) => `${m.expectedPhrase} (${m.explanationRu})`),
      learnedVocabCount: learnedCount,
      recentSessionSummaries: recentSessions.map((s) => s.summary || `Неделя ${s.weekNumber}`),
      profilesSummary: profiles
        .map((p) => `${p.name} (${p.id}): EN=${p.levelEn}, TH=${p.levelTh}, ZH=${p.levelZh}; методика: ${p.pedagogicalNotes}`)
        .join('\n'),
    });

    const aiTurn = await prisma.lessonTurn.create({
      data: {
        sessionId,
        language,
        stage,
        sender: 'ai',
        profileId: null,
        targetText: aiReply.targetText,
        transcription: aiReply.transcription,
        russianText: aiReply.russianText,
        isError: aiReply.isError,
        correctionData: aiReply.correctionData ? JSON.stringify(aiReply.correctionData) : null,
        score: aiReply.score,
      },
      include: { profile: true },
    });

    // If participant responded, log mistake if needed & update scores + points
    if (action === 'respond' && userInput) {
      if (aiReply.isError && aiReply.correctionData) {
        await prisma.mistakeRecord.create({
          data: {
            profileId: speakerRole,
            language,
            category: language === 'en' ? 'grammar' : 'tone',
            originalInput: userInput.trim(),
            expectedPhrase: aiReply.correctionData.correctPhrase,
            explanationRu: aiReply.correctionData.explanationRu,
          },
        });
      }

      const pointsEarned = aiReply.isError ? 5 : 15;
      const scoreField = language === 'en' ? 'scoreEn' : language === 'th' ? 'scoreTh' : 'scoreZh';

      await prisma.sessionParticipantStat.upsert({
        where: { sessionId_profileId: { sessionId, profileId: speakerRole } },
        update: {
          turnsCount: { increment: 1 },
          pointsEarned: { increment: pointsEarned },
          [scoreField]: aiReply.score,
        },
        create: {
          sessionId,
          profileId: speakerRole,
          turnsCount: 1,
          pointsEarned,
          [scoreField]: aiReply.score,
        },
      });

      await prisma.profile.update({
        where: { id: speakerRole },
        data: { points: { increment: pointsEarned } },
      });
    }

    // Update session active speaker & language
    await prisma.lessonSession.update({
      where: { id: sessionId },
      data: {
        currentLang: language,
        currentStage: stage,
        activeSpeakerRole: aiReply.nextSpeakerRole,
      },
    });

    return NextResponse.json({
      userTurn,
      aiTurn,
      aiReply,
      nextSpeakerRole: aiReply.nextSpeakerRole,
    });
  } catch (err) {
    console.error('POST /api/ai/tutor error:', err);
    return NextResponse.json({ error: 'Ошибка AI-преподавателя' }, { status: 500 });
  }
}
