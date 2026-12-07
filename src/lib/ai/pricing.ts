import { prisma } from '@/lib/prisma';

export interface ModelPricing {
  label: string;
  inputPerMillionUsd: number;
  outputPerMillionUsd: number;
  descriptionRu: string;
}

export const SUPPORTED_GEMINI_MODELS: Record<string, ModelPricing> = {
  'gemini-3.5-flash-lite': {
    label: 'Gemini 3.5 Flash-Lite (Рекомендуется, Free Tier)',
    inputPerMillionUsd: 0.1,
    outputPerMillionUsd: 0.4,
    descriptionRu: 'Быстрая и экономичная модель по умолчанию, работает на бесплатном тарифе',
  },
  'gemini-3.1-flash-lite': {
    label: 'Gemini 3.1 Flash-Lite (Free Tier резерв)',
    inputPerMillionUsd: 0.1,
    outputPerMillionUsd: 0.4,
    descriptionRu: 'Лёгкая резервная модель для быстрого диалога на бесплатном тарифе',
  },
  'gemini-flash-lite-latest': {
    label: 'Gemini Flash-Lite Latest (Free Tier)',
    inputPerMillionUsd: 0.1,
    outputPerMillionUsd: 0.4,
    descriptionRu: 'Актуальный алиас Flash-Lite с автоматическим обновлением',
  },
  'gemini-3.5-flash': {
    label: 'Gemini 3.5 Flash (Продвинутая, платный тариф)',
    inputPerMillionUsd: 0.15,
    outputPerMillionUsd: 0.6,
    descriptionRu: 'Расширенные рассуждения для диалогов (может требовать биллинг)',
  },
  'gemini-3.8-flash': {
    label: 'Gemini 3.8 Flash (Платный тариф)',
    inputPerMillionUsd: 0.2,
    outputPerMillionUsd: 0.8,
    descriptionRu: 'Высокоэффективная модель с глубокой поддержкой тоновых языков (требует биллинг)',
  },
  'gemini-4-neon': {
    label: 'Gemini 4 Neon (Платный тариф)',
    inputPerMillionUsd: 0.25,
    outputPerMillionUsd: 1.0,
    descriptionRu: 'Новейшая модель с низкой задержкой (требует биллинг)',
  },
  'gemini-3.8-flash-tts': {
    label: 'Gemini 3.8 Flash TTS (Синтез речи)',
    inputPerMillionUsd: 0.2,
    outputPerMillionUsd: 1.0,
    descriptionRu: 'Студийный синтез речи для английского, тайского и китайского',
  },
  'gemini-3.8-flash-lite-tts': {
    label: 'Gemini 3.8 Flash-Lite TTS (Лёгкий синтез речи)',
    inputPerMillionUsd: 0.1,
    outputPerMillionUsd: 0.6,
    descriptionRu: 'Экономичный синтез речи на базе Flash-Lite',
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
