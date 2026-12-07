import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashPassword, requireAdmin, requireAuth, sanitizeProfile } from '@/lib/auth';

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
  newPassword: z.string().min(6).max(64).optional(),
});

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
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
        ...sanitizeProfile(profile),
        vocabBreakdown,
      },
    });
  } catch (err) {
    console.error('GET /api/profiles/[id] error:', err);
    return NextResponse.json({ error: 'Ошибка загрузки профиля' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Некорректные данные профиля (пароль минимум 6 символов)' }, { status: 400 });
    }

    const { newPassword, ...rest } = parsed.data;
    const updated = await prisma.profile.update({
      where: { id },
      data: {
        ...rest,
        ...(newPassword ? { passwordHash: hashPassword(newPassword) } : {}),
      },
    });
    return NextResponse.json({ profile: sanitizeProfile(updated) });
  } catch (err) {
    console.error('PATCH /api/profiles/[id] error:', err);
    return NextResponse.json({ error: 'Не удалось обновить профиль' }, { status: 500 });
  }
}
