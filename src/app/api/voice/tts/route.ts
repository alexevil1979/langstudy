import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { synthesizeSpeech } from '@/lib/ai/gemini';

const ttsSchema = z.object({
  text: z.string().min(1).max(600),
  language: z.enum(['en', 'th', 'zh']),
  slow: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const parsed = ttsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Некорректный текст для озвучки' }, { status: 400 });
    }

    const settings = await prisma.familySettings.findUnique({ where: { id: 'default' } });
    const res = await synthesizeSpeech({
      text: parsed.data.text,
      language: parsed.data.language,
      slow: parsed.data.slow,
      ttsModel: settings?.ttsModel ?? 'gemini-3.8-flash-tts',
      useGeminiTts: settings?.useGeminiTts ?? false,
    });

    return NextResponse.json(res);
  } catch (err) {
    console.error('POST /api/voice/tts error:', err);
    return NextResponse.json({ mode: 'browser_tts' });
  }
}
