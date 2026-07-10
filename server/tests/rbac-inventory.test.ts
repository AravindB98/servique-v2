import { describe, it, expect, beforeAll } from 'vitest';
import { setupApp, createUser, login } from './helpers.js';

let ctx: Awaited<ReturnType<typeof setupApp>>;
let customerToken: string, managerToken: string, inventoryToken: string, adminToken: string;
let itemId: string;

beforeAll(async () => {
  ctx = await setupApp();
  const { prisma, request } = ctx;
  await createUser(prisma, 'CUSTOMER');
  await createUser(prisma, 'SERVICE_MANAGER');
  await createUser(prisma, 'INVENTORY_MANAGER');
  await createUser(prisma, 'SYSTEM_ADMIN');
  customerToken = await login(request, 'customer@test.com');
  managerToken = await login(request, 'service_manager@test.com');
  inventoryToken = await login(request, 'inventory_manager@test.com');
  adminToken = await login(request, 'system_admin@test.com');
});

describe('RBAC', () => {
  it('customer cannot list users', async () => {
    const res = await ctx.request.get('/api/v1/users').set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(403);
  });

  it('customer cannot create services', async () => {
    const res = await ctx.request.post('/api/v1/catalog/services')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ name: 'Hack', priceCents: 1, durationMins: 1, categoryId: 'x' });
    expect(res.status).toBe(403);
  });

  it('admin creates a staff user', async () => {
    const res = await ctx.request.post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'newagent@test.com', password: 'Str0ngPass!', name: 'New Agent', role: 'SERVICE_AGENT' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('SERVICE_AGENT');
  });
});

describe('inventory workflow', () => {
  it('inventory manager creates an item', async () => {
    const res = await ctx.request.post('/api/v1/inventory/items')
      .set('Authorization', `Bearer ${inventoryToken}`)
      .send({ name: 'Drive belt', unit: 'pcs', quantity: 10, reorderThreshold: 3 });
    expect(res.status).toBe(201);
    itemId = res.body.item.id;
  });

  it('service manager requests stock; approval decrements inventory', async () => {
    const reqRes = await ctx.request.post('/api/v1/inventory/requests')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ itemId, quantity: 4 });
    expect(reqRes.status).toBe(201);

    const approve = await ctx.request.post(`/api/v1/inventory/requests/${reqRes.body.request.id}/approve`)
      .set('Authorization', `Bearer ${inventoryToken}`);
    expect(approve.status).toBe(200);
    expect(approve.body.request.status).toBe('APPROVED');

    const items = await ctx.request.get('/api/v1/inventory/items')
      .set('Authorization', `Bearer ${inventoryToken}`);
    expect(items.body.items.find((i: any) => i.id === itemId).quantity).toBe(6);
  });

  it('rejects approval when stock is insufficient', async () => {
    const reqRes = await ctx.request.post('/api/v1/inventory/requests')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ itemId, quantity: 100 });
    const approve = await ctx.request.post(`/api/v1/inventory/requests/${reqRes.body.request.id}/approve`)
      .set('Authorization', `Bearer ${inventoryToken}`);
    expect(approve.status).toBe(400);
  });

  it('customer cannot approve inventory requests', async () => {
    const res = await ctx.request.post('/api/v1/inventory/requests/xyz/approve')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(403);
  });

  it('stats endpoint works for admin, blocked for customer', async () => {
    const ok = await ctx.request.get('/api/v1/stats').set('Authorization', `Bearer ${adminToken}`);
    expect(ok.status).toBe(200);
    expect(ok.body.orders).toBeDefined();
    const no = await ctx.request.get('/api/v1/stats').set('Authorization', `Bearer ${customerToken}`);
    expect(no.status).toBe(403);
  });
});
