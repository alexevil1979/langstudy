import { prisma } from '@/lib/prisma';

export async function unlockAchievementForProfile(profileId: string, code: string) {
  const ach = await prisma.achievement.findUnique({ where: { code } });
  if (!ach) return null;

  const existing = await prisma.profileAchievement.findUnique({
    where: { profileId_achievementId: { profileId, achievementId: ach.id } },
  });
  if (existing) return null;

  await prisma.profileAchievement.create({
    data: { profileId, achievementId: ach.id },
  });

  await prisma.profile.update({
    where: { id: profileId },
    data: { points: { increment: ach.points } },
  });

  return ach;
}

export async function unlockAchievementForFamily(code: string) {
  const profiles = await prisma.profile.findMany({ select: { id: true } });
  const unlocked = [];
  for (const p of profiles) {
    const res = await unlockAchievementForProfile(p.id, code);
    if (res) unlocked.push(res);
  }
  return unlocked;
}
