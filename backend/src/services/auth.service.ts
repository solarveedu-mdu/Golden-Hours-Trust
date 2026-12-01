import { createHash, randomBytes } from 'node:crypto';
import type { AdminUser } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { verifyPassword } from '../utils/password.js';

export const SESSION_COOKIE = 'ght_admin';
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
const ttlMs = () => env.ADMIN_SESSION_HOURS * 3600_000;

// A real hash so failed lookups take the same time as wrong passwords (prevents user enumeration by timing).
const DUMMY_HASH = 'scrypt$AAAAAAAAAAAAAAAAAAAAAA==$' + Buffer.alloc(64).toString('base64');

export async function authenticate(email: string, password: string) {
  const user = await prisma.adminUser.findUnique({ where: { email: email.toLowerCase() } });
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok || !user.isActive) return null;
  return user;
}

export async function createSession(userId: number, meta: { ip?: string; userAgent?: string }) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + ttlMs());
  await prisma.adminSession.create({
    data: { id: sha256(token), userId, expiresAt, ip: meta.ip?.slice(0, 64), userAgent: meta.userAgent?.slice(0, 255) },
  });
  await prisma.adminUser.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  // Opportunistic cleanup of expired sessions.
  void prisma.adminSession.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => undefined);
  return { token, expiresAt };
}

/** Resolve a session token to an active admin. Sliding expiry: extended when more than half used. */
export async function resolveSession(token: string | undefined): Promise<AdminUser | null> {
  if (!token || token.length > 100) return null;
  const session = await prisma.adminSession.findUnique({ where: { id: sha256(token) }, include: { user: true } });
  if (!session || session.expiresAt < new Date() || !session.user.isActive) return null;
  if (session.expiresAt.getTime() - Date.now() < ttlMs() / 2) {
    await prisma.adminSession.update({ where: { id: session.id }, data: { expiresAt: new Date(Date.now() + ttlMs()) } });
  }
  return session.user;
}

export const destroySession = (token: string) => prisma.adminSession.deleteMany({ where: { id: sha256(token) } });
export const destroyUserSessions = (userId: number, exceptToken?: string) =>
  prisma.adminSession.deleteMany({ where: { userId, ...(exceptToken ? { id: { not: sha256(exceptToken) } } : {}) } });

export const publicAdmin = (u: AdminUser) => ({ id: u.id, name: u.name, email: u.email, role: u.role, lastLoginAt: u.lastLoginAt });
