import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { evaluateVoiceAttempt } from '@/lib/ai/gemini';
import { unlockAchievementForProfile } from '@/lib/achievements';

const voiceEvalSchema = z.object({
  language: z.enum(['en', 'th', 'zh']),
  expectedPhrase: z.string().min(1).max(500),
  expectedTranscription: z.string().max(500).optional(),
  toneInfo: z.string().max(300).optional(),
  sttTranscript: z.string().max(1000).optional(),
  audioBase64: z.string().max(3_500_000).optional(),
  mimeType: z.string().max(100).optional(),
  speakerRole: z.enum(['mother', 'son', 'father']),
  sessionId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const parsed = voiceEvalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Некорректные данные голосовой оценки' }, { status: 400 });
    }

    const settings = await prisma.familySettings.findUnique({ where: { id: 'default' } });
    const result = await evaluateVoiceAttempt({
      ...parsed.data,
      aiModel: settings?.aiModel ?? 'gemini-3.5-flash-lite',
    });

    // Unlock first voice reply achievement & award pronunciation points
    await unlockAchievementForProfile(parsed.data.speakerRole, 'first_voice_reply');
    if (result.isPass) {
      await prisma.profile.update({
        where: { id: parsed.data.speakerRole },
        data: { points: { increment: 10 } },
      });
      if (parsed.data.language === 'th' && result.similarityScore >= 75) {
        await unlockAchievementForProfile(parsed.data.speakerRole, 'tone_explorer_th');
      }
    } else if (parsed.data.sttTranscript) {
      await prisma.mistakeRecord.create({
        data: {
          profileId: parsed.data.speakerRole,
          language: parsed.data.language,
          category: 'pronunciation',
          originalInput: parsed.data.sttTranscript,
          expectedPhrase: parsed.data.expectedPhrase,
          explanationRu: result.toneOrAccentFeedbackRu,
        },
      });
    }

    return NextResponse.json({ result });
  } catch (err) {
    console.error('POST /api/ai/voice-evaluate error:', err);
    return NextResponse.json({ error: 'Ошибка оценки голоса' }, { status: 500 });
  }
}
