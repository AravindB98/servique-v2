import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../lib/errors.js';
import { validate } from '../../middleware/validate.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

const router = Router();
router.use(authenticate);

// --- Customer feedback ------------------------------------------------------

const feedbackBody = z.object({
  orderId: z.string(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(1000).optional()
});

router.post('/feedback', requireRole('CUSTOMER'), validate({ body: feedbackBody }), async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({ where: { id: req.body.orderId } });
    if (!order || order.customerId !== req.user!.id) throw ApiError.notFound('Order not found');
    if (order.status !== 'COMPLETED') throw ApiError.badRequest('Feedback is only allowed on completed orders');
    const feedback = await prisma.feedback.create({
      data: { ...req.body, customerId: req.user!.id }
    });
    res.status(201).json({ feedback });
  } catch (err) { next(err); }
});

router.get('/feedback', requireRole('QUALITY_AUDITOR', 'SYSTEM_ADMIN'), async (_req, res, next) => {
  try {
    const feedback = await prisma.feedback.findMany({
      include: {
        customer: { select: { name: true } },
        order: { select: { id: true, service: { select: { name: true } } } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ feedback });
  } catch (err) { next(err); }
});

// --- Quality audits ---------------------------------------------------------

const auditBody = z.object({
  orderId: z.string(),
  qualityRating: z.number().int().min(1).max(5),
  remarks: z.string().max(1000).optional()
});

router.post('/audits', requireRole('QUALITY_AUDITOR'), validate({ body: auditBody }), async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({ where: { id: req.body.orderId } });
    if (!order) throw ApiError.notFound('Order not found');
    if (order.status !== 'COMPLETED') throw ApiError.badRequest('Only completed orders can be audited');
    const audit = await prisma.audit.create({ data: { ...req.body, auditorId: req.user!.id } });
    res.status(201).json({ audit });
  } catch (err) { next(err); }
});

router.get('/audits', requireRole('QUALITY_AUDITOR', 'SYSTEM_ADMIN'), async (_req, res, next) => {
  try {
    const audits = await prisma.audit.findMany({
      include: {
        auditor: { select: { name: true } },
        order: { select: { id: true, service: { select: { name: true } } } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ audits });
  } catch (err) { next(err); }
});

export default router;
