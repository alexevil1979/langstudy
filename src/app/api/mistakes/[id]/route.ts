import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { unlockAchievementForProfile } from '@/lib/achievements';

const patchMistakeSchema = z.object({
  resolved: z.boolean(),
});

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchMistakeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Некорректные данные' }, { status: 400 });
    }

    const updated = await prisma.mistakeRecord.update({
      where: { id },
      data: { resolved: parsed.data.resolved },
    });

    if (parsed.data.resolved) {
      const resolvedCount = await prisma.mistakeRecord.count({
        where: { profileId: updated.profileId, resolved: true },
      });
      if (resolvedCount >= 3) {
        await unlockAchievementForProfile(updated.profileId, 'mistake_conqueror');
      }
      await prisma.profile.update({
        where: { id: updated.profileId },
        data: { points: { increment: 10 } },
      });
    }

    return NextResponse.json({ mistake: updated });
  } catch (err) {
    console.error('PATCH /api/mistakes/[id] error:', err);
    return NextResponse.json({ error: 'Не удалось обновить ошибку' }, { status: 500 });
  }
}
