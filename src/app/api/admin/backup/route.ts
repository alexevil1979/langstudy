import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin, sanitizeProfile } from '@/lib/auth';

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  try {
    const [settings, profiles, sessions, turns, stats, userVocabs, mistakes, assessments, profileAchievements] =
      await Promise.all([
        prisma.familySettings.findUnique({ where: { id: 'default' } }),
        prisma.profile.findMany(),
        prisma.lessonSession.findMany(),
        prisma.lessonTurn.findMany(),
        prisma.sessionParticipantStat.findMany(),
        prisma.userVocab.findMany(),
        prisma.mistakeRecord.findMany(),
        prisma.assessmentAttempt.findMany(),
        prisma.profileAchievement.findMany(),
      ]);

    const backup = {
      exportedAt: new Date().toISOString(),
      version: 1,
      settings: settings ? { ...settings, pinHash: undefined } : null,
      profiles: profiles.map((p) => sanitizeProfile(p)),
      sessions,
      turns,
      stats,
      userVocabs,
      mistakes,
      assessments,
      profileAchievements,
    };

    return new NextResponse(JSON.stringify(backup, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="family-academy-backup-${new Date().toISOString().slice(0, 10)}.json"`,
      },
    });
  } catch (err) {
    console.error('GET /api/admin/backup error:', err);
    return NextResponse.json({ error: 'Не удалось создать резервную копию' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  try {
    const payload = await req.json();
    if (!payload || payload.version !== 1 || !Array.isArray(payload.profiles)) {
      return NextResponse.json({ error: 'Неверный формат файла резервной копии' }, { status: 400 });
    }

    for (const p of payload.profiles) {
      if (!p.id) continue;
      await prisma.profile.update({
        where: { id: p.id },
        data: {
          name: p.name,
          bio: p.bio,
          pedagogicalNotes: p.pedagogicalNotes,
          speechRate: p.speechRate,
          levelEn: p.levelEn,
          targetEn: p.targetEn,
          levelTh: p.levelTh,
          targetTh: p.targetTh,
          levelZh: p.levelZh,
          targetZh: p.targetZh,
          points: p.points ?? 0,
          streakCount: p.streakCount ?? 0,
          totalMinutes: p.totalMinutes ?? 0,
          currentWeek: p.currentWeek ?? 1,
        },
      });
    }

    if (payload.settings) {
      await prisma.familySettings.update({
        where: { id: 'default' },
        data: {
          familyName: payload.settings.familyName,
          scheduleDays: payload.settings.scheduleDays,
          scheduleTime: payload.settings.scheduleTime,
          blockMinutes: payload.settings.blockMinutes,
          aiModel: payload.settings.aiModel,
          ttsModel: payload.settings.ttsModel,
          useGeminiTts: Boolean(payload.settings.useGeminiTts),
          economyMode: Boolean(payload.settings.economyMode),
          aiDifficulty: payload.settings.aiDifficulty,
          monthlyBudgetUsd: payload.settings.monthlyBudgetUsd,
          germanEnabled: Boolean(payload.settings.germanEnabled),
          currentWeek: payload.settings.currentWeek ?? 1,
        },
      });
    }

    return NextResponse.json({ ok: true, messageRu: 'Профили и настройки восстановлены из резервной копии.' });
  } catch (err) {
    console.error('POST /api/admin/backup error:', err);
    return NextResponse.json({ error: 'Ошибка восстановления из файла' }, { status: 500 });
  }
}
