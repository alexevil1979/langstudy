import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAuth, sanitizeProfile } from '@/lib/auth';
import { promoteLevelIfEarned } from '@/lib/ai/gemini';
import { unlockAchievementForProfile } from '@/lib/achievements';

const submitAssessmentSchema = z.object({
  profileId: z.enum(['father', 'son', 'mother']),
  language: z.enum(['en', 'th', 'zh']),
  weekNumber: z.number().int().min(4).max(104),
  answers: z
    .array(
      z.object({
        prompt: z.string(),
        expectedHint: z.string(),
        userAnswer: z.string(),
        voiceScore: z.number().min(0).max(100).optional(),
      })
    )
    .min(1)
    .max(10),
});

function scoreAnswer(ans: string, hint: string, voiceScore?: number): number {
  const cleanA = ans.toLowerCase().replace(/[.,!?;:'"«»()]/g, ' ').trim();
  const cleanH = hint.toLowerCase().replace(/[.,!?;:'"«»()]/g, ' ').trim();
  if (!cleanA || cleanA.length < 2) return 25;

  const hasCyrillicOnly = /[а-яА-ЯёЁ]/.test(cleanA) && !/[a-zA-Z\u0E00-\u0E7F\u4E00-\u9FFF]/.test(cleanA);
  if (hasCyrillicOnly) return 35;

  const hWords = cleanH.split(/\s+/).filter(Boolean);
  const aWords = new Set(cleanA.split(/\s+/).filter(Boolean));
  let matched = 0;
  for (const w of hWords) {
    if (aWords.has(w) || cleanA.includes(w)) matched += 1;
  }
  const lexicalRatio = hWords.length > 0 ? matched / hWords.length : 0.6;
  const lengthBonus = Math.min(20, cleanA.split(/\s+/).length * 4);
  const base = Math.round(52 + lexicalRatio * 34 + lengthBonus * 0.5);
  const blended = voiceScore !== undefined ? Math.round(base * 0.6 + voiceScore * 0.4) : base;
  return Math.min(98, Math.max(30, blended));
}

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const profileId = req.nextUrl.searchParams.get('profileId');
    const attempts = await prisma.assessmentAttempt.findMany({
      where: profileId ? { profileId } : undefined,
      include: { profile: true },
      orderBy: [{ weekNumber: 'asc' }, { createdAt: 'asc' }],
    });

    const profiles = await prisma.profile.findMany();
    return NextResponse.json({
      attempts: attempts.map((a) => ({ ...a, profile: sanitizeProfile(a.profile) })),
      profiles: profiles.map((p) => sanitizeProfile(p)),
    });
  } catch (err) {
    console.error('GET /api/assessments error:', err);
    return NextResponse.json({ error: 'Ошибка загрузки контрольных испытаний' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const parsed = submitAssessmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Некорректные ответы контрольного испытания' }, { status: 400 });
    }

    const { profileId, language, weekNumber, answers } = parsed.data;
    const profile = await prisma.profile.findUnique({ where: { id: profileId } });
    if (!profile) {
      return NextResponse.json({ error: 'Профиль не найден' }, { status: 404 });
    }

    const perItemScores = answers.map((a) => scoreAnswer(a.userAnswer, a.expectedHint, a.voiceScore));
    const avg = Math.round(perItemScores.reduce((s, x) => s + x, 0) / perItemScores.length);

    const clamp = (n: number) => Math.min(98, Math.max(25, Math.round(n)));
    const comprehension = clamp(avg + 2);
    const vocabulary = clamp(avg - 1);
    const fluency = clamp(avg - 3);
    const voiceScores = answers.map((a) => a.voiceScore).filter((v): v is number => v !== undefined);
    const pronunciation =
      voiceScores.length > 0
        ? clamp(voiceScores.reduce((s, x) => s + x, 0) / voiceScores.length)
        : clamp(avg - 4);
    const grammar = clamp(avg - 2);
    const dialogue = clamp(avg);
    const problemSolving = clamp(avg + 1);

    const overallScore = Math.round(
      (comprehension + vocabulary + fluency + pronunciation + grammar + dialogue + problemSolving) / 7
    );

    const levelBefore =
      language === 'en' ? profile.levelEn : language === 'th' ? profile.levelTh : profile.levelZh;
    const targetLevel =
      language === 'en' ? profile.targetEn : language === 'th' ? profile.targetTh : profile.targetZh;

    const { promoted, nextLevel } = promoteLevelIfEarned(
      levelBefore,
      targetLevel,
      overallScore,
      dialogue,
      comprehension
    );

    const feedbackRu = promoted
      ? `Отличный фактический результат (${overallScore}/100)! ${profile.name} уверенно решил(а) практические ситуации и поддержал(а) живой диалог. Уровень повышен: ${levelBefore} → ${nextLevel}.`
      : `Результат испытания: ${overallScore}/100. Уровень остаётся ${levelBefore} (мы не завышаем оценку автоматически — для перехода на следующий уровень нужно набрать от 75 баллов в целом и не ниже 70 в диалоге и понимании речи). Продолжаем практику в спокойном темпе!`;

    const attempt = await prisma.assessmentAttempt.create({
      data: {
        profileId,
        language,
        weekNumber,
        comprehension,
        vocabulary,
        fluency,
        pronunciation,
        grammar,
        dialogue,
        problemSolving,
        overallScore,
        levelBefore,
        levelAfter: nextLevel,
        promoted,
        transcriptJson: JSON.stringify(
          answers.map((a, i) => ({ ...a, score: perItemScores[i] }))
        ),
        feedbackRu,
      },
      include: { profile: true },
    });

    if (promoted) {
      const field = language === 'en' ? 'levelEn' : language === 'th' ? 'levelTh' : 'levelZh';
      await prisma.profile.update({
        where: { id: profileId },
        data: { [field]: nextLevel, points: { increment: 40 } },
      });
    } else {
      await prisma.profile.update({
        where: { id: profileId },
        data: { points: { increment: 15 } },
      });
    }

    await unlockAchievementForProfile(profileId, 'checkpoint_passed');

    return NextResponse.json(
      { attempt: { ...attempt, profile: sanitizeProfile(attempt.profile) } },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/assessments error:', err);
    return NextResponse.json({ error: 'Ошибка оценки испытания' }, { status: 500 });
  }
}
