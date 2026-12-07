import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashPin, requireAdmin } from '@/lib/auth';
import { SUPPORTED_GEMINI_MODELS, getMonthlyAiUsageSummary } from '@/lib/ai/pricing';
import { isGeminiConfigured } from '@/lib/ai/gemini';

const updateSettingsSchema = z.object({
  familyName: z.string().min(1).max(100).optional(),
  scheduleDays: z.array(z.number().int().min(1).max(7)).length(3).optional(),
  scheduleTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  blockMinutes: z.number().int().min(10).max(60).optional(),
  aiModel: z.string().min(3).max(80).optional(),
  ttsModel: z.string().min(3).max(80).optional(),
  useGeminiTts: z.boolean().optional(),
  economyMode: z.boolean().optional(),
  aiDifficulty: z.enum(['gentle', 'adaptive', 'challenging']).optional(),
  monthlyBudgetUsd: z.number().min(0).max(500).optional(),
  requirePin: z.boolean().optional(),
  newPin: z.string().min(4).max(12).optional(),
  germanEnabled: z.boolean().optional(),
  currentWeek: z.number().int().min(1).max(104).optional(),
});

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  try {
    const [settings, recentUsage, cacheCount] = await Promise.all([
      prisma.familySettings.findUnique({ where: { id: 'default' } }),
      prisma.aiUsageLog.findMany({ orderBy: { createdAt: 'desc' }, take: 25 }),
      prisma.aiCache.count(),
    ]);

    const usageSummary = await getMonthlyAiUsageSummary(settings?.monthlyBudgetUsd ?? 5.0);

    return NextResponse.json({
      settings: settings
        ? {
            ...settings,
            pinHash: undefined,
            hasPin: Boolean(settings.pinHash),
            scheduleDays: JSON.parse(settings.scheduleDays),
          }
        : null,
      geminiConfigured: isGeminiConfigured(),
      supportedModels: SUPPORTED_GEMINI_MODELS,
      usageSummary,
      recentUsage,
      cacheCount,
    });
  } catch (err) {
    console.error('GET /api/admin/settings error:', err);
    return NextResponse.json({ error: 'Ошибка загрузки настроек' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Проверьте корректность настроек (например, выберите ровно 3 дня недели)' }, { status: 400 });
    }

    const { scheduleDays, newPin, ...rest } = parsed.data;
    const data: Record<string, unknown> = { ...rest };
    if (scheduleDays) {
      data.scheduleDays = JSON.stringify(scheduleDays);
    }
    if (newPin) {
      data.pinHash = hashPin(newPin);
    }

    const updated = await prisma.familySettings.update({
      where: { id: 'default' },
      data,
    });

    return NextResponse.json({
      settings: {
        ...updated,
        pinHash: undefined,
        hasPin: Boolean(updated.pinHash),
        scheduleDays: JSON.parse(updated.scheduleDays),
      },
    });
  } catch (err) {
    console.error('PATCH /api/admin/settings error:', err);
    return NextResponse.json({ error: 'Ошибка сохранения настроек' }, { status: 500 });
  }
}
