import { describe, it, expect, beforeAll } from 'vitest';
import { setupApp, PASSWORD } from './helpers.js';

let ctx: Awaited<ReturnType<typeof setupApp>>;

beforeAll(async () => { ctx = await setupApp(); });

describe('auth', () => {
  const email = 'newuser@test.com';

  it('registers a customer and returns tokens', async () => {
    const res = await ctx.request.post('/api/v1/auth/register')
      .send({ email, password: PASSWORD, name: 'New User' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('CUSTOMER');
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
  });

  it('rejects duplicate registration', async () => {
    const res = await ctx.request.post('/api/v1/auth/register')
      .send({ email, password: PASSWORD, name: 'Dup' });
    expect(res.status).toBe(409);
  });

  it('rejects weak passwords', async () => {
    const res = await ctx.request.post('/api/v1/auth/register')
      .send({ email: 'weak@test.com', password: 'short', name: 'Weak' });
    expect(res.status).toBe(400);
  });

  it('logs in and accesses /me', async () => {
    const login = await ctx.request.post('/api/v1/auth/login').send({ email, password: PASSWORD });
    expect(login.status).toBe(200);
    const me = await ctx.request.get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${login.body.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(email);
  });

  it('rejects wrong password', async () => {
    const res = await ctx.request.post('/api/v1/auth/login').send({ email, password: 'WrongPass1!' });
    expect(res.status).toBe(401);
  });

  it('rotates refresh tokens and revokes the old one', async () => {
    const login = await ctx.request.post('/api/v1/auth/login').send({ email, password: PASSWORD });
    const first = login.body.refreshToken;
    const refreshed = await ctx.request.post('/api/v1/auth/refresh').send({ refreshToken: first });
    expect(refreshed.status).toBe(200);
    const reuse = await ctx.request.post('/api/v1/auth/refresh').send({ refreshToken: first });
    expect(reuse.status).toBe(401);
  });

  it('rejects unauthenticated access to protected routes', async () => {
    const res = await ctx.request.get('/api/v1/orders');
    expect(res.status).toBe(401);
  });
});
