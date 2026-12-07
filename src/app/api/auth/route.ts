import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  isSessionAuthenticated,
  verifyPin,
} from '@/lib/auth';

export async function GET() {
  try {
    const settings = await prisma.familySettings.findUnique({ where: { id: 'default' } });
    const requirePin = Boolean(settings?.requirePin && settings?.pinHash);
    const authenticated = !requirePin || (await isSessionAuthenticated());

    return NextResponse.json({
      requirePin,
      authenticated,
    });
  } catch (err) {
    console.error('GET /api/auth error:', err);
    return NextResponse.json({ requirePin: false, authenticated: true });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { pin } = (await req.json()) as { pin?: string };
    const settings = await prisma.familySettings.findUnique({ where: { id: 'default' } });

    if (!settings?.requirePin || !settings.pinHash) {
      return NextResponse.json({ ok: true, authenticated: true });
    }

    if (!pin || !verifyPin(pin, settings.pinHash)) {
      return NextResponse.json({ ok: false, error: 'Неверный семейный ПИН-код' }, { status: 401 });
    }

    const token = createSessionToken();
    const res = NextResponse.json({ ok: true, authenticated: true });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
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
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
