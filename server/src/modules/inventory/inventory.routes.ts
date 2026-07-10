import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../lib/errors.js';
import { validate } from '../../middleware/validate.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

const router = Router();
router.use(authenticate);

const viewers = ['INVENTORY_MANAGER', 'SERVICE_MANAGER', 'SYSTEM_ADMIN'] as const;

router.get('/items', requireRole(...viewers), async (_req, res, next) => {
  try {
    const items = await prisma.inventoryItem.findMany({ orderBy: { name: 'asc' } });
    res.json({ items });
  } catch (err) { next(err); }
});

const itemBody = z.object({
  name: z.string().min(1).max(160),
  unit: z.string().max(30).optional(),
  quantity: z.number().int().min(0),
  reorderThreshold: z.number().int().min(0).optional(),
  organizationId: z.string().optional()
});

const manage = [requireRole('INVENTORY_MANAGER', 'SYSTEM_ADMIN')] as const;

router.post('/items', ...manage, validate({ body: itemBody }), async (req, res, next) => {
  try {
    const item = await prisma.inventoryItem.create({ data: req.body });
    res.status(201).json({ item });
  } catch (err) { next(err); }
});

router.patch('/items/:id', ...manage, validate({ body: itemBody.partial() }), async (req, res, next) => {
  try {
    const item = await prisma.inventoryItem.update({ where: { id: req.params.id }, data: req.body });
    res.json({ item });
  } catch (err) { next(err); }
});

router.delete('/items/:id', ...manage, async (req, res, next) => {
  try {
    const pending = await prisma.inventoryRequest.count({
      where: { itemId: req.params.id, status: 'PENDING' }
    });
    if (pending > 0) throw ApiError.conflict('Item has pending requests');
    await prisma.inventoryRequest.deleteMany({ where: { itemId: req.params.id } });
    await prisma.inventoryItem.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// --- Requests: service managers request stock, inventory managers decide ---

const requestInclude = {
  item: { select: { id: true, name: true, unit: true, quantity: true } },
  requestedBy: { select: { id: true, name: true } },
  decidedBy: { select: { id: true, name: true } }
};

router.get('/requests', requireRole(...viewers), async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const where = {
      ...(status ? { status } : {}),
      // Service managers only see their own requests.
      ...(req.user!.role === 'SERVICE_MANAGER' ? { requestedById: req.user!.id } : {})
    };
    const requests = await prisma.inventoryRequest.findMany({
      where, include: requestInclude, orderBy: { createdAt: 'desc' }
    });
    res.json({ requests });
  } catch (err) { next(err); }
});

const requestBody = z.object({
  itemId: z.string(),
  quantity: z.number().int().positive(),
  note: z.string().max(500).optional(),
  orderId: z.string().optional()
});

router.post(
  '/requests',
  requireRole('SERVICE_MANAGER', 'SYSTEM_ADMIN'),
  validate({ body: requestBody }),
  async (req, res, next) => {
    try {
      const item = await prisma.inventoryItem.findUnique({ where: { id: req.body.itemId } });
      if (!item) throw ApiError.badRequest('Unknown inventory item');
      const request = await prisma.inventoryRequest.create({
        data: { ...req.body, requestedById: req.user!.id },
        include: requestInclude
      });
      res.status(201).json({ request });
    } catch (err) { next(err); }
  }
);

// Approving decrements stock atomically; rejects if insufficient.
router.post('/requests/:id/approve', ...manage, async (req, res, next) => {
  try {
    const request = await prisma.$transaction(async (tx) => {
      const r = await tx.inventoryRequest.findUnique({ where: { id: req.params.id }, include: { item: true } });
      if (!r) throw ApiError.notFound('Request not found');
      if (r.status !== 'PENDING') throw ApiError.badRequest('Request already decided');
      if (r.item.quantity < r.quantity) {
        throw ApiError.badRequest(`Insufficient stock: ${r.item.quantity} ${r.item.unit} available`);
      }
      await tx.inventoryItem.update({
        where: { id: r.itemId },
        data: { quantity: { decrement: r.quantity } }
      });
      return tx.inventoryRequest.update({
        where: { id: r.id },
        data: { status: 'APPROVED', decidedById: req.user!.id, decidedAt: new Date() },
        include: requestInclude
      });
    });
    res.json({ request });
  } catch (err) { next(err); }
});

router.post('/requests/:id/reject', ...manage, async (req, res, next) => {
  try {
    const r = await prisma.inventoryRequest.findUnique({ where: { id: req.params.id } });
    if (!r) throw ApiError.notFound('Request not found');
    if (r.status !== 'PENDING') throw ApiError.badRequest('Request already decided');
    const request = await prisma.inventoryRequest.update({
      where: { id: r.id },
      data: { status: 'REJECTED', decidedById: req.user!.id, decidedAt: new Date() },
      include: requestInclude
    });
    res.json({ request });
  } catch (err) { next(err); }
});

export default router;
