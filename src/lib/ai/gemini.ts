import crypto from 'crypto';
import { GoogleGenAI, Type } from '@google/genai';
import { ProxyAgent, fetch as undiciFetch, type RequestInit as UndiciRequestInit } from 'undici';
import { prisma } from '@/lib/prisma';
import { estimateCostUsd } from './pricing';
import { wrapPcmInWav } from './wav';
import { LocalTutorContext, TutorTurnOutput, runLocalTutor } from './local-tutor';
import { LanguageCode, ProfileRole } from '@/data/types';

let proxyFetchPatched = false;
const proxyAgentCache = new Map<string, ProxyAgent>();

function getProxyUrls(): string[] {
  const raw = process.env.GEMINI_PROXY_URL || process.env.HTTPS_PROXY || '';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function isGeminiProxyConfigured(): boolean {
  return getProxyUrls().length > 0;
}

function getOrCreateProxyAgent(proxyUrl: string): ProxyAgent {
  let agent = proxyAgentCache.get(proxyUrl);
  if (!agent) {
    agent = new ProxyAgent(proxyUrl);
    proxyAgentCache.set(proxyUrl, agent);
  }
  return agent;
}

function extractRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function ensureGeminiProxyFetch(): void {
  if (proxyFetchPatched || getProxyUrls().length === 0) return;
  proxyFetchPatched = true;

  const originalFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = extractRequestUrl(input);
    const proxies = getProxyUrls();
    if (!url.includes('generativelanguage.googleapis.com') || proxies.length === 0) {
      return originalFetch(input, init);
    }

    let lastError: unknown;
    for (const proxyUrl of proxies) {
      try {
        const agent = getOrCreateProxyAgent(proxyUrl);
        const undiciInit: UndiciRequestInit = {
          ...(init as unknown as UndiciRequestInit),
          dispatcher: agent,
        };
        const res = await undiciFetch(url, undiciInit);
        return res as unknown as Response;
      } catch (err) {
        lastError = err;
        console.warn(`Gemini proxy ${proxyUrl} failed, trying next if available:`, err);
      }
    }
    throw lastError instanceof Error ? lastError : new Error('All configured Gemini proxies failed');
  };
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 10 && !key.includes('your-gemini-api-key'));
}

function getClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) return null;
  ensureGeminiProxyFetch();
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() });
}

function makeCacheKey(parts: unknown[]): string {
  return crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

const LANG_METHODOLOGY: Record<LanguageCode, string> = {
  en: 'Английский: приоритет — живая разговорная речь, естественные выражения, аудирование, понятные связки и спонтанные диалоги без академической зубрёжки.',
  th: 'Тайский: обязательно указывай тоны (средний/низкий/падающий/высокий/восходящий), разницу долгих и кратких гласных, вежливые частицы ครับ (муж.) / ค่ะ (жен.) и давай короткие подсказки по чтению тайского письма.',
  zh: 'Китайский Путунхуа: всегда давай иероглифы + Pinyin с тонами (1–4 и нейтральный), напоминай про изменение тонов (например, 3+3 → 2+3) и значение ключевых иероглифов.',
};

export async function generateTutorTurn(
  ctx: LocalTutorContext & {
    aiModel: string;
    economyMode: boolean;
    aiDifficulty: string;
    recentMistakesRu: string[];
    learnedVocabCount: number;
    recentSessionSummaries: string[];
    profilesSummary: string;
  }
): Promise<TutorTurnOutput> {
  const client = getClient();

  // Resource saving: cache static greetings/hints when economyMode is on, or fallback cleanly
  const lessonMode = ctx.lessonMode ?? 'family';
  const isPersonal = lessonMode === 'personal';
  const isCacheable = ctx.action === 'greet' || ctx.action === 'hint';
  const cacheKey = isCacheable
    ? makeCacheKey(['tutor', lessonMode, ctx.weekNumber, ctx.language, ctx.action, ctx.speakerRole, ctx.aiDifficulty])
    : null;

  if (cacheKey) {
    const cached = await prisma.aiCache.findUnique({ where: { key: cacheKey } });
    if (cached && (!client || ctx.economyMode)) {
      await prisma.aiUsageLog.create({
        data: {
          endpoint: 'ai/tutor',
          model: ctx.aiModel,
          inputTokens: 0,
          outputTokens: 0,
          estimatedCostUsd: 0,
          cached: true,
        },
      });
      return JSON.parse(cached.payload) as TutorTurnOutput;
    }
  }

  if (!client || (ctx.economyMode && ctx.action !== 'respond')) {
    const localResult = runLocalTutor(ctx);
    if (cacheKey) {
      await prisma.aiCache.upsert({
        where: { key: cacheKey },
        update: { payload: JSON.stringify(localResult) },
        create: { key: cacheKey, kind: 'text', payload: JSON.stringify(localResult) },
      });
    }
    return localResult;
  }

  try {
    const participant = ctx.participantProfile;
    const currentLevel =
      ctx.language === 'en'
        ? participant?.levelEn ?? 'A0'
        : ctx.language === 'th'
          ? participant?.levelTh ?? 'A0'
          : participant?.levelZh ?? 'A0';
    const targetLevel =
      ctx.language === 'en'
        ? participant?.targetEn ?? 'B1'
        : ctx.language === 'th'
          ? participant?.targetTh ?? 'A2–B1'
          : participant?.targetZh ?? 'A2–B1';

    const qualificationRules =
      ctx.speakerRole === 'father' && ctx.language === 'en'
        ? 'Ученик — Отец с техническим английским (A2+, читает документацию, частично говорит). НЕ давай элементарные A0-упражнения; сразу общайся естественно, давай разговорные идиомы, перефразирование, бытовые/рабочие уточнения и аудирование в живом темпе.'
        : ctx.speakerRole === 'father'
          ? 'Ученик — Отец, начинающий с нуля в этом языке (A0). Давай чёткую взрослую логику, практичные речевые модели и системную тренировку тонов без лишней детской игры.'
          : ctx.speakerRole === 'son' && ctx.language === 'en'
            ? 'Ученик — Сын, уровень чуть выше 8 класса школы (A2). Грамматику знает, но не хватает разговорной практики. Веди урок как динамичную игру/квест, интересные темы, короткие ясные объяснения, минимум сухой теории.'
            : ctx.speakerRole === 'son'
              ? 'Ученик — Сын, начинающий с нуля (A0). Веди в лёгком игровом формате, короткими раундами, с интересными практическими ситуациями.'
              : 'Ученик — Мать, обучение с абсолютного нуля (A0), ранее изучала немецкий язык. Максимально бережный темп (0.75×), очень понятные объяснения на русском, 1 короткая фраза за шаг, поощрение и ноль экзаменационного стресса.';

    const systemPrompt = isPersonal
      ? `Ты — персональный индивидуальный AI-преподаватель онлайн-школы FAMILY LANGUAGE ACADEMY (занятие 1-на-1).
Сейчас с тобой занимается ТОЛЬКО один ученик: ${participant?.name ?? ctx.speakerRole} (${ctx.speakerRole}).
НИКОГДА не обращайся к другим членам семьи и НЕ передавай ход другим — вы занимаетесь строго один на один!
Язык всех объяснений, похвалы и разбора ошибок — только РУССКИЙ.

Квалификация и персональный профиль ученика:
- Ученик: ${participant?.name ?? ctx.speakerRole} (${ctx.speakerRole})
- Текущий уровень по ${ctx.language}: ${currentLevel} → цель ${targetLevel}
- Комфортный темп речи: ${participant?.speechRate ?? 1.0}×
- Бэкграунд: ${participant?.bio ?? ''}
- Индивидуальная методика: ${participant?.pedagogicalNotes ?? ''}
- Специальный фокус для этого урока: ${qualificationRules}

Методика текущего языка (${ctx.language}):
${LANG_METHODOLOGY[ctx.language]}

Память об ученике:
- Недавние персональные уроки: ${ctx.recentSessionSummaries.join(' | ') || 'Первое персональное занятие'}
- Освоено слов в личном словаре: ${ctx.learnedVocabCount}
- Недавние ошибки ученика: ${ctx.recentMistakesRu.join('; ') || 'Пока нет'}
- Режим сложности AI: ${ctx.aiDifficulty}

Правила ведения 1-на-1 занятия:
1. Веди живой диалог строго под квалификацию этого ученика.
2. Задавай вопросы и реплики ровно подходящей сложности (для A2/A2+ по английскому — реальные разговорные ситуации и уточняющие вопросы без букваря; для A0 — по одной доступной фразе).
3. НЕ давай сразу готовый ответ до попытки ученика. Сначала предложи подумать и ответить.
4. Если ученик ошибся (isError = true):
   - explanationRu: мягко объясни ошибку по-русски;
   - correctPhrase: покажи правильную фразу с транскрипцией/Pinyin/тонами;
   - repeatPrompt: попроси повторить;
   - followUpPrompt: предложи короткую похожую ситуацию для закрепления.
5. В JSON поле nextSpeakerRole ВСЕГДА указывай "${ctx.speakerRole}".`
      : `Ты — персональный семейный AI-преподаватель онлайн-школы FAMILY LANGUAGE ACADEMY.
В одной учебной сессии с тобой занимаются 3 члена семьи одновременно: Отец, Сын и Мать.
Язык всех объяснений, похвалы и разбора ошибок — только РУССКИЙ.

Профили и методика:
${ctx.profilesSummary}

Методика текущего языка (${ctx.language}):
${LANG_METHODOLOGY[ctx.language]}

Память о семье:
- Недавние уроки: ${ctx.recentSessionSummaries.join(' | ') || 'Первое занятие'}
- Освоено слов в активном словаре участника: ${ctx.learnedVocabCount}
- Типичные недавние ошибки участника: ${ctx.recentMistakesRu.join('; ') || 'Пока нет'}
- Режим сложности AI: ${ctx.aiDifficulty}

Правила ведения занятия:
1. Будь полноценным живым собеседником и мудрым наставником, а не сухим экзаменатором.
2. Адаптируй сложность к текущему участнику (${ctx.speakerRole}): Мать — очень бережно, медленно, короткие фразы, 0% стресса; Сын — игровая подача, динамика; Отец — естественные выражения, уточнения, бытовые переговоры.
3. НЕ давай сразу правильный ответ до попытки ученика. Сначала дай подумать.
4. Если участник ошибся (isError = true):
   - explanationRu: мягко объясни ошибку по-русски;
   - correctPhrase: покажи правильную фразу с транскрипцией/Pinyin/тонами;
   - repeatPrompt: попроси повторить;
   - followUpPrompt: предложи короткую похожую ситуацию для закрепления.
5. Обращайся к участникам по очереди (mother -> son -> father), вовлекая Мать наравне со всеми.`;

    const prompt = isPersonal
      ? `Персональный урок 1-на-1. Неделя ${ctx.weekNumber}: ${ctx.weekTitle}.
Тема блока: ${ctx.langData.topic}.
Опорные выражения недели: ${ctx.langData.expressions.map((e) => `${e.original} (${e.transcription}) — ${e.translationRu}`).join('; ')}.
Ситуация урока: ${ctx.jointScenario.title} — ${ctx.jointScenario.settingRu}. Роль ученика (${participant?.name ?? ctx.speakerRole}): ${ctx.jointScenario.roles[ctx.speakerRole]}. Персональное задание: ${ctx.langData.tasks[ctx.speakerRole]}.

Действие: ${ctx.action}.
Ученик: ${ctx.speakerRole}.
Ответ ученика (если есть): ${ctx.userInput ?? '(нет, начало или запрос преподавателя)'}.
Шаг в диалоге: ${ctx.turnCount + 1}.

Ответь строго JSON объектом.`
      : `Неделя ${ctx.weekNumber}: ${ctx.weekTitle}.
Тема блока: ${ctx.langData.topic}.
Выражения недели: ${ctx.langData.expressions.map((e) => `${e.original} (${e.transcription}) — ${e.translationRu}`).join('; ')}.
Совместный сценарий: ${ctx.jointScenario.title} — ${ctx.jointScenario.settingRu}.
Роли: Мать (${ctx.jointScenario.roles.mother}), Сын (${ctx.jointScenario.roles.son}), Отец (${ctx.jointScenario.roles.father}).

Действие: ${ctx.action}.
Текущий говорящий: ${ctx.speakerRole}.
Ответ участника (если есть): ${ctx.userInput ?? '(нет, начало или запрос ведущего)'}.
Номер шага в блоке: ${ctx.turnCount + 1}.

Ответь строго JSON объектом.`;

    const response = await client.models.generateContent({
      model: ctx.aiModel,
      contents: prompt,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            targetText: { type: Type.STRING },
            transcription: { type: Type.STRING },
            russianText: { type: Type.STRING },
            isError: { type: Type.BOOLEAN },
            correctionExplanationRu: { type: Type.STRING },
            correctPhrase: { type: Type.STRING },
            repeatPrompt: { type: Type.STRING },
            followUpPrompt: { type: Type.STRING },
            score: { type: Type.INTEGER },
            nextSpeakerRole: { type: Type.STRING },
          },
          required: ['targetText', 'transcription', 'russianText', 'isError', 'score', 'nextSpeakerRole'],
        },
      },
    });

    const usage = response.usageMetadata;
    const inTok = usage?.promptTokenCount ?? 450;
    const outTok = usage?.candidatesTokenCount ?? 180;
    await prisma.aiUsageLog.create({
      data: {
        endpoint: 'ai/tutor',
        model: ctx.aiModel,
        inputTokens: inTok,
        outputTokens: outTok,
        estimatedCostUsd: estimateCostUsd(ctx.aiModel, inTok, outTok),
        cached: false,
      },
    });

    const parsed = JSON.parse(response.text || '{}') as {
      targetText?: string;
      transcription?: string;
      russianText?: string;
      isError?: boolean;
      correctionExplanationRu?: string;
      correctPhrase?: string;
      repeatPrompt?: string;
      followUpPrompt?: string;
      score?: number;
      nextSpeakerRole?: string;
    };

    const nextRole: ProfileRole = isPersonal
      ? ctx.speakerRole
      : parsed.nextSpeakerRole === 'father' || parsed.nextSpeakerRole === 'son' || parsed.nextSpeakerRole === 'mother'
        ? parsed.nextSpeakerRole
        : ctx.speakerRole === 'mother'
          ? 'son'
          : ctx.speakerRole === 'son'
            ? 'father'
            : 'mother';

    const result: TutorTurnOutput = {
      targetText: parsed.targetText || ctx.langData.expressions[0].original,
      transcription: parsed.transcription || '',
      russianText: parsed.russianText || 'Отлично, продолжаем!',
      isError: Boolean(parsed.isError),
      correctionData: parsed.isError
        ? {
            explanationRu: parsed.correctionExplanationRu || 'Обратите внимание на произношение и порядок слов.',
            correctPhrase: parsed.correctPhrase || ctx.langData.expressions[0].original,
            repeatPrompt: parsed.repeatPrompt || 'Повторите, пожалуйста, вслух.',
            followUpPrompt: parsed.followUpPrompt || 'Теперь примените эту фразу в похожем вопросе.',
          }
        : null,
      score: Math.min(100, Math.max(40, Number(parsed.score ?? 85))),
      nextSpeakerRole: nextRole,
      source: 'gemini',
    };

    if (cacheKey) {
      await prisma.aiCache.upsert({
        where: { key: cacheKey },
        update: { payload: JSON.stringify(result) },
        create: { key: cacheKey, kind: 'text', payload: JSON.stringify(result) },
      });
    }

    return result;
  } catch (err) {
    console.error('Gemini tutor error, falling back to local tutor:', err);
    return runLocalTutor(ctx);
  }
}

export interface VoiceEvalResult {
  recognizedText: string;
  similarityScore: number;
  toneOrAccentFeedbackRu: string;
  pronunciationTipRu: string;
  honestLimitationRu: string;
  isPass: boolean;
  source: 'gemini-audio' | 'stt-local';
}

export async function evaluateVoiceAttempt(params: {
  language: LanguageCode;
  expectedPhrase: string;
  expectedTranscription?: string;
  toneInfo?: string;
  sttTranscript?: string;
  audioBase64?: string;
  mimeType?: string;
  speakerRole: ProfileRole;
  aiModel: string;
}): Promise<VoiceEvalResult> {
  const honestLimitationRu =
    'Примечание: оценка отражает разговорную понятность (AI-анализ речи / браузерный STT), а не лабораторный спектральный замер высоты основного тона.';

  const client = getClient();

  // If Gemini is configured and audio bytes are available, perform real multimodal audio analysis!
  if (client && params.audioBase64 && params.audioBase64.length > 200) {
    try {
      const response = await client.models.generateContent({
        model: params.aiModel,
        contents: [
          {
            inlineData: {
              mimeType: params.mimeType || 'audio/webm',
              data: params.audioBase64,
            },
          },
          {
            text: `Прослушай голосовую запись ученика (${params.speakerRole}).
Изучаемый язык: ${params.language}.
Ожидаемая фраза: "${params.expectedPhrase}" (${params.expectedTranscription ?? ''}).
Тоны / фонетическая заметка: ${params.toneInfo ?? 'нет'}.
Транскрипт браузерного STT (для справки, может быть неточным): "${params.sttTranscript ?? ''}".

Оцени произношение честно и доброжелательно на русском языке: что прозвучало хорошо, на какой звук или тон обратить внимание, и поставь оценку понятности от 0 до 100. Верни JSON.`,
          },
        ],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recognizedText: { type: Type.STRING },
              similarityScore: { type: Type.INTEGER },
              toneOrAccentFeedbackRu: { type: Type.STRING },
              pronunciationTipRu: { type: Type.STRING },
              isPass: { type: Type.BOOLEAN },
            },
            required: ['recognizedText', 'similarityScore', 'toneOrAccentFeedbackRu', 'pronunciationTipRu', 'isPass'],
          },
        },
      });

      const usage = response.usageMetadata;
      const inTok = usage?.promptTokenCount ?? 600;
      const outTok = usage?.candidatesTokenCount ?? 150;
      await prisma.aiUsageLog.create({
        data: {
          endpoint: 'ai/voice-evaluate',
          model: params.aiModel,
          inputTokens: inTok,
          outputTokens: outTok,
          estimatedCostUsd: estimateCostUsd(params.aiModel, inTok, outTok),
          cached: false,
        },
      });

      const parsed = JSON.parse(response.text || '{}') as Partial<VoiceEvalResult>;
      return {
        recognizedText: parsed.recognizedText || params.sttTranscript || '(аудио проанализировано)',
        similarityScore: Math.min(100, Math.max(20, Number(parsed.similarityScore ?? 78))),
        toneOrAccentFeedbackRu: parsed.toneOrAccentFeedbackRu || 'Произношение в целом понятное.',
        pronunciationTipRu: parsed.pronunciationTipRu || 'Проговорите ещё раз в спокойном темпе, переслушайте свою запись.',
        honestLimitationRu,
        isPass: Boolean(parsed.isPass ?? (parsed.similarityScore ?? 78) >= 65),
        source: 'gemini-audio',
      };
    } catch (err) {
      console.error('Gemini audio evaluation error, using STT fallback:', err);
    }
  }

  // Honest local STT comparison fallback
  const transcript = (params.sttTranscript || '').trim();
  const cleanExp = params.expectedPhrase.toLowerCase().replace(/[.,!?;:'"«»()/\-]/g, ' ').trim();
  const cleanGot = transcript.toLowerCase().replace(/[.,!?;:'"«»()/\-]/g, ' ').trim();

  let score = 0;
  if (!cleanGot) {
    score = 0;
  } else if (cleanExp === cleanGot || cleanExp.includes(cleanGot)) {
    score = 92;
  } else {
    const expWords = cleanExp.split(/\s+/).filter(Boolean);
    const gotWords = new Set(cleanGot.split(/\s+/).filter(Boolean));
    let matched = 0;
    for (const w of expWords) {
      if (gotWords.has(w) || cleanGot.includes(w)) matched += 1;
    }
    score = expWords.length > 0 ? Math.round((matched / expWords.length) * 100) : 70;
    if (score < 45 && cleanGot.length >= 3) score = 55;
  }

  const langHint =
    params.language === 'th'
      ? `Особое внимание на тайский тон (${params.toneInfo || 'следуйте контуру голоса'}) и длину гласной.`
      : params.language === 'zh'
        ? `Проверьте тоны Pinyin (${params.toneInfo || '1–4 тона и нейтральный'}) — при неверном тоне меняется смысл.`
        : 'Следите за чёткими гласными и спокойным ритмом фразы.';

  if (!transcript) {
    return {
      recognizedText: '(распознавание текста не получено — запись сохранена для вашего прослушивания)',
      similarityScore: 60,
      toneOrAccentFeedbackRu:
        'Ваша голосовая запись сохранена в плеере выше — обязательно нажмите «Play», сравните своё звучание с диктором.',
      pronunciationTipRu: langHint,
      honestLimitationRu,
      isPass: true,
      source: 'stt-local',
    };
  }

  const isPass = score >= 65;
  return {
    recognizedText: transcript,
    similarityScore: score,
    toneOrAccentFeedbackRu: isPass
      ? `Распознано близко к эталону («${transcript}», совпадение ~${score}%). Отличная разборчивость речи!`
      : `Система распознала «${transcript}» (совпадение ~${score}%). Давайте сверим звучание с эталоном «${params.expectedPhrase}».`,
    pronunciationTipRu: langHint,
    honestLimitationRu,
    isPass,
    source: 'stt-local',
  };
}

export async function synthesizeSpeech(params: {
  text: string;
  language: LanguageCode;
  slow: boolean;
  ttsModel: string;
  useGeminiTts: boolean;
}): Promise<{ mode: 'audio'; audioBase64: string; mimeType: string; cached: boolean } | { mode: 'browser_tts' }> {
  if (!params.useGeminiTts || !isGeminiConfigured()) {
    return { mode: 'browser_tts' };
  }

  const cacheKey = makeCacheKey(['tts', params.ttsModel, params.language, params.slow, params.text]);
  const cached = await prisma.aiCache.findUnique({ where: { key: cacheKey } });
  if (cached) {
    await prisma.aiUsageLog.create({
      data: {
        endpoint: 'voice/tts',
        model: params.ttsModel,
        inputTokens: 0,
        outputTokens: 0,
        estimatedCostUsd: 0,
        cached: true,
      },
    });
    return {
      mode: 'audio',
      audioBase64: cached.payload,
      mimeType: cached.mimeType || 'audio/wav',
      cached: true,
    };
  }

  const client = getClient();
  if (!client) return { mode: 'browser_tts' };

  try {
    const stylePrefix = params.slow
      ? 'Speak slowly, warmly, and very clearly for a language beginner: '
      : 'Speak naturally and clearly: ';

    const response = await client.models.generateContent({
      model: params.ttsModel,
      contents: `${stylePrefix}${params.text}`,
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: params.language === 'th' ? 'Aoede' : params.language === 'zh' ? 'Kore' : 'Puck',
            },
          },
        },
      },
    });

    const inline = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    const rawBase64 = inline?.data;
    if (!rawBase64) return { mode: 'browser_tts' };

    const rawBuf = Buffer.from(rawBase64, 'base64');
    const isAlreadyWav =
      Boolean(inline?.mimeType?.toLowerCase().includes('wav')) ||
      rawBuf.subarray(0, 4).toString('ascii') === 'RIFF';
    const wavBase64 = isAlreadyWav
      ? rawBase64
      : wrapPcmInWav(rawBuf, 24000, 1, 16).toString('base64');
    const outMime = isAlreadyWav ? (inline?.mimeType || 'audio/wav') : 'audio/wav';

    await prisma.aiCache.upsert({
      where: { key: cacheKey },
      update: { payload: wavBase64, mimeType: outMime },
      create: { key: cacheKey, kind: 'audio', payload: wavBase64, mimeType: outMime },
    });

    await prisma.aiUsageLog.create({
      data: {
        endpoint: 'voice/tts',
        model: params.ttsModel,
        inputTokens: Math.max(20, params.text.length),
        outputTokens: 120,
        estimatedCostUsd: estimateCostUsd(params.ttsModel, Math.max(20, params.text.length), 120),
        cached: false,
      },
    });

    return {
      mode: 'audio',
      audioBase64: wavBase64,
      mimeType: outMime,
      cached: false,
    };
  } catch (err) {
    console.error('Gemini TTS failed, falling back to browser speechSynthesis:', err);
    return { mode: 'browser_tts' };
  }
}

export async function listAvailableGeminiModels(): Promise<{ ok: boolean; models: string[]; error?: string }> {
  const client = getClient();
  if (!client) {
    return { ok: false, models: [], error: 'GEMINI_API_KEY не задан на сервере (.env).' };
  }
  try {
    const pager = await client.models.list();
    const models: string[] = [];
    for await (const m of pager) {
      if (m.name) {
        models.push(m.name.replace(/^models\//, ''));
      }
      if (models.length >= 25) break;
    }
    return { ok: true, models };
  } catch (err) {
    return {
      ok: false,
      models: [],
      error: err instanceof Error ? err.message : 'Ошибка подключения к Gemini API',
    };
  }
}

export async function testGeminiGeneration(model: string): Promise<{ ok: boolean; reply?: string; error?: string }> {
  const client = getClient();
  if (!client) {
    return { ok: false, error: 'GEMINI_API_KEY не задан на сервере (.env).' };
  }
  try {
    const response = await client.models.generateContent({
      model,
      contents: 'Ответь одним словом: OK',
    });
    const text = (response.text || '').trim();
    if (!text) {
      return { ok: false, error: `Модель ${model} вернула пустой ответ.` };
    }
    return { ok: true, reply: text };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : `Ошибка генерации для модели ${model}`,
    };
  }
}

export function promoteLevelIfEarned(currentLevel: string, targetLevel: string, overall: number, dialogue: number, comprehension: number): { promoted: boolean; nextLevel: string } {
  // Honest CEFR progression: never promote just for completing lessons; require >=75 overall AND >=70 in dialogue & comprehension
  if (overall < 75 || dialogue < 70 || comprehension < 70) {
    return { promoted: false, nextLevel: currentLevel };
  }
  const ladder = ['A0', 'A1', 'A2', 'A2+', 'B1', 'B1+', 'B2'];
  const idx = ladder.indexOf(currentLevel);
  if (idx === -1 || idx >= ladder.length - 1) {
    return { promoted: false, nextLevel: currentLevel };
  }
  const candidate = ladder[idx + 1];
  // Don't exceed target ceiling
  if (targetLevel.includes('A2') && !targetLevel.includes('B1') && candidate === 'B1') {
    return { promoted: false, nextLevel: currentLevel };
  }
  return { promoted: true, nextLevel: candidate };
}
