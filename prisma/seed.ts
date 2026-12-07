import { PrismaClient } from '@prisma/client';
import { INITIAL_PROFILES } from '../src/data/profiles';
import { DETAILED_WEEKS_1_TO_12 } from '../src/data/curriculum-weeks-1-12';
import { WEEKS_13_TO_104 } from '../src/data/curriculum-weeks-13-104';
import { SCENARIOS } from '../src/data/scenarios';
import { INITIAL_ACHIEVEMENTS } from '../src/data/achievements';
import { CurriculumWeekInput } from '../src/data/types';
import { hashPassword } from '../src/lib/auth';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding FAMILY LANGUAGE ACADEMY database...');

  // 1. Family Settings
  await prisma.familySettings.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      familyName: 'Семья Академии',
      scheduleDays: JSON.stringify([1, 3, 5]), // Пн, Ср, Пт
      scheduleTime: '19:00',
      blockMinutes: 30,
      aiModel: 'gemini-3.5-flash-lite',
      ttsModel: 'gemini-3.8-flash-tts',
      useGeminiTts: false,
      economyMode: false,
      aiDifficulty: 'adaptive',
      monthlyBudgetUsd: 5.0,
      requirePin: false,
      germanEnabled: false,
      currentWeek: 1,
    },
  });

  // 2. Three Profiles (Father, Son, Mother)
  const usernameMap: Record<'father' | 'son' | 'mother', string> = {
    father: 'papa',
    son: 'son',
    mother: 'mama',
  };
  for (const p of INITIAL_PROFILES) {
    const existing = await prisma.profile.findUnique({ where: { id: p.id } });
    const defaultLocalPass = hashPassword(
      process.env.SEED_DEFAULT_PASSWORD || `dev-${usernameMap[p.id]}-local`
    );
    await prisma.profile.upsert({
      where: { id: p.id },
      update: {
        username: usernameMap[p.id],
        isAdmin: p.id === 'father',
        ...(existing?.passwordHash ? {} : { passwordHash: defaultLocalPass }),
        name: p.name,
        avatarEmoji: p.avatarEmoji,
        accentColor: p.accentColor,
        bio: p.bio,
        pedagogicalNotes: p.pedagogicalNotes,
        speechRate: p.speechRate,
        targetEn: p.targetEn,
        targetTh: p.targetTh,
        targetZh: p.targetZh,
      },
      create: {
        id: p.id,
        role: p.role,
        username: usernameMap[p.id],
        passwordHash: defaultLocalPass,
        isAdmin: p.id === 'father',
        name: p.name,
        avatarEmoji: p.avatarEmoji,
        accentColor: p.accentColor,
        bio: p.bio,
        pedagogicalNotes: p.pedagogicalNotes,
        speechRate: p.speechRate,
        levelEn: p.levelEn,
        targetEn: p.targetEn,
        levelTh: p.levelTh,
        targetTh: p.targetTh,
        levelZh: p.levelZh,
        targetZh: p.targetZh,
        points: 0,
        streakCount: 0,
        totalMinutes: 0,
      },
    });
  }

  // 3. All 104 Curriculum Weeks
  const allWeeks: CurriculumWeekInput[] = [...DETAILED_WEEKS_1_TO_12, ...WEEKS_13_TO_104];
  if (allWeeks.length !== 104) {
    throw new Error(`Expected 104 weeks, got ${allWeeks.length}`);
  }

  for (const w of allWeeks) {
    await prisma.curriculumWeek.upsert({
      where: { weekNumber: w.weekNumber },
      update: {
        moduleNumber: w.moduleNumber,
        moduleTitle: w.moduleTitle,
        title: w.title,
        isDetailed: w.isDetailed,
        isCheckpoint: w.isCheckpoint,
        enData: JSON.stringify(w.enData),
        thData: JSON.stringify(w.thData),
        zhData: JSON.stringify(w.zhData),
        jointScenario: JSON.stringify(w.jointScenario),
      },
      create: {
        weekNumber: w.weekNumber,
        moduleNumber: w.moduleNumber,
        moduleTitle: w.moduleTitle,
        title: w.title,
        isDetailed: w.isDetailed,
        isCheckpoint: w.isCheckpoint,
        enData: JSON.stringify(w.enData),
        thData: JSON.stringify(w.thData),
        zhData: JSON.stringify(w.zhData),
        jointScenario: JSON.stringify(w.jointScenario),
      },
    });
  }

  // 4. Vocabulary Words from Weeks 1-12 (plus starter Week 13-16)
  const existingVocabCount = await prisma.vocabWord.count();
  if (existingVocabCount === 0) {
    const createdWordIdsByWeek: { id: string; weekNumber: number }[] = [];
    for (const w of DETAILED_WEEKS_1_TO_12) {
      const langSets: Array<['en' | 'th' | 'zh', typeof w.enData.expressions]> = [
        ['en', w.enData.expressions],
        ['th', w.thData.expressions],
        ['zh', w.zhData.expressions],
      ];
      for (const [lang, list] of langSets) {
        for (const expr of list) {
          const created = await prisma.vocabWord.create({
            data: {
              language: lang,
              weekNumber: w.weekNumber,
              original: expr.original,
              translationRu: expr.translationRu,
              transcription: expr.transcription,
              toneInfo: expr.toneInfo ?? null,
              exampleSentence: expr.exampleSentence,
              exampleTranslationRu: expr.exampleTranslationRu,
              dialogueExample: expr.dialogueExample ?? null,
              category: expr.category ?? 'general',
              difficulty: w.weekNumber <= 4 ? 1 : w.weekNumber <= 8 ? 2 : 3,
            },
          });
          createdWordIdsByWeek.push({ id: created.id, weekNumber: w.weekNumber });
        }
      }
    }

    // Give each profile initial SRS cards for Week 1 & Week 2 so dictionary & review work immediately
    const starterWords = createdWordIdsByWeek.filter((w) => w.weekNumber <= 2);
    for (const p of INITIAL_PROFILES) {
      for (const sw of starterWords) {
        await prisma.userVocab.upsert({
          where: { profileId_wordId: { profileId: p.id, wordId: sw.id } },
          update: {},
          create: {
            profileId: p.id,
            wordId: sw.id,
            status: 'new',
            easeFactor: 2.5,
            intervalDays: 0,
            repetitions: 0,
            lapses: 0,
            nextReviewAt: new Date(),
          },
        });
      }
    }
  }

  // 5. Real-Life Scenarios (15)
  for (const s of SCENARIOS) {
    await prisma.scenario.upsert({
      where: { slug: s.slug },
      update: {
        titleRu: s.titleRu,
        category: s.category,
        difficulty: s.difficulty,
        descriptionRu: s.descriptionRu,
        settingRu: s.settingRu,
        aiRoleRu: s.aiRoleRu,
        rolesJson: JSON.stringify(s.roles),
        twistsJson: JSON.stringify(s.twists),
        starterPhrasesJson: JSON.stringify(s.starterPhrases),
      },
      create: {
        slug: s.slug,
        titleRu: s.titleRu,
        category: s.category,
        difficulty: s.difficulty,
        descriptionRu: s.descriptionRu,
        settingRu: s.settingRu,
        aiRoleRu: s.aiRoleRu,
        rolesJson: JSON.stringify(s.roles),
        twistsJson: JSON.stringify(s.twists),
        starterPhrasesJson: JSON.stringify(s.starterPhrases),
      },
    });
  }

  // 6. Achievements (14)
  for (const a of INITIAL_ACHIEVEMENTS) {
    await prisma.achievement.upsert({
      where: { code: a.code },
      update: {
        titleRu: a.titleRu,
        descriptionRu: a.descriptionRu,
        icon: a.icon,
        points: a.points,
        scope: a.scope,
      },
      create: {
        code: a.code,
        titleRu: a.titleRu,
        descriptionRu: a.descriptionRu,
        icon: a.icon,
        points: a.points,
        scope: a.scope,
      },
    });
  }

  const [weeksCount, profilesCount, vocabCount, scenariosCount, achievementsCount] =
    await Promise.all([
      prisma.curriculumWeek.count(),
      prisma.profile.count(),
      prisma.vocabWord.count(),
      prisma.scenario.count(),
      prisma.achievement.count(),
    ]);

  console.log('Seed complete:', {
    weeksCount,
    profilesCount,
    vocabCount,
    scenariosCount,
    achievementsCount,
  });
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
