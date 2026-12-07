import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';

const updateProfileSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  bio: z.string().max(500).optional(),
  pedagogicalNotes: z.string().max(1000).optional(),
  speechRate: z.number().min(0.5).max(1.5).optional(),
  levelEn: z.string().min(1).max(20).optional(),
  targetEn: z.string().min(1).max(20).optional(),
  levelTh: z.string().min(1).max(20).optional(),
  targetTh: z.string().min(1).max(20).optional(),
  levelZh: z.string().min(1).max(20).optional(),
  targetZh: z.string().min(1).max(20).optional(),
});

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const profile = await prisma.profile.findUnique({
      where: { id },
      include: {
        achievements: {
          include: { achievement: true },
          orderBy: { unlockedAt: 'desc' },
        },
        mistakes: {
          orderBy: { createdAt: 'desc' },
          take: 50,
        },
        assessments: {
          orderBy: { createdAt: 'desc' },
        },
        sessionStats: {
          include: { session: true },
          orderBy: { session: { startedAt: 'desc' } },
          take: 20,
        },
        vocabs: {
          include: { word: true },
        },
      },
    });

    if (!profile) {
      return NextResponse.json({ error: 'Профиль не найден' }, { status: 404 });
    }

    const vocabBreakdown = {
      en: { total: 0, mastered: 0, learning: 0 },
      th: { total: 0, mastered: 0, learning: 0 },
      zh: { total: 0, mastered: 0, learning: 0 },
    };

    for (const v of profile.vocabs) {
      const lang = v.word.language as 'en' | 'th' | 'zh';
      if (!vocabBreakdown[lang]) continue;
      vocabBreakdown[lang].total += 1;
      if (v.status === 'mastered') vocabBreakdown[lang].mastered += 1;
      if (v.status === 'learning' || v.status === 'review') vocabBreakdown[lang].learning += 1;
    }

    return NextResponse.json({
      profile: {
        ...profile,
        vocabBreakdown,
      },
    });
  } catch (err) {
    console.error('GET /api/profiles/[id] error:', err);
    return NextResponse.json({ error: 'Ошибка загрузки профиля' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Некорректные данные профиля' }, { status: 400 });
    }

    const updated = await prisma.profile.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json({ profile: updated });
  } catch (err) {
    console.error('PATCH /api/profiles/[id] error:', err);
    return NextResponse.json({ error: 'Не удалось обновить профиль' }, { status: 500 });
  }
}
