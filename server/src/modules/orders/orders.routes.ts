import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../lib/errors.js';
import { validate } from '../../middleware/validate.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

const router = Router();
router.use(authenticate);

const include = {
  service: { select: { id: true, name: true, durationMins: true } },
  customer: { select: { id: true, name: true, email: true, phone: true } },
  agent: { select: { id: true, name: true, email: true } },
  feedback: { select: { rating: true, comment: true } },
  audit: { select: { qualityRating: true, remarks: true } }
};

function scopeForRole(user: { id: string; role: string }) {
  switch (user.role) {
    case 'CUSTOMER': return { customerId: user.id };
    case 'SERVICE_AGENT': return { agentId: user.id };
    default: return {}; // supervisor, manager, auditor, admin see all
  }
}

router.get('/', async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const orders = await prisma.order.findMany({
      where: { ...scopeForRole(req.user!), ...(status ? { status } : {}) },
      include,
      orderBy: { createdAt: 'desc' }
    });
    res.json({ orders });
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({ where: { id: req.params.id }, include });
    if (!order) throw ApiError.notFound('Order not found');
    const u = req.user!;
    const canView =
      order.customerId === u.id || order.agentId === u.id ||
      ['SUPERVISOR', 'SERVICE_MANAGER', 'QUALITY_AUDITOR', 'SYSTEM_ADMIN'].includes(u.role);
    if (!canView) throw ApiError.forbidden();
    res.json({ order });
  } catch (err) { next(err); }
});

const createBody = z.object({
  serviceId: z.string(),
  scheduledAt: z.coerce.date().refine((d) => d.getTime() > Date.now(), 'Must be scheduled in the future'),
  address: z.string().min(5).max(300),
  notes: z.string().max(1000).optional()
});

router.post('/', requireRole('CUSTOMER'), validate({ body: createBody }), async (req, res, next) => {
  try {
    const service = await prisma.service.findUnique({ where: { id: req.body.serviceId } });
    if (!service || !service.isActive) throw ApiError.badRequest('Service is not available');
    const order = await prisma.order.create({
      data: {
        customerId: req.user!.id,
        serviceId: service.id,
        priceCents: service.priceCents,
        scheduledAt: req.body.scheduledAt,
        address: req.body.address,
        notes: req.body.notes
      },
      include
    });
    res.status(201).json({ order });
  } catch (err) { next(err); }
});

// Simulated payment capture. Swap for a Stripe/PSP integration in production.
router.post('/:id/pay', requireRole('CUSTOMER'), async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order || order.customerId !== req.user!.id) throw ApiError.notFound('Order not found');
    if (order.status === 'CANCELLED') throw ApiError.badRequest('Order is cancelled');
    if (order.paymentStatus === 'PAID') throw ApiError.conflict('Order already paid');
    const updated = await prisma.order.update({
      where: { id: order.id },
      data: { paymentStatus: 'PAID', paidAt: new Date() },
      include
    });
    res.json({ order: updated });
  } catch (err) { next(err); }
});

router.post(
  '/:id/assign',
  requireRole('SUPERVISOR', 'SYSTEM_ADMIN'),
  validate({ body: z.object({ agentId: z.string() }) }),
  async (req, res, next) => {
    try {
      const order = await prisma.order.findUnique({ where: { id: req.params.id } });
      if (!order) throw ApiError.notFound('Order not found');
      if (order.status !== 'PENDING') throw ApiError.badRequest(`Cannot assign an order in status ${order.status}`);
      const agent = await prisma.user.findUnique({ where: { id: req.body.agentId } });
      if (!agent || agent.role !== 'SERVICE_AGENT' || !agent.isActive) {
        throw ApiError.badRequest('agentId must reference an active service agent');
      }
      const updated = await prisma.order.update({
        where: { id: order.id },
        data: { agentId: agent.id, status: 'ASSIGNED' },
        include
      });
      res.json({ order: updated });
    } catch (err) { next(err); }
  }
);

async function agentTransition(
  orderId: string, agentId: string,
  from: string, to: string, extra: Record<string, Date>
) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order || order.agentId !== agentId) throw ApiError.notFound('Order not found');
  if (order.status !== from) throw ApiError.badRequest(`Order must be ${from} (currently ${order.status})`);
  return prisma.order.update({ where: { id: orderId }, data: { status: to, ...extra }, include });
}

router.post('/:id/start', requireRole('SERVICE_AGENT'), async (req, res, next) => {
  try {
    const order = await agentTransition(req.params.id, req.user!.id, 'ASSIGNED', 'IN_PROGRESS', { startedAt: new Date() });
    res.json({ order });
  } catch (err) { next(err); }
});

router.post('/:id/complete', requireRole('SERVICE_AGENT'), async (req, res, next) => {
  try {
    const order = await agentTransition(req.params.id, req.user!.id, 'IN_PROGRESS', 'COMPLETED', { completedAt: new Date() });
    res.json({ order });
  } catch (err) { next(err); }
});

router.post('/:id/cancel', requireRole('CUSTOMER'), async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order || order.customerId !== req.user!.id) throw ApiError.notFound('Order not found');
    if (!['PENDING', 'ASSIGNED'].includes(order.status)) {
      throw ApiError.badRequest('Only pending or assigned orders can be cancelled');
    }
    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        ...(order.paymentStatus === 'PAID' ? { paymentStatus: 'REFUNDED' } : {})
      },
      include
    });
    res.json({ order: updated });
  } catch (err) { next(err); }
});

export default router;
