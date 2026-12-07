import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const profiles = await prisma.profile.findMany({
      include: {
        achievements: { include: { achievement: true } },
        _count: {
          select: {
            vocabs: true,
            mistakes: { where: { resolved: false } },
            assessments: true,
          },
        },
      },
    });
    return NextResponse.json({ profiles });
  } catch (err) {
    console.error('GET /api/profiles error:', err);
    return NextResponse.json({ error: 'Не удалось загрузить профили' }, { status: 500 });
  }
}
