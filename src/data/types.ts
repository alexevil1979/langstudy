export type LanguageCode = 'en' | 'th' | 'zh';
export type ProfileRole = 'father' | 'son' | 'mother';

export interface ExpressionItem {
  original: string;
  transcription: string;
  toneInfo?: string;
  translationRu: string;
  exampleSentence: string;
  exampleTranslationRu: string;
  dialogueExample?: string;
  readingNoteRu?: string;
  category?: string;
}

export interface DialogueLine {
  speaker: 'AI' | 'Мать' | 'Сын' | 'Отец';
  text: string;
  transcription: string;
  translationRu: string;
}

export interface ParticipantTasks {
  mother: string;
  son: string;
  father: string;
}

export interface LanguageWeekData {
  topic: string;
  objectives: string[];
  grammarOrPhoneticsNoteRu: string;
  expressions: ExpressionItem[];
  dialogue: DialogueLine[];
  audioScript: string;
  tasks: ParticipantTasks;
  optionalReview: string;
  masteryCriteria: string[];
}

export interface FamilyQuizItem {
  questionRu: string;
  targetLang: LanguageCode;
  expectedHint: string;
}

export interface JointScenarioData {
  title: string;
  settingRu: string;
  aiRoleRu: string;
  roles: ParticipantTasks;
  twists: string[];
  familyQuiz: FamilyQuizItem[];
}

export interface CurriculumWeekInput {
  weekNumber: number;
  moduleNumber: number;
  moduleTitle: string;
  title: string;
  isDetailed: boolean;
  isCheckpoint: boolean;
  enData: LanguageWeekData;
  thData: LanguageWeekData;
  zhData: LanguageWeekData;
  jointScenario: JointScenarioData;
}

export interface ScenarioStarterPhrase {
  original: string;
  transcription: string;
  toneInfo?: string;
  translationRu: string;
}

export interface ScenarioInput {
  slug: string;
  titleRu: string;
  category: string;
  difficulty: number;
  descriptionRu: string;
  settingRu: string;
  aiRoleRu: string;
  roles: ParticipantTasks;
  twists: string[];
  starterPhrases: Record<LanguageCode, ScenarioStarterPhrase[]>;
}
