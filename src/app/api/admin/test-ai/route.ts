import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import {
  isGeminiConfigured,
  isGeminiProxyConfigured,
  listAvailableGeminiModels,
  testGeminiGeneration,
} from '@/lib/ai/gemini';

export async function POST() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  try {
    if (!isGeminiConfigured()) {
      return NextResponse.json({
        ok: false,
        configured: false,
        proxyEnabled: isGeminiProxyConfigured(),
        messageRu:
          'Переменная окружения GEMINI_API_KEY не задана на сервере (.env). Сейчас активен локальный методический режим без расходов API.',
        models: [],
      });
    }

    const settings = await prisma.familySettings.findUnique({ where: { id: 'default' } });
    const activeModel = settings?.aiModel ?? 'gemini-3.5-flash-lite';
    const proxyEnabled = isGeminiProxyConfigured();

    const [check, genCheck] = await Promise.all([
      listAvailableGeminiModels(),
      testGeminiGeneration(activeModel),
    ]);

    if (!check.ok) {
      return NextResponse.json({
        ok: false,
        configured: true,
        proxyEnabled,
        activeModel,
        messageRu: `Ключ задан, но запрос к Gemini API не прошёл: ${check.error}`,
        models: [],
      });
    }

    if (!genCheck.ok) {
      return NextResponse.json({
        ok: false,
        configured: true,
        proxyEnabled,
        activeModel,
        messageRu: `Список моделей получен (${check.models.length}), но тестовая генерация для ${activeModel} не прошла: ${genCheck.error}`,
        models: check.models,
      });
    }

    return NextResponse.json({
      ok: true,
      configured: true,
      proxyEnabled,
      activeModel,
      messageRu: `Подключение к Gemini API успешно! Активная модель: ${activeModel} (ответ: «${genCheck.reply}»). Доступно моделей: ${check.models.length}.${proxyEnabled ? ' Маршрутизация через прокси активна.' : ''}`,
      models: check.models,
    });
  } catch (err) {
    console.error('POST /api/admin/test-ai error:', err);
    return NextResponse.json({ ok: false, messageRu: 'Ошибка проверки Gemini API' }, { status: 500 });
  }
}
