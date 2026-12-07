import { JointScenarioData, LanguageCode, LanguageWeekData, ProfileRole } from '@/data/types';

export interface TutorTurnOutput {
  targetText: string;
  transcription: string;
  russianText: string;
  isError: boolean;
  correctionData: {
    explanationRu: string;
    correctPhrase: string;
    repeatPrompt: string;
    followUpPrompt: string;
  } | null;
  score: number;
  nextSpeakerRole: ProfileRole;
  source: 'gemini' | 'local';
}

export interface ParticipantProfileContext {
  id: ProfileRole;
  name: string;
  bio: string;
  pedagogicalNotes: string;
  speechRate: number;
  levelEn: string;
  targetEn: string;
  levelTh: string;
  targetTh: string;
  levelZh: string;
  targetZh: string;
}

export interface LocalTutorContext {
  action: 'greet' | 'respond' | 'hint' | 'swap_roles' | 'twist' | 'quiz' | 'next_speaker';
  language: LanguageCode;
  stage: number;
  speakerRole: ProfileRole;
  userInput?: string;
  weekNumber: number;
  weekTitle: string;
  langData: LanguageWeekData;
  jointScenario: JointScenarioData;
  turnCount: number;
  mistakeCount?: number;
  lessonMode?: 'personal' | 'family';
  participantProfile?: ParticipantProfileContext;
}

const SPEAKER_ORDER: ProfileRole[] = ['mother', 'son', 'father'];
const SPEAKER_NAMES: Record<ProfileRole, string> = {
  mother: 'Мать',
  son: 'Сын',
  father: 'Отец',
};

function getNextSpeaker(current: ProfileRole): ProfileRole {
  const idx = SPEAKER_ORDER.indexOf(current);
  return SPEAKER_ORDER[(idx + 1) % SPEAKER_ORDER.length];
}

function normalizeStr(s: string): string {
  return s
    .toLowerCase()
    .replace(/[.,!?;:'"«»()—\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function computeSimilarity(input: string, targets: string[]): number {
  const normInput = normalizeStr(input);
  if (!normInput) return 0;
  const inputWords = new Set(normInput.split(' ').filter(Boolean));
  let best = 0;

  for (const t of targets) {
    const normT = normalizeStr(t);
    if (!normT) continue;
    if (normInput === normT) return 1;
    if (normT.includes(normInput) && normInput.length >= 4) {
      best = Math.max(best, 0.82);
    }
    const tWords = normT.split(' ').filter(Boolean);
    if (tWords.length === 0) continue;
    let matches = 0;
    for (const w of tWords) {
      if (inputWords.has(w) || normInput.includes(w)) matches += 1;
    }
    const wordScore = matches / tWords.length;
    best = Math.max(best, wordScore);
  }
  return best;
}

export function runLocalTutor(ctx: LocalTutorContext): TutorTurnOutput {
  const { action, language, speakerRole, langData, jointScenario, turnCount, userInput } = ctx;
  const isPersonal = ctx.lessonMode === 'personal';
  const exprs = langData.expressions;
  const primaryExpr = exprs[turnCount % exprs.length] ?? exprs[0];
  const secondaryExpr = exprs[(turnCount + 1) % exprs.length] ?? exprs[0];
  const nextSpeaker = isPersonal ? speakerRole : getNextSpeaker(speakerRole);
  const studentName = ctx.participantProfile?.name ?? SPEAKER_NAMES[speakerRole];
  const personalLevel =
    language === 'en'
      ? ctx.participantProfile?.levelEn ?? (speakerRole === 'father' ? 'A2+' : speakerRole === 'son' ? 'A2' : 'A0')
      : language === 'th'
        ? ctx.participantProfile?.levelTh ?? 'A0'
        : ctx.participantProfile?.levelZh ?? 'A0';

  if (isPersonal && action === 'greet') {
    const qualificationOpeners: Record<ProfileRole, Record<LanguageCode, { target: string; trans: string; ru: string }>> = {
      father: {
        en: {
          target: `Hi! Since you already handle technical English (${personalLevel}), let's skip textbook basics and dive into natural Week ${ctx.weekNumber} speech: "${langData.topic}". How would you naturally say "${primaryExpr.translationRu}" or rephrase it in real conversation?`,
          trans: `Natural pace · Target flow (${personalLevel})`,
          ru: `Персональный урок для ${studentName} (${personalLevel}): пропускаем базовую зубрёжку и сразу тренируем живую разговорную речь, естественные идиомы и свободный диалог по теме «${langData.topic}». Попробуйте выразить мысль «${primaryExpr.translationRu}» естественными разговорными словами.`,
        },
        th: {
          target: `สวัสดีครับ! วันนี้เรียนส่วนตัวเรื่อง "${langData.topic}" ครับ ลองพูดทีละโครงสร้างนะครับ: "${primaryExpr.original}"`,
          trans: `sà-wàt-dii khráp! ${primaryExpr.transcription}`,
          ru: `Персональный урок тайского для ${studentName} (уровень ${personalLevel}): идём системно — фокус на контуре тонов, логике фразы и реальной практике. Попробуйте произнести «${primaryExpr.translationRu}».`,
        },
        zh: {
          target: `你好！今天我们一对一练习“${langData.topic}”。先从核心句型开始：${primaryExpr.original}`,
          trans: `Nǐ hǎo! ${primaryExpr.transcription}`,
          ru: `Персональный урок китайского (Путунхуа) для ${studentName} (уровень ${personalLevel}): системно отрабатываем тоны и структуру предложения. Ваше первое задание: «${primaryExpr.translationRu}».`,
        },
      },
      son: {
        en: {
          target: `Hey! Level ${personalLevel} challenge unlocked — Week ${ctx.weekNumber}: "${langData.topic}". Quick game: imagine we're live on location (${jointScenario.title}). React naturally without overthinking grammar: "${primaryExpr.original}" — or say it your own way!`,
          trans: `${primaryExpr.transcription}`,
          ru: `Персональный игровой урок для ${studentName} (${personalLevel}): минимум скучной теории, максимум живой реакции! Сразу ныряем в ситуацию «${jointScenario.title}» (${langData.tasks.son}). Попробуй сказать по-английски своими словами: «${primaryExpr.translationRu}».`,
        },
        th: {
          target: `เฮ้! พร้อมเล่นเกมภาษาไทยไหมครับ? วันนี้หัวข้อ "${langData.topic}" ลองพูดคำนี้เร็วๆ เลย: "${primaryExpr.original}"`,
          trans: `${primaryExpr.transcription}`,
          ru: `Игровой персональный урок тайского для ${studentName} (${personalLevel}): короткие раунды без зубрёжки! Попробуй произнести первую фразу-ключ: «${primaryExpr.translationRu}».`,
        },
        zh: {
          target: `嗨！准备好挑战“${langData.topic}”了吗？第一关开始：${primaryExpr.original}`,
          trans: `${primaryExpr.transcription}`,
          ru: `Динамичный персональный урок китайского для ${studentName} (${personalLevel}): проходим мини-челлендж по тонам и фразам! Первый раунд — скажи вслух: «${primaryExpr.translationRu}».`,
        },
      },
      mother: {
        en: {
          target: `Hello! We are going very gently and slowly today. Topic: "${langData.topic}". Repeat just one easy phrase with me: "${primaryExpr.original}"`,
          trans: `${primaryExpr.transcription}`,
          ru: `Персональный бережный урок для ${studentName} (${personalLevel}, темп ${ctx.participantProfile?.speechRate ?? 0.75}×): мы никуда не спешим, идём с нуля и с удовольствием. Вначале послушайте (нажмите «Медленно») и спокойно повторите одну короткую фразу: «${primaryExpr.translationRu}».`,
        },
        th: {
          target: `สวัสดีค่ะ! วันนี้เรียนสบายๆ ช้าๆ นะคะ ลองพูดสั้นๆ คำเดียวก่อนค่ะ: "${primaryExpr.original}"`,
          trans: `${primaryExpr.transcription}`,
          ru: `Персональный мягкий урок тайского для ${studentName} (${personalLevel}, темп ${ctx.participantProfile?.speechRate ?? 0.75}×): никакого стресса. Послушайте медленную озвучку и аккуратно повторите простую фразу: «${primaryExpr.translationRu}».`,
        },
        zh: {
          target: `你好！今天我们慢慢来，不用着急。先跟我说这一句简单的：${primaryExpr.original}`,
          trans: `${primaryExpr.transcription}`,
          ru: `Персональный бережный урок китайского для ${studentName} (${personalLevel}, темп ${ctx.participantProfile?.speechRate ?? 0.75}×): делаем один маленький и понятный шаг. Послушайте медленно и повторите: «${primaryExpr.translationRu}».`,
        },
      },
    };

    const g = qualificationOpeners[speakerRole][language];
    return {
      targetText: g.target,
      transcription: g.trans,
      russianText: g.ru,
      isError: false,
      correctionData: null,
      score: 100,
      nextSpeakerRole: speakerRole,
      source: 'local',
    };
  }

  if (action === 'greet') {
    const greetings: Record<LanguageCode, { target: string; trans: string; ru: string }> = {
      en: {
        target: `Hello family! Welcome to Week ${ctx.weekNumber}: "${langData.topic}". Mom, let's start gently with you — can you say: "${primaryExpr.original}"?`,
        trans: `/həˈləʊ ˈfæməli! ${primaryExpr.transcription}/`,
        ru: `Здравствуйте, семья! Добро пожаловать на ${ctx.weekNumber}-ю неделю («${langData.topic}»). Мама, начнём спокойно и без спешки с вас: попробуйте произнести фразу «${primaryExpr.translationRu}» — сначала подумайте и скажите вслух или голосом!`,
      },
      th: {
        target: `สวัสดีครับทุกคน! วันนี้หัวข้อ "${langData.topic}" ครับ แม่ครับ ลองพูดช้าๆ ก่อนนะครับ: "${primaryExpr.original}"`,
        trans: `sà-wàt-dii khráp thúk-khon! ${primaryExpr.transcription}`,
        ru: `Здравствуйте, вся семья! Сегодня блок тайского: «${langData.topic}». Помним про 5 тонов и частицы ครับ/ค่ะ. Мама, начнём с вас в спокойном темпе: попробуйте сказать «${primaryExpr.translationRu}».`,
      },
      zh: {
        target: `你们好，欢迎一家人！今天我们学 "${langData.topic}"。妈妈先来试试看：${primaryExpr.original}`,
        trans: `Nǐmen hǎo! ${primaryExpr.transcription}`,
        ru: `Привет всей семье! Сегодня у нас китайский (Путунхуа): «${langData.topic}». Следим за Pinyin и 4 тонами. Мама, ваша очередь первая: попробуйте произнести «${primaryExpr.translationRu}».`,
      },
    };
    const g = greetings[language];
    return {
      targetText: g.target,
      transcription: g.trans,
      russianText: g.ru,
      isError: false,
      correctionData: null,
      score: 100,
      nextSpeakerRole: 'mother',
      source: 'local',
    };
  }

  if (action === 'hint') {
    const roleTask = langData.tasks[speakerRole];
    return {
      targetText: primaryExpr.original,
      transcription: `${primaryExpr.transcription}${primaryExpr.toneInfo ? ` (${primaryExpr.toneInfo})` : ''}`,
      russianText: `Подсказка для участника «${SPEAKER_NAMES[speakerRole]}»: не торопитесь! Вот опорное выражение: «${primaryExpr.translationRu}». ${roleTask} Прочитайте по слогам и попробуйте ответить своими словами.`,
      isError: false,
      correctionData: null,
      score: 75,
      nextSpeakerRole: speakerRole,
      source: 'local',
    };
  }

  if (action === 'swap_roles') {
    const swapTargets: Record<LanguageCode, { target: string; trans: string }> = {
      en: {
        target: `Great teamwork! Now let's swap roles! ${SPEAKER_NAMES[nextSpeaker]}, now YOU ask the question or play the host!`,
        trans: '/ɡreɪt ˈtiːmwɜːrk naʊ lets swɒp rəʊlz/',
      },
      th: {
        target: `เก่งมากครับ! ตอนนี้เรามาเปลี่ยนบทบาทกันครับ ${SPEAKER_NAMES[nextSpeaker]} ลองถามบ้างนะครับ!`,
        trans: 'gèng mâak khráp! tɔɔn-níi rao maa plìian bòt-bàat gan khráp',
      },
      zh: {
        target: `太棒了！现在我们交换角色！请 ${SPEAKER_NAMES[nextSpeaker]} 来提问或扮演对方吧！`,
        trans: 'Tài bàng le! Xiànzài wǒmen jiāohuàn juésè!',
      },
    };
    return {
      targetText: swapTargets[language].target,
      transcription: swapTargets[language].trans,
      russianText: `Смена ролей! Теперь ${SPEAKER_NAMES[nextSpeaker]} берёт инициативу на себя — задайте встречный вопрос по ситуации «${jointScenario.title}» (${jointScenario.roles[nextSpeaker]}).`,
      isError: false,
      correctionData: null,
      score: 90,
      nextSpeakerRole: nextSpeaker,
      source: 'local',
    };
  }

  if (action === 'twist') {
    const twists = jointScenario.twists;
    const twist = twists[turnCount % twists.length] ?? 'Собеседник внезапно меняет условие и просит говорить проще.';
    const twistPrompts: Record<LanguageCode, string> = {
      en: `Plot twist! ${twist} — ${SPEAKER_NAMES[speakerRole]}, how do you respond?`,
      th: `สถานการณ์เปลี่ยนแล้วครับ! (${twist}) — ${SPEAKER_NAMES[speakerRole]} จะตอบว่ายังไงครับ?`,
      zh: `突发情况！(${twist}) — ${SPEAKER_NAMES[speakerRole]} 怎么应对呢？`,
    };
    return {
      targetText: twistPrompts[language],
      transcription: '',
      russianText: `Неожиданная ситуация в сценарии: «${twist}». Участник «${SPEAKER_NAMES[speakerRole]}», предложите живой выход из ситуации! Подсказка-выражение: «${secondaryExpr.original}» (${secondaryExpr.translationRu}).`,
      isError: false,
      correctionData: null,
      score: 88,
      nextSpeakerRole: speakerRole,
      source: 'local',
    };
  }

  if (action === 'quiz') {
    const qList = jointScenario.familyQuiz;
    const item = qList.find((q) => q.targetLang === language) ?? qList[0];
    return {
      targetText: item ? `${item.questionRu}` : `Ответьте на проверочный вопрос по теме «${langData.topic}»`,
      transcription: '',
      russianText: `Семейная викторина! Вопрос для «${SPEAKER_NAMES[speakerRole]}»: ${item?.questionRu ?? langData.topic}. Не подглядывая сразу, попробуйте ответить вслух — затем передадим ход дальше.`,
      isError: false,
      correctionData: null,
      score: 90,
      nextSpeakerRole: speakerRole,
      source: 'local',
    };
  }

  if (action === 'next_speaker') {
    const roleHint = langData.tasks[nextSpeaker];
    const callouts: Record<LanguageCode, string> = isPersonal
      ? {
          en: `Great! Let's step up to the next challenge, ${studentName}: "${secondaryExpr.original}"`,
          th: `เยี่ยมเลยครับ ${studentName}! ลองประโยคถัดไปนะครับ: "${secondaryExpr.original}"`,
          zh: `很好，${studentName}！我们继续下一句：${secondaryExpr.original}`,
        }
      : {
          en: `Now it’s ${SPEAKER_NAMES[nextSpeaker]}’s turn! Try: "${secondaryExpr.original}"`,
          th: `ตาของ ${SPEAKER_NAMES[nextSpeaker]} แล้วครับ! ลองพูด: "${secondaryExpr.original}"`,
          zh: `现在轮到 ${SPEAKER_NAMES[nextSpeaker]} 了！试试说：${secondaryExpr.original}`,
        };
    return {
      targetText: callouts[language],
      transcription: secondaryExpr.transcription,
      russianText: isPersonal
        ? `Следующий шаг для «${studentName}» (${personalLevel}): ${roleHint}`
        : `Передаём слово: ${SPEAKER_NAMES[nextSpeaker]}. Ваше задание с учётом вашего уровня: ${roleHint}`,
      isError: false,
      correctionData: null,
      score: 85,
      nextSpeakerRole: nextSpeaker,
      source: 'local',
    };
  }

  // action === 'respond': Evaluate participant input honestly against week expressions & dialogue
  const raw = (userInput || '').trim();
  const candidates = [
    ...exprs.map((e) => e.original),
    ...exprs.map((e) => e.transcription),
    ...langData.dialogue.map((d) => d.text),
    ...jointScenario.familyQuiz.map((q) => q.expectedHint),
  ];

  // Check if input is too short / Russian / asks for help / clearly off-target
  const hasCyrillicOnly = /[а-яА-ЯёЁ]/.test(raw) && !/[a-zA-Z\u0E00-\u0E7F\u4E00-\u9FFF]/.test(raw);
  const sim = computeSimilarity(raw, candidates);
  const isVeryShort = raw.length < 3;
  const isError = isVeryShort || hasCyrillicOnly || (sim < 0.32 && raw.split(/\s+/).length < 4);

  if (isError) {
    const explanationRu = hasCyrillicOnly
      ? `Вы ответили по-русски («${raw}»). В живом занятии важно пробовать сказать фразу на изучаемом языке — ничего страшного в неточности нет!`
      : isVeryShort
        ? 'Ответ получился слишком коротким — давайте соберём целую вежливую фразу.'
        : `Хорошая попытка («${raw}»), но здесь лучше прозвучит естественная конструкция недели. Обратите внимание на порядок слов${language !== 'en' ? ' и тоны' : ''}.`;

    const followUp = `А теперь представьте, что собеседник улыбнулся и переспросил вас в похожей ситуации — используйте новую фразу для «${secondaryExpr.translationRu}».`;

    return {
      targetText: `${primaryExpr.original}`,
      transcription: `${primaryExpr.transcription}${primaryExpr.toneInfo ? ` · ${primaryExpr.toneInfo}` : ''}`,
      russianText: `Разберём шаг за шагом для «${SPEAKER_NAMES[speakerRole]}»: ${explanationRu} Попробуйте повторить правильный вариант вслух, а затем перейдём к похожей ситуации.`,
      isError: true,
      correctionData: {
        explanationRu,
        correctPhrase: `${primaryExpr.original} (${primaryExpr.transcription}) — «${primaryExpr.translationRu}»`,
        repeatPrompt: `Повторите вслух: ${primaryExpr.original}`,
        followUpPrompt: followUp,
      },
      score: 62,
      nextSpeakerRole: speakerRole, // Stay on speaker for 1 repeat/consolidation turn
      source: 'local',
    };
  }

  // Good response! Give specific praise + follow-up
  const score = Math.min(98, Math.max(76, Math.round(74 + sim * 24)));
  const praises: Record<LanguageCode, string> = isPersonal
    ? {
        en:
          speakerRole === 'father'
            ? `Solid phrasing! Let's keep the conversation flowing — how would you clarify or ask a follow-up using "${secondaryExpr.original}"?`
            : speakerRole === 'son'
              ? `Nice one! Ready for round ${turnCount + 2}? Fire back with "${secondaryExpr.original}"!`
              : `Wonderful, you did it! Take your time and try this next easy phrase: "${secondaryExpr.original}"`,
        th: `เก่งมากครับ! ต่อไปลองประโยคนี้ดูนะครับ: "${secondaryExpr.original}"`,
        zh: `说得很好！我们继续练习下一句：${secondaryExpr.original}`,
      }
    : {
        en: `Well done, ${SPEAKER_NAMES[speakerRole]}! "${raw}" sounds clear and natural. Now ${SPEAKER_NAMES[nextSpeaker]}, it’s your turn: how would you answer or ask a follow-up using "${secondaryExpr.original}"?`,
        th: `เก่งมากครับ ${SPEAKER_NAMES[speakerRole]}! พูดได้ชัดมากครับ ต่อไปตาของ ${SPEAKER_NAMES[nextSpeaker]} ลองตอบต่อด้วยประโยคนี้ดูนะครับ: "${secondaryExpr.original}"`,
        zh: `说得很好，${SPEAKER_NAMES[speakerRole]}！接下来请 ${SPEAKER_NAMES[nextSpeaker]} 接话试试看：${secondaryExpr.original}`,
      };

  const paceNote =
    speakerRole === 'mother'
      ? 'Отличный спокойный темп и уверенность!'
      : speakerRole === 'son'
        ? 'Отличная динамика и живая реакция!'
        : 'Хорошая разговорная конструкция!';

  return {
    targetText: praises[language],
    transcription: secondaryExpr.transcription,
    russianText: isPersonal
      ? `${paceNote} (Оценка: ${score}/100). Продолжаем ваш персональный диалог (${langData.tasks[speakerRole]}).`
      : `${paceNote} (Оценка реплики: ${score}/100). Теперь AI-преподаватель обращается к участнику «${SPEAKER_NAMES[nextSpeaker]}» — ваша очередь продолжить диалог (${langData.tasks[nextSpeaker]}).`,
    isError: false,
    correctionData: null,
    score,
    nextSpeakerRole: nextSpeaker,
    source: 'local',
  };
}
