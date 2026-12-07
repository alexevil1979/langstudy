import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  SESSION_COOKIE_NAME,
  createUserSessionToken,
  getCurrentAuthUser,
  verifyPassword,
} from '@/lib/auth';

export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    return NextResponse.json({
      authenticated: Boolean(user),
      user,
    });
  } catch (err) {
    console.error('GET /api/auth error:', err);
    return NextResponse.json({ authenticated: false, user: null }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      username?: string;
      password?: string;
    };

    const username = (body.username || '').trim().toLowerCase();
    const password = (body.password || '').trim();

    if (!username || !password) {
      return NextResponse.json(
        { ok: false, error: 'Введите логин и пароль' },
        { status: 400 }
      );
    }

    const profile = await prisma.profile.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        passwordHash: true,
        name: true,
        avatarEmoji: true,
        isAdmin: true,
      },
    });

    if (!profile || !profile.passwordHash || !verifyPassword(password, profile.passwordHash)) {
      return NextResponse.json(
        { ok: false, error: 'Неверный логин или пароль' },
        { status: 401 }
      );
    }

    const token = createUserSessionToken(profile.id, Boolean(profile.isAdmin));
    const user = {
      profileId: profile.id as 'father' | 'son' | 'mother',
      username: profile.username || profile.id,
      name: profile.name,
      avatarEmoji: profile.avatarEmoji,
      isAdmin: Boolean(profile.isAdmin),
    };

    const res = NextResponse.json({ ok: true, authenticated: true, user });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
    });
    return res;
  } catch (err) {
    console.error('POST /api/auth error:', err);
    return NextResponse.json({ error: 'Ошибка авторизации' }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, authenticated: false });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
