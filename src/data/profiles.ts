export interface SeedProfile {
  id: 'father' | 'son' | 'mother';
  role: 'father' | 'son' | 'mother';
  name: string;
  avatarEmoji: string;
  accentColor: string;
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

export const INITIAL_PROFILES: SeedProfile[] = [
  {
    id: 'father',
    role: 'father',
    name: 'Отец',
    avatarEmoji: '👨‍💻',
    accentColor: '#2563eb',
    bio: 'Технический английский, читает документацию, частично говорит. Тайский и китайский — с нуля.',
    pedagogicalNotes:
      'Развивать свободную разговорную речь, естественные идиомы, понимание на слух в нормальном темпе и переговорные конструкции. В тайском и китайском — системное освоение тонов и разговорной практики.',
    speechRate: 1.0,
    levelEn: 'A2+',
    targetEn: 'B1–B2',
    levelTh: 'A0',
    targetTh: 'A2–B1',
    levelZh: 'A0',
    targetZh: 'A2–B1',
  },
  {
    id: 'son',
    role: 'son',
    name: 'Сын',
    avatarEmoji: '🧑‍🚀',
    accentColor: '#7c3aed',
    bio: 'Английский чуть выше 8 класса российской школы (базовая грамматика и словарь, мало разговорной практики). Тайский и китайский — с нуля.',
    pedagogicalNotes:
      'Больше игровых сценариев, динамики, интересных тем, практических ситуаций, коротких ясных объяснений и постепенного усложнения. Минимум скучной теории.',
    speechRate: 0.95,
    levelEn: 'A2',
    targetEn: 'B1–B2',
    levelTh: 'A0',
    targetTh: 'A2–B1',
    levelZh: 'A0',
    targetZh: 'A2–B1',
  },
  {
    id: 'mother',
    role: 'mother',
    name: 'Мать',
    avatarEmoji: '🌸',
    accentColor: '#059669',
    bio: 'Английский, тайский и китайский — практически с абсолютного нуля. Ранее изучала немецкий язык.',
    pedagogicalNotes:
      'Обучение с абсолютного нуля, очень понятные доброжелательные объяснения на русском, медленный темп речи (0.75×), много повторения, небольшое количество новых слов за один шаг, никакого экзаменационного давления. Полноценная участница диалога.',
    speechRate: 0.75,
    levelEn: 'A0',
    targetEn: 'A2–B1',
    levelTh: 'A0',
    targetTh: 'A2–B1',
    levelZh: 'A0',
    targetZh: 'A2–B1',
  },
];

export const LANGUAGE_META = {
  en: {
    code: 'en' as const,
    nameRu: 'Английский',
    nativeName: 'English',
    flag: '🇬🇧',
    bcp47: 'en-US',
    color: 'blue',
    focusRu: 'Живая разговорная речь, естественные связки, аудирование и спонтанные диалоги',
  },
  th: {
    code: 'th' as const,
    nameRu: 'Тайский',
    nativeName: 'ภาษาไทย',
    flag: '🇹🇭',
    bcp47: 'th-TH',
    color: 'amber',
    focusRu: '5 тонов, долгие и краткие гласные, постепенное чтение письма и вежливые частицы ครับ/ค่ะ',
  },
  zh: {
    code: 'zh' as const,
    nameRu: 'Китайский (Путунхуа)',
    nativeName: '中文 (普通话)',
    flag: '🇨🇳',
    bcp47: 'zh-CN',
    color: 'rose',
    focusRu: 'Pinyin, инициали и финали, 4 тона + нейтральный тон и первые иероглифы',
  },
};
