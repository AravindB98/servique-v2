import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { validate } from '../../middleware/validate.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

const router = Router();

// --- Public browsing -------------------------------------------------------

router.get('/categories', async (_req, res, next) => {
  try {
    const categories = await prisma.serviceCategory.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      include: { _count: { select: { services: true } } }
    });
    res.json({ categories });
  } catch (err) { next(err); }
});

const listQuery = z.object({
  categoryId: z.string().optional(),
  q: z.string().max(100).optional()
});

router.get('/services', validate({ query: listQuery }), async (req, res, next) => {
  try {
    const { categoryId, q } = req.query as z.infer<typeof listQuery>;
    const services = await prisma.service.findMany({
      where: {
        isActive: true,
        ...(categoryId ? { categoryId } : {}),
        ...(q ? { name: { contains: q } } : {})
      },
      include: {
        category: { select: { id: true, name: true } },
        organization: { select: { id: true, name: true } }
      },
      orderBy: { name: 'asc' }
    });
    res.json({ services });
  } catch (err) { next(err); }
});

router.get('/organizations', async (_req, res, next) => {
  try {
    const organizations = await prisma.organization.findMany({
      include: { enterprise: { select: { name: true, type: true } } },
      orderBy: { name: 'asc' }
    });
    res.json({ organizations });
  } catch (err) { next(err); }
});

// --- Management (service manager / admin) ----------------------------------

const manage = [authenticate, requireRole('SERVICE_MANAGER', 'SYSTEM_ADMIN')] as const;

const categoryBody = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  isActive: z.boolean().optional()
});

router.post('/categories', ...manage, validate({ body: categoryBody }), async (req, res, next) => {
  try {
    const category = await prisma.serviceCategory.create({ data: req.body });
    res.status(201).json({ category });
  } catch (err) { next(err); }
});

router.patch('/categories/:id', ...manage, validate({ body: categoryBody.partial() }), async (req, res, next) => {
  try {
    const category = await prisma.serviceCategory.update({ where: { id: req.params.id }, data: req.body });
    res.json({ category });
  } catch (err) { next(err); }
});

const serviceBody = z.object({
  name: z.string().min(1).max(160),
  description: z.string().max(1000).optional(),
  priceCents: z.number().int().positive(),
  durationMins: z.number().int().positive(),
  categoryId: z.string(),
  organizationId: z.string().optional(),
  isActive: z.boolean().optional()
});

router.post('/services', ...manage, validate({ body: serviceBody }), async (req, res, next) => {
  try {
    const service = await prisma.service.create({ data: req.body });
    res.status(201).json({ service });
  } catch (err) { next(err); }
});

router.patch('/services/:id', ...manage, validate({ body: serviceBody.partial() }), async (req, res, next) => {
  try {
    const service = await prisma.service.update({ where: { id: req.params.id }, data: req.body });
    res.json({ service });
  } catch (err) { next(err); }
});

// Soft delete keeps historical orders intact.
router.delete('/services/:id', ...manage, async (req, res, next) => {
  try {
    await prisma.service.update({ where: { id: req.params.id }, data: { isActive: false } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

export default router;
