process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'file:./test.db';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789abcdef';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789abcdef';

import { execSync } from 'node:child_process';
import supertest from 'supertest';
import bcrypt from 'bcryptjs';

export async function setupApp() {
  execSync('npx prisma db push --force-reset --skip-generate', {
    cwd: new URL('..', import.meta.url).pathname,
    env: { ...process.env },
    stdio: 'pipe'
  });
  const { createApp } = await import('../src/app.js');
  const { prisma } = await import('../src/lib/prisma.js');
  return { request: supertest(createApp()), prisma };
}

export const PASSWORD = 'Str0ngPass!';

export async function createUser(
  prisma: Awaited<ReturnType<typeof setupApp>>['prisma'],
  role: string,
  email = `${role.toLowerCase()}@test.com`
) {
  return prisma.user.create({
    data: { email, name: `${role} user`, role, passwordHash: await bcrypt.hash(PASSWORD, 4) }
  });
}

export async function login(request: ReturnType<typeof supertest>, email: string) {
  const res = await request.post('/api/v1/auth/login').send({ email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`login failed for ${email}: ${JSON.stringify(res.body)}`);
  return res.body.accessToken as string;
}

export function futureDate(hours = 24) {
  return new Date(Date.now() + hours * 3600 * 1000).toISOString();
}
