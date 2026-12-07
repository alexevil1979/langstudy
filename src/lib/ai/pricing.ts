import { prisma } from '@/lib/prisma';

export interface ModelPricing {
  label: string;
  inputPerMillionUsd: number;
  outputPerMillionUsd: number;
  descriptionRu: string;
}

export const SUPPORTED_GEMINI_MODELS: Record<string, ModelPricing> = {
  'gemini-2.5-flash': {
    label: 'Gemini 2.5 Flash (Оптимальный баланс)',
    inputPerMillionUsd: 0.15,
    outputPerMillionUsd: 0.6,
    descriptionRu: 'Быстрый и экономичный стандарт для семейных диалогов',
  },
  'gemini-2.5-pro': {
    label: 'Gemini 2.5 Pro (Углублённая методика)',
    inputPerMillionUsd: 1.25,
    outputPerMillionUsd: 5.0,
    descriptionRu: 'Максимально глубокий методический анализ и сложные объяснения',
  },
  'gemini-3.5-flash': {
    label: 'Gemini 3.5 Flash (Высокая скорость)',
    inputPerMillionUsd: 0.15,
    outputPerMillionUsd: 0.6,
    descriptionRu: 'Быстрый отклик для потоковых занятий',
  },
  'gemini-3.8-flash': {
    label: 'Gemini 3.8 Flash (Новое поколение)',
    inputPerMillionUsd: 0.2,
    outputPerMillionUsd: 0.8,
    descriptionRu: 'Актуальная высокоэффективная модель с отличной поддержкой тоновых языков',
  },
  'gemini-4-neon': {
    label: 'Gemini 4 Neon (Сверхнизкая задержка)',
    inputPerMillionUsd: 0.25,
    outputPerMillionUsd: 1.0,
    descriptionRu: 'Новейшая быстрая модель для живых голосовых диалогов',
  },
  'gemini-3.8-flash-tts': {
    label: 'Gemini 3.8 Flash TTS (Синтез речи)',
    inputPerMillionUsd: 0.2,
    outputPerMillionUsd: 1.0,
    descriptionRu: 'Студийный синтез речи для английского, тайского и китайского',
  },
};

export function estimateCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const pricing = SUPPORTED_GEMINI_MODELS[model] ?? {
    inputPerMillionUsd: 0.2,
    outputPerMillionUsd: 0.8,
  };
  const cost =
    (inputTokens / 1_000_000) * pricing.inputPerMillionUsd +
    (outputTokens / 1_000_000) * pricing.outputPerMillionUsd;
  return Number(cost.toFixed(6));
}

export async function getMonthlyAiUsageSummary(monthlyBudgetUsd: number) {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const logs = await prisma.aiUsageLog.findMany({
    where: { createdAt: { gte: monthStart } },
    orderBy: { createdAt: 'desc' },
  });

  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCostUsd = 0;
  let cachedCount = 0;

  for (const log of logs) {
    totalInputTokens += log.inputTokens;
    totalOutputTokens += log.outputTokens;
    totalCostUsd += log.estimatedCostUsd;
    if (log.cached) cachedCount += 1;
  }

  const ratio = monthlyBudgetUsd > 0 ? totalCostUsd / monthlyBudgetUsd : 0;
  const budgetStatus: 'ok' | 'warning' | 'exceeded' =
    ratio >= 1 ? 'exceeded' : ratio >= 0.8 ? 'warning' : 'ok';

  return {
    totalCalls: logs.length,
    cachedCalls: cachedCount,
    totalInputTokens,
    totalOutputTokens,
    totalCostUsd: Number(totalCostUsd.toFixed(4)),
    monthlyBudgetUsd,
    budgetRatio: Number((ratio * 100).toFixed(1)),
    budgetStatus,
  };
}
