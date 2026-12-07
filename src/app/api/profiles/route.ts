import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth, sanitizeProfile } from '@/lib/auth';

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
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
    return NextResponse.json({ profiles: profiles.map((p) => sanitizeProfile(p)) });
  } catch (err) {
    console.error('GET /api/profiles error:', err);
    return NextResponse.json({ error: 'Не удалось загрузить профили' }, { status: 500 });
  }
}
