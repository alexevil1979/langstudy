import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const COOKIE_NAME = 'fla_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface AuthSessionUser {
  profileId: 'father' | 'son' | 'mother';
  username: string;
  name: string;
  avatarEmoji: string;
  isAdmin: boolean;
}

function getSecret(): string {
  return process.env.SESSION_SECRET || 'family-academy-default-local-secret';
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expected] = parts;
  const derived = crypto.scryptSync(password, salt, 32).toString('hex');
  const a = Buffer.from(derived, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// Backwards-compatible aliases
export const hashPin = hashPassword;
export const verifyPin = verifyPassword;

export function createUserSessionToken(profileId: string, isAdmin: boolean): string {
  const payload = Buffer.from(
    JSON.stringify({
      profileId,
      isAdmin,
      issuedAt: Date.now(),
    }),
    'utf8'
  ).toString('base64url');

  const sig = crypto.createHmac('sha256', getSecret()).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifyUserSessionToken(
  token: string | undefined
): { profileId: string; isAdmin: boolean; issuedAt: number } | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  const expected = crypto.createHmac('sha256', getSecret()).update(payloadB64).digest('hex');
  const a = Buffer.from(sig, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      profileId?: string;
      isAdmin?: boolean;
      issuedAt?: number;
    };
    if (!parsed.profileId || typeof parsed.issuedAt !== 'number') return null;
    const ageMs = Date.now() - parsed.issuedAt;
    if (ageMs < 0 || ageMs > SESSION_TTL_MS) return null;
    return {
      profileId: parsed.profileId,
      isAdmin: Boolean(parsed.isAdmin),
      issuedAt: parsed.issuedAt,
    };
  } catch {
    return null;
  }
}

export async function getCurrentAuthUser(): Promise<AuthSessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  const parsed = verifyUserSessionToken(token);
  if (!parsed) return null;

  const profile = await prisma.profile.findUnique({
    where: { id: parsed.profileId },
    select: {
      id: true,
      username: true,
      name: true,
      avatarEmoji: true,
      isAdmin: true,
    },
  });
  if (!profile) return null;

  return {
    profileId: profile.id as 'father' | 'son' | 'mother',
    username: profile.username || profile.id,
    name: profile.name,
    avatarEmoji: profile.avatarEmoji,
    isAdmin: Boolean(profile.isAdmin),
  };
}

export async function isSessionAuthenticated(): Promise<boolean> {
  const user = await getCurrentAuthUser();
  return Boolean(user);
}

export async function requireAuth(): Promise<
  { user: AuthSessionUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getCurrentAuthUser();
  if (!user) {
    return {
      error: NextResponse.json(
        { error: 'Требуется авторизация (войдите со своим логином и паролем)' },
        { status: 401 }
      ),
    };
  }
  return { user };
}

export async function requireAdmin(): Promise<
  { user: AuthSessionUser; error?: never } | { user?: never; error: NextResponse }
> {
  const auth = await requireAuth();
  if (auth.error) return auth;
  if (!auth.user.isAdmin) {
    return {
      error: NextResponse.json(
        { error: 'Доступ запрещён: настройки и управление доступны только администратору (Отец)' },
        { status: 403 }
      ),
    };
  }
  return { user: auth.user };
}

export function sanitizeProfile<T extends { passwordHash?: string | null }>(
  profile: T
): Omit<T, 'passwordHash'> {
  const { passwordHash: _removed, ...rest } = profile;
  return rest;
}

export const SESSION_COOKIE_NAME = COOKIE_NAME;
