import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { calculateSm2 } from '@/lib/srs';
import { unlockAchievementForProfile } from '@/lib/achievements';

const reviewSchema = z.object({
  userVocabId: z.string().min(1),
  quality: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Некорректная оценка повторения' }, { status: 400 });
    }

    const current = await prisma.userVocab.findUnique({
      where: { id: parsed.data.userVocabId },
      include: { word: true },
    });
    if (!current) {
      return NextResponse.json({ error: 'Карточка слова не найдена' }, { status: 404 });
    }

    const sm2 = calculateSm2(
      {
        easeFactor: current.easeFactor,
        intervalDays: current.intervalDays,
        repetitions: current.repetitions,
        lapses: current.lapses,
      },
      parsed.data.quality
    );

    const updated = await prisma.userVocab.update({
      where: { id: current.id },
      data: {
        easeFactor: sm2.easeFactor,
        intervalDays: sm2.intervalDays,
        repetitions: sm2.repetitions,
        lapses: sm2.lapses,
        status: sm2.status,
        nextReviewAt: sm2.nextReviewAt,
        lastReviewedAt: new Date(),
      },
      include: { word: true },
    });

    await prisma.profile.update({
      where: { id: current.profileId },
      data: { points: { increment: parsed.data.quality >= 3 ? 5 : 2 } },
    });

    await unlockAchievementForProfile(current.profileId, 'srs_helper');

    if (current.word.language === 'zh') {
      const zhLearned = await prisma.userVocab.count({
        where: {
          profileId: current.profileId,
          status: { in: ['learning', 'review', 'mastered'] },
          word: { language: 'zh' },
        },
      });
      if (zhLearned >= 10) {
        await unlockAchievementForProfile(current.profileId, 'pinyin_pioneer_zh');
      }
    }

    const totalLearned = await prisma.userVocab.count({
      where: {
        profileId: current.profileId,
        status: { in: ['learning', 'review', 'mastered'] },
      },
    });
    if (totalLearned >= 50) {
      await unlockAchievementForProfile(current.profileId, 'vocab_50');
    }

    return NextResponse.json({ item: updated });
  } catch (err) {
    console.error('POST /api/vocab/review error:', err);
    return NextResponse.json({ error: 'Ошибка сохранения повторения' }, { status: 500 });
  }
}
