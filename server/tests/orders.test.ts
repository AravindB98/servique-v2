import { describe, it, expect, beforeAll } from 'vitest';
import { setupApp, createUser, login, futureDate } from './helpers.js';

let ctx: Awaited<ReturnType<typeof setupApp>>;
let customerToken: string, supervisorToken: string, agentToken: string, auditorToken: string;
let agentId: string, serviceId: string, orderId: string;

beforeAll(async () => {
  ctx = await setupApp();
  const { prisma, request } = ctx;
  await createUser(prisma, 'CUSTOMER');
  await createUser(prisma, 'SUPERVISOR');
  const agent = await createUser(prisma, 'SERVICE_AGENT');
  await createUser(prisma, 'QUALITY_AUDITOR');
  agentId = agent.id;

  const cat = await prisma.serviceCategory.create({ data: { name: 'Repair' } });
  const svc = await prisma.service.create({
    data: { name: 'Washer fix', priceCents: 8000, durationMins: 60, categoryId: cat.id }
  });
  serviceId = svc.id;

  customerToken = await login(request, 'customer@test.com');
  supervisorToken = await login(request, 'supervisor@test.com');
  agentToken = await login(request, 'service_agent@test.com');
  auditorToken = await login(request, 'quality_auditor@test.com');
});

describe('order lifecycle', () => {
  it('customer places an order', async () => {
    const res = await ctx.request.post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ serviceId, scheduledAt: futureDate(), address: '123 Main Street, Boston' });
    expect(res.status).toBe(201);
    expect(res.body.order.status).toBe('PENDING');
    expect(res.body.order.priceCents).toBe(8000);
    orderId = res.body.order.id;
  });

  it('rejects scheduling in the past', async () => {
    const res = await ctx.request.post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ serviceId, scheduledAt: '2020-01-01T00:00:00Z', address: '123 Main Street' });
    expect(res.status).toBe(400);
  });

  it('customer pays for the order', async () => {
    const res = await ctx.request.post(`/api/v1/orders/${orderId}/pay`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.order.paymentStatus).toBe('PAID');
  });

  it('agent cannot start an unassigned order', async () => {
    const res = await ctx.request.post(`/api/v1/orders/${orderId}/start`)
      .set('Authorization', `Bearer ${agentToken}`);
    expect(res.status).toBe(404);
  });

  it('supervisor assigns an agent', async () => {
    const res = await ctx.request.post(`/api/v1/orders/${orderId}/assign`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ agentId });
    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe('ASSIGNED');
  });

  it('agent starts and completes the order', async () => {
    const start = await ctx.request.post(`/api/v1/orders/${orderId}/start`)
      .set('Authorization', `Bearer ${agentToken}`);
    expect(start.status).toBe(200);
    expect(start.body.order.status).toBe('IN_PROGRESS');

    const complete = await ctx.request.post(`/api/v1/orders/${orderId}/complete`)
      .set('Authorization', `Bearer ${agentToken}`);
    expect(complete.status).toBe(200);
    expect(complete.body.order.status).toBe('COMPLETED');
  });

  it('customer cannot cancel a completed order', async () => {
    const res = await ctx.request.post(`/api/v1/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(400);
  });

  it('customer leaves feedback, auditor audits', async () => {
    const fb = await ctx.request.post('/api/v1/quality/feedback')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId, rating: 5, comment: 'Great service' });
    expect(fb.status).toBe(201);

    const dup = await ctx.request.post('/api/v1/quality/feedback')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId, rating: 4 });
    expect(dup.status).toBe(409);

    const audit = await ctx.request.post('/api/v1/quality/audits')
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({ orderId, qualityRating: 4, remarks: 'Verified' });
    expect(audit.status).toBe(201);
  });

  it('role scoping: customer sees own orders, agent sees assigned', async () => {
    const mine = await ctx.request.get('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(mine.body.orders.length).toBeGreaterThan(0);
    expect(mine.body.orders.every((o: any) => o.customer.email === 'customer@test.com')).toBe(true);

    const assigned = await ctx.request.get('/api/v1/orders')
      .set('Authorization', `Bearer ${agentToken}`);
    expect(assigned.body.orders.every((o: any) => o.agent?.id === agentId)).toBe(true);
  });
});
