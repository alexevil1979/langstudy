import { NextResponse } from 'next/server';
import { isGeminiConfigured, listAvailableGeminiModels } from '@/lib/ai/gemini';

export async function POST() {
  try {
    if (!isGeminiConfigured()) {
      return NextResponse.json({
        ok: false,
        configured: false,
        messageRu:
          'Переменная окружения GEMINI_API_KEY не задана на сервере (.env). Сейчас активен локальный методический режим без расходов API.',
        models: [],
      });
    }

    const check = await listAvailableGeminiModels();
    if (!check.ok) {
      return NextResponse.json({
        ok: false,
        configured: true,
        messageRu: `Ключ задан, но запрос к Gemini API не прошёл: ${check.error}`,
        models: [],
      });
    }

    return NextResponse.json({
      ok: true,
      configured: true,
      messageRu: `Подключение к Gemini API успешно! Доступно моделей: ${check.models.length}.`,
      models: check.models,
    });
  } catch (err) {
    console.error('POST /api/admin/test-ai error:', err);
    return NextResponse.json({ ok: false, messageRu: 'Ошибка проверки Gemini API' }, { status: 500 });
  }
}
