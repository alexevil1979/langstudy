import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const scenarios = await prisma.scenario.findMany({
      orderBy: [{ difficulty: 'asc' }, { titleRu: 'asc' }],
    });

    return NextResponse.json({
      scenarios: scenarios.map((s) => ({
        ...s,
        roles: JSON.parse(s.rolesJson),
        twists: JSON.parse(s.twistsJson),
        starterPhrases: JSON.parse(s.starterPhrasesJson),
      })),
    });
  } catch (err) {
    console.error('GET /api/scenarios error:', err);
    return NextResponse.json({ error: 'Не удалось загрузить сценарии' }, { status: 500 });
  }
}
