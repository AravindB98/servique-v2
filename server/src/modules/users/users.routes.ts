import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../lib/errors.js';
import { validate } from '../../middleware/validate.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { ROLES } from '../../lib/roles.js';

const router = Router();
router.use(authenticate);

const select = {
  id: true, email: true, name: true, phone: true, role: true,
  isActive: true, organizationId: true, createdAt: true,
  organization: { select: { id: true, name: true } }
};

// Supervisors need the agent list to assign orders.
router.get('/agents', requireRole('SUPERVISOR', 'SYSTEM_ADMIN'), async (_req, res, next) => {
  try {
    const agents = await prisma.user.findMany({
      where: { role: 'SERVICE_AGENT', isActive: true },
      select,
      orderBy: { name: 'asc' }
    });
    res.json({ agents });
  } catch (err) { next(err); }
});

router.use(requireRole('SYSTEM_ADMIN'));

router.get('/', async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({ select, orderBy: { createdAt: 'desc' } });
    res.json({ users });
  } catch (err) { next(err); }
});

const createSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(8),
  name: z.string().min(1).max(120),
  phone: z.string().max(30).optional(),
  role: z.enum(ROLES),
  organizationId: z.string().optional()
});

router.post('/', validate({ body: createSchema }), async (req, res, next) => {
  try {
    const { password, ...rest } = req.body;
    const user = await prisma.user.create({
      data: { ...rest, passwordHash: await bcrypt.hash(password, 10) },
      select
    });
    res.status(201).json({ user });
  } catch (err) { next(err); }
});

const updateSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  phone: z.string().max(30).optional(),
  role: z.enum(ROLES).optional(),
  organizationId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).optional()
});

router.patch('/:id', validate({ body: updateSchema }), async (req, res, next) => {
  try {
    const { password, ...rest } = req.body;
    const data: Record<string, unknown> = { ...rest };
    if (password) data.passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.update({ where: { id: req.params.id }, data, select });
    res.json({ user });
  } catch (err) { next(err); }
});

// Soft delete: deactivate instead of removing, preserving order history.
router.delete('/:id', async (req, res, next) => {
  try {
    if (req.params.id === req.user!.id) throw ApiError.badRequest('Cannot deactivate your own account');
    await prisma.user.update({ where: { id: req.params.id }, data: { isActive: false } });
    await prisma.refreshToken.updateMany({ where: { userId: req.params.id }, data: { revokedAt: new Date() } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

export default router;
