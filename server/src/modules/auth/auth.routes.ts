import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../lib/errors.js';
import { signAccessToken, generateRefreshToken, hashToken } from '../../lib/jwt.js';
import { validate } from '../../middleware/validate.js';
import { authenticate } from '../../middleware/auth.js';
import { authLimiter } from '../../middleware/rateLimit.js';
import type { Role } from '../../lib/roles.js';

const router = Router();

const credentials = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters')
});

const registerSchema = credentials.extend({
  name: z.string().min(1).max(120),
  phone: z.string().max(30).optional()
});

function publicUser(u: { id: string; email: string; name: string; role: string; phone: string | null; organizationId: string | null }) {
  return { id: u.id, email: u.email, name: u.name, role: u.role, phone: u.phone, organizationId: u.organizationId };
}

async function issueTokens(user: { id: string; email: string; role: string }) {
  const accessToken = signAccessToken({ sub: user.id, email: user.email, role: user.role as Role });
  const refresh = generateRefreshToken();
  await prisma.refreshToken.create({
    data: { tokenHash: refresh.hash, userId: user.id, expiresAt: refresh.expiresAt }
  });
  return { accessToken, refreshToken: refresh.token };
}

// Self-service registration is customer-only; staff accounts are created by admins.
router.post('/register', authLimiter, validate({ body: registerSchema }), async (req, res, next) => {
  try {
    const { email, password, name, phone } = req.body;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw ApiError.conflict('An account with this email already exists');
    const user = await prisma.user.create({
      data: { email, name, phone, role: 'CUSTOMER', passwordHash: await bcrypt.hash(password, 10) }
    });
    const tokens = await issueTokens(user);
    res.status(201).json({ user: publicUser(user), ...tokens });
  } catch (err) { next(err); }
});

router.post('/login', authLimiter, validate({ body: credentials }), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw ApiError.unauthorized('Invalid email or password');
    }
    if (!user.isActive) throw ApiError.forbidden('Account is deactivated');
    const tokens = await issueTokens(user);
    res.json({ user: publicUser(user), ...tokens });
  } catch (err) { next(err); }
});

// Rotating refresh: old token is revoked, a new pair is issued.
router.post('/refresh', validate({ body: z.object({ refreshToken: z.string().min(1) }) }), async (req, res, next) => {
  try {
    const tokenHash = hashToken(req.body.refreshToken);
    const stored = await prisma.refreshToken.findUnique({ where: { tokenHash }, include: { user: true } });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date() || !stored.user.isActive) {
      throw ApiError.unauthorized('Invalid refresh token');
    }
    await prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
    const tokens = await issueTokens(stored.user);
    res.json(tokens);
  } catch (err) { next(err); }
});

router.post('/logout', authenticate, validate({ body: z.object({ refreshToken: z.string().optional() }) }), async (req, res, next) => {
  try {
    if (req.body.refreshToken) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: hashToken(req.body.refreshToken), userId: req.user!.id },
        data: { revokedAt: new Date() }
      });
    }
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.get('/me', authenticate, async (req, res) => {
  res.json({ user: req.user });
});

export default router;
