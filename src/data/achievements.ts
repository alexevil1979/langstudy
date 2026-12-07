export interface SeedAchievement {
  code: string;
  titleRu: string;
  descriptionRu: string;
  icon: string;
  points: number;
  scope: 'personal' | 'family';
}

export const INITIAL_ACHIEVEMENTS: SeedAchievement[] = [
  {
    code: 'first_joint_lesson',
    titleRu: 'Первый семейный урок',
    descriptionRu: 'Завершить первое совместное 90-минутное занятие в полном составе.',
    icon: '🎉',
    points: 50,
    scope: 'family',
  },
  {
    code: 'three_languages_one_day',
    titleRu: 'Трёхъязычный марафон',
    descriptionRu: 'Пройти в одном уроке блоки английского, тайского и китайского языков.',
    icon: '🌏',
    points: 40,
    scope: 'family',
  },
  {
    code: 'first_voice_reply',
    titleRu: 'Живой голос',
    descriptionRu: 'Записать и проанализировать свой первый голосовой ответ на занятии.',
    icon: '🎙️',
    points: 20,
    scope: 'personal',
  },
  {
    code: 'tone_explorer_th',
    titleRu: 'Слух к тайским тонам',
    descriptionRu: 'Успешно отработать не менее 5 тайских фраз с правильным указанием тона.',
    icon: '🔔',
    points: 30,
    scope: 'personal',
  },
  {
    code: 'pinyin_pioneer_zh',
    titleRu: 'Первооткрыватель Pinyin',
    descriptionRu: 'Освоить первые 10 китайских слов с иероглифами и тонами.',
    icon: '🏮',
    points: 30,
    scope: 'personal',
  },
  {
    code: 'srs_helper',
    titleRu: 'Умное повторение',
    descriptionRu: 'Провести необязательную 5–10 минутную тренировку по интервальному повторению.',
    icon: '🧠',
    points: 25,
    scope: 'personal',
  },
  {
    code: 'mistake_conqueror',
    titleRu: 'Работа над ошибками',
    descriptionRu: 'Разобрать и закрыть 3 слабых места из личной истории ошибок.',
    icon: '🛠️',
    points: 35,
    scope: 'personal',
  },
  {
    code: 'roleplay_team',
    titleRu: 'Команда в действии',
    descriptionRu: 'Разыграть совместный жизненный сценарий со сменой ролей и неожиданным поворотом.',
    icon: '🎭',
    points: 45,
    scope: 'family',
  },
  {
    code: 'weekly_trio',
    titleRu: 'Неделя по плану (3×90)',
    descriptionRu: 'Выполнить все 3 совместных занятия за одну учебную неделю.',
    icon: '📅',
    points: 60,
    scope: 'family',
  },
  {
    code: 'checkpoint_passed',
    titleRu: 'Разговорное испытание',
    descriptionRu: 'Пройти контрольное разговорное испытание каждые 4 недели.',
    icon: '🏆',
    points: 70,
    scope: 'personal',
  },
  {
    code: 'gentle_confidence',
    titleRu: 'Уверенный старт',
    descriptionRu: 'Ответить в живом диалоге без страха ошибок и получить похвалу преподавателя.',
    icon: '🌱',
    points: 30,
    scope: 'personal',
  },
  {
    code: 'vocab_50',
    titleRu: 'Первые 50 слов',
    descriptionRu: 'Перевести 50 слов и выражений в статус «Изучается» или «Освоено».',
    icon: '📚',
    points: 50,
    scope: 'personal',
  },
  {
    code: 'streak_4_sessions',
    titleRu: 'Ритм семьи',
    descriptionRu: 'Поддержать серию из 4 совместных занятий подряд без пропусков.',
    icon: '🔥',
    points: 55,
    scope: 'family',
  },
  {
    code: 'scenario_master',
    titleRu: 'Практик реальной жизни',
    descriptionRu: 'Отработать 3 различных жизненных сценария из библиотеки ситуаций.',
    icon: '🧭',
    points: 45,
    scope: 'personal',
  },
];
