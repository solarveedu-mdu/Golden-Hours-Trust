/**
 * Create (or reset the password of) an admin user from the command line.
 *
 *   npm run admin:create -- --email you@example.org --name "Your Name" [--role SUPER_ADMIN|EDITOR]
 *
 * The password is read from the ADMIN_PASSWORD environment variable, or SEED_ADMIN_PASSWORD,
 * so it never appears in shell history as an argument.
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { hashPassword, PASSWORD_HINT, PASSWORD_RULE } from '../src/utils/password.js';

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
};

const email = (arg('email') ?? process.env.SEED_ADMIN_EMAIL ?? '').trim().toLowerCase();
const name = arg('name') ?? process.env.SEED_ADMIN_NAME ?? 'Site Administrator';
const role = (arg('role') ?? 'SUPER_ADMIN') as 'SUPER_ADMIN' | 'EDITOR';
const password = process.env.ADMIN_PASSWORD ?? process.env.SEED_ADMIN_PASSWORD ?? '';

if (!/^\S+@\S+\.\S+$/.test(email)) {
  console.error('Provide a valid --email');
  process.exit(1);
}
if (!PASSWORD_RULE.test(password)) {
  console.error(`Set ADMIN_PASSWORD in the environment. ${PASSWORD_HINT}.`);
  process.exit(1);
}
if (!['SUPER_ADMIN', 'EDITOR'].includes(role)) {
  console.error('--role must be SUPER_ADMIN or EDITOR');
  process.exit(1);
}

const prisma = new PrismaClient();
const passwordHash = await hashPassword(password);
const user = await prisma.adminUser.upsert({
  where: { email },
  update: { passwordHash, isActive: true },
  create: { email, name, role, passwordHash },
});
await prisma.adminSession.deleteMany({ where: { userId: user.id } });
console.info(`✅ Admin ready: ${user.email} (${user.role}). Sign in at /admin`);
await prisma.$disconnect();
