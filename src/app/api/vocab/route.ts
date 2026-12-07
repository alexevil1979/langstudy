import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';

const createWordSchema = z.object({
  language: z.enum(['en', 'th', 'zh']),
  weekNumber: z.number().int().min(1).max(104).default(1),
  original: z.string().min(1).max(200),
  translationRu: z.string().min(1).max(300),
  transcription: z.string().max(300).default(''),
  toneInfo: z.string().max(200).optional(),
  exampleSentence: z.string().max(500).default(''),
  exampleTranslationRu: z.string().max(500).default(''),
  dialogueExample: z.string().max(500).optional(),
  category: z.string().max(100).default('custom'),
  profileId: z.enum(['father', 'son', 'mother']).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const profileId = req.nextUrl.searchParams.get('profileId') || 'mother';
    const language = req.nextUrl.searchParams.get('language');
    const dueOnly = req.nextUrl.searchParams.get('dueOnly') === 'true';
    const search = req.nextUrl.searchParams.get('q')?.trim().toLowerCase();

    const now = new Date();
    const userVocabs = await prisma.userVocab.findMany({
      where: {
        profileId,
        ...(dueOnly ? { nextReviewAt: { lte: now } } : {}),
        ...(language ? { word: { language } } : {}),
      },
      include: { word: true },
      orderBy: [{ nextReviewAt: 'asc' }, { word: { weekNumber: 'asc' } }],
    });

    const filtered = search
      ? userVocabs.filter(
          (uv) =>
            uv.word.original.toLowerCase().includes(search) ||
            uv.word.translationRu.toLowerCase().includes(search) ||
            uv.word.transcription.toLowerCase().includes(search)
        )
      : userVocabs;

    const allCatalogWords = await prisma.vocabWord.findMany({
      where: language ? { language } : undefined,
      orderBy: [{ weekNumber: 'asc' }],
    });

    return NextResponse.json({
      items: filtered,
      dueCount: userVocabs.filter((uv) => uv.nextReviewAt <= now).length,
      catalogCount: allCatalogWords.length,
    });
  } catch (err) {
    console.error('GET /api/vocab error:', err);
    return NextResponse.json({ error: 'Ошибка загрузки словаря' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const parsed = createWordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Проверьте поля словарной карточки' }, { status: 400 });
    }

    const { profileId, ...wordData } = parsed.data;
    const word = await prisma.vocabWord.create({
      data: {
        ...wordData,
        toneInfo: wordData.toneInfo ?? null,
        dialogueExample: wordData.dialogueExample ?? null,
      },
    });

    const targetProfiles = profileId ? [profileId] : ['father', 'son', 'mother'];
    for (const pid of targetProfiles) {
      await prisma.userVocab.create({
        data: {
          profileId: pid,
          wordId: word.id,
          status: 'new',
          easeFactor: 2.5,
          intervalDays: 0,
          repetitions: 0,
          nextReviewAt: new Date(),
        },
      });
    }

    return NextResponse.json({ word }, { status: 201 });
  } catch (err) {
    console.error('POST /api/vocab error:', err);
    return NextResponse.json({ error: 'Не удалось добавить слово' }, { status: 500 });
  }
}
