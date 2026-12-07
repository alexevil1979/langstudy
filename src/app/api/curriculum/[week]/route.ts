import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdmin, requireAuth } from '@/lib/auth';

const patchWeekSchema = z.object({
  title: z.string().min(2).max(200).optional(),
  enData: z.record(z.unknown()).optional(),
  thData: z.record(z.unknown()).optional(),
  zhData: z.record(z.unknown()).optional(),
  jointScenario: z.record(z.unknown()).optional(),
});

export async function GET(_req: NextRequest, context: { params: Promise<{ week: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const { week } = await context.params;
    const weekNumber = Number(week);
    if (!Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > 104) {
      return NextResponse.json({ error: 'Номер недели должен быть от 1 до 104' }, { status: 400 });
    }

    const row = await prisma.curriculumWeek.findUnique({ where: { weekNumber } });
    if (!row) {
      return NextResponse.json({ error: 'Неделя не найдена' }, { status: 404 });
    }

    return NextResponse.json({
      week: {
        weekNumber: row.weekNumber,
        moduleNumber: row.moduleNumber,
        moduleTitle: row.moduleTitle,
        title: row.title,
        isDetailed: row.isDetailed,
        isCheckpoint: row.isCheckpoint,
        enData: JSON.parse(row.enData),
        thData: JSON.parse(row.thData),
        zhData: JSON.parse(row.zhData),
        jointScenario: JSON.parse(row.jointScenario),
      },
    });
  } catch (err) {
    console.error('GET /api/curriculum/[week] error:', err);
    return NextResponse.json({ error: 'Ошибка загрузки недели' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ week: string }> }) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  try {
    const { week } = await context.params;
    const weekNumber = Number(week);
    const body = await req.json();
    const parsed = patchWeekSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Некорректные данные недели' }, { status: 400 });
    }

    const updated = await prisma.curriculumWeek.update({
      where: { weekNumber },
      data: {
        ...(parsed.data.title ? { title: parsed.data.title } : {}),
        ...(parsed.data.enData ? { enData: JSON.stringify(parsed.data.enData) } : {}),
        ...(parsed.data.thData ? { thData: JSON.stringify(parsed.data.thData) } : {}),
        ...(parsed.data.zhData ? { zhData: JSON.stringify(parsed.data.zhData) } : {}),
        ...(parsed.data.jointScenario ? { jointScenario: JSON.stringify(parsed.data.jointScenario) } : {}),
      },
    });

    return NextResponse.json({ week: updated });
  } catch (err) {
    console.error('PATCH /api/curriculum/[week] error:', err);
    return NextResponse.json({ error: 'Не удалось обновить неделю' }, { status: 500 });
  }
}
