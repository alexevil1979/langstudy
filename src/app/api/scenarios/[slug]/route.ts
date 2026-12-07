import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { generateTutorTurn } from '@/lib/ai/gemini';
import { unlockAchievementForFamily, unlockAchievementForProfile } from '@/lib/achievements';
import { LanguageCode, LanguageWeekData, ParticipantTasks, ProfileRole, ScenarioStarterPhrase } from '@/data/types';

const scenarioTurnSchema = z.object({
  language: z.enum(['en', 'th', 'zh']),
  speakerRole: z.enum(['mother', 'son', 'father']),
  userInput: z.string().min(1).max(1200),
  activeTwist: z.string().max(400),
  turnIndex: z.number().int().min(0).default(0),
});

export async function GET(req: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const { slug } = await context.params;
    const s = await prisma.scenario.findUnique({ where: { slug } });
    if (!s) {
      return NextResponse.json({ error: 'Сценарий не найден' }, { status: 404 });
    }

    const twists = JSON.parse(s.twistsJson) as string[];
    const roles = JSON.parse(s.rolesJson) as ParticipantTasks;
    const starterPhrases = JSON.parse(s.starterPhrasesJson) as Record<LanguageCode, ScenarioStarterPhrase[]>;

    const randomize = req.nextUrl.searchParams.get('randomize') === 'true';
    const selectedTwist = twists[Math.floor(Math.random() * twists.length)] ?? twists[0];

    // If randomize=true, optionally rotate role focus slightly while keeping mother supportive
    const roleVariants: ParticipantTasks = randomize
      ? {
          mother: roles.mother,
          son: roles.son,
          father: roles.father,
        }
      : roles;

    return NextResponse.json({
      scenario: {
        ...s,
        roles: roleVariants,
        twists,
        starterPhrases,
        selectedTwist,
      },
    });
  } catch (err) {
    console.error('GET /api/scenarios/[slug] error:', err);
    return NextResponse.json({ error: 'Ошибка загрузки сценария' }, { status: 500 });
  }
}

export async function POST(req: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const { slug } = await context.params;
    const body = await req.json();
    const parsed = scenarioTurnSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Некорректные данные диалога в сценарии' }, { status: 400 });
    }

    const s = await prisma.scenario.findUnique({ where: { slug } });
    if (!s) {
      return NextResponse.json({ error: 'Сценарий не найден' }, { status: 404 });
    }

    const [settings, profiles] = await Promise.all([
      prisma.familySettings.findUnique({ where: { id: 'default' } }),
      prisma.profile.findMany(),
    ]);

    const roles = JSON.parse(s.rolesJson) as ParticipantTasks;
    const twists = JSON.parse(s.twistsJson) as string[];
    const starterPhrases = JSON.parse(s.starterPhrasesJson) as Record<LanguageCode, ScenarioStarterPhrase[]>;
    const phrases = starterPhrases[parsed.data.language];

    const syntheticLangData: LanguageWeekData = {
      topic: `${s.titleRu} — ${parsed.data.activeTwist}`,
      objectives: [s.descriptionRu],
      grammarOrPhoneticsNoteRu: s.settingRu,
      expressions: phrases.map((p) => ({
        original: p.original,
        transcription: p.transcription,
        toneInfo: p.toneInfo,
        translationRu: p.translationRu,
        exampleSentence: p.original,
        exampleTranslationRu: p.translationRu,
      })),
      dialogue: [],
      audioScript: phrases.map((p) => p.original).join(' '),
      tasks: roles,
      optionalReview: '',
      masteryCriteria: [],
    };

    const reply = await generateTutorTurn({
      action: 'respond',
      language: parsed.data.language as LanguageCode,
      stage: 3,
      speakerRole: parsed.data.speakerRole as ProfileRole,
      userInput: parsed.data.userInput,
      weekNumber: settings?.currentWeek ?? 1,
      weekTitle: s.titleRu,
      langData: syntheticLangData,
      jointScenario: {
        title: s.titleRu,
        settingRu: `${s.settingRu} Деталь ситуации: ${parsed.data.activeTwist}`,
        aiRoleRu: s.aiRoleRu,
        roles,
        twists,
        familyQuiz: [],
      },
      turnCount: parsed.data.turnIndex,
      aiModel: settings?.aiModel ?? 'gemini-3.5-flash-lite',
      economyMode: settings?.economyMode ?? false,
      aiDifficulty: settings?.aiDifficulty ?? 'adaptive',
      recentMistakesRu: [],
      learnedVocabCount: 15,
      recentSessionSummaries: [],
      profilesSummary: profiles.map((p) => `${p.name}: EN=${p.levelEn}, TH=${p.levelTh}, ZH=${p.levelZh}`).join('; '),
    });

    await prisma.profile.update({
      where: { id: parsed.data.speakerRole },
      data: { points: { increment: reply.isError ? 5 : 15 } },
    });

    await unlockAchievementForProfile(parsed.data.speakerRole, 'scenario_master');
    if (parsed.data.turnIndex >= 2) {
      await unlockAchievementForFamily('roleplay_team');
    }

    return NextResponse.json({ reply });
  } catch (err) {
    console.error('POST /api/scenarios/[slug] error:', err);
    return NextResponse.json({ error: 'Ошибка обработки реплики в сценарии' }, { status: 500 });
  }
}
