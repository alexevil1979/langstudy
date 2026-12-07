import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const moduleFilter = req.nextUrl.searchParams.get('module');
    const weeks = await prisma.curriculumWeek.findMany({
      where: moduleFilter ? { moduleNumber: Number(moduleFilter) } : undefined,
      orderBy: { weekNumber: 'asc' },
    });

    const summary = weeks.map((w) => {
      const en = JSON.parse(w.enData);
      const th = JSON.parse(w.thData);
      const zh = JSON.parse(w.zhData);
      return {
        weekNumber: w.weekNumber,
        moduleNumber: w.moduleNumber,
        moduleTitle: w.moduleTitle,
        title: w.title,
        isDetailed: w.isDetailed,
        isCheckpoint: w.isCheckpoint,
        enTopic: en.topic,
        thTopic: th.topic,
        zhTopic: zh.topic,
        expressionsCount:
          (en.expressions?.length ?? 0) +
          (th.expressions?.length ?? 0) +
          (zh.expressions?.length ?? 0),
      };
    });

    return NextResponse.json({ weeks: summary });
  } catch (err) {
    console.error('GET /api/curriculum error:', err);
    return NextResponse.json({ error: 'Ошибка загрузки учебной программы' }, { status: 500 });
  }
}
