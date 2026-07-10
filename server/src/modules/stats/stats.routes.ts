import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { ORDER_STATUSES } from '../../lib/roles.js';

const router = Router();
router.use(authenticate, requireRole('SYSTEM_ADMIN', 'QUALITY_AUDITOR', 'SUPERVISOR', 'SERVICE_MANAGER'));

router.get('/', async (_req, res, next) => {
  try {
    const [byStatus, revenue, avgRating, avgAudit, lowStock, userCount] = await Promise.all([
      Promise.all(
        ORDER_STATUSES.map(async (status) => [status, await prisma.order.count({ where: { status } })] as const)
      ),
      prisma.order.aggregate({ where: { paymentStatus: 'PAID' }, _sum: { priceCents: true } }),
      prisma.feedback.aggregate({ _avg: { rating: true }, _count: true }),
      prisma.audit.aggregate({ _avg: { qualityRating: true }, _count: true }),
      prisma.$queryRaw`SELECT id, name, quantity, reorderThreshold FROM InventoryItem WHERE quantity <= reorderThreshold`,
      prisma.user.count({ where: { isActive: true } })
    ]);
    res.json({
      orders: Object.fromEntries(byStatus),
      revenueCents: revenue._sum.priceCents ?? 0,
      feedback: { average: avgRating._avg.rating, count: avgRating._count },
      audits: { average: avgAudit._avg.qualityRating, count: avgAudit._count },
      lowStock,
      activeUsers: userCount
    });
  } catch (err) { next(err); }
});

export default router;
