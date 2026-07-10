/* Seeds ServiQue v2 with the enterprises, organizations, categories,
 * services and one user per role from the original v1 (INFO5100) design. */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const PASSWORD = process.env.SEED_PASSWORD ?? 'Passw0rd!';

async function main() {
  const hash = await bcrypt.hash(PASSWORD, 10);

  const enterprises = await Promise.all(
    [
      { name: 'Service Category Enterprise', type: 'SERVICE_CATEGORY' },
      { name: 'Service Provider Enterprise', type: 'SERVICE_PROVIDER' },
      { name: 'Service Quality Enterprise', type: 'SERVICE_QUALITY' },
      { name: 'Equipment Warehouse Enterprise', type: 'EQUIPMENT_WAREHOUSE' }
    ].map((e) =>
      prisma.enterprise.upsert({ where: { name: e.name }, update: {}, create: e })
    )
  );
  const provider = enterprises[1];
  const warehouse = enterprises[3];

  const orgNames = [
    "Women's Salon", "Men's Salon", 'Appliance Repair',
    'Cleaning & Pest Control', 'Car Cleaning', 'Home Decor'
  ];
  const orgs: Record<string, { id: string }> = {};
  for (const name of orgNames) {
    orgs[name] = await prisma.organization.upsert({
      where: { name },
      update: {},
      create: { name, enterpriseId: provider.id }
    });
  }
  const warehouseOrg = await prisma.organization.upsert({
    where: { name: 'Central Equipment Warehouse' },
    update: {},
    create: { name: 'Central Equipment Warehouse', enterpriseId: warehouse.id }
  });

  const categories: Record<string, { id: string }> = {};
  for (const c of [
    { name: 'Salon & Beauty', description: 'At-home salon and grooming services' },
    { name: 'Appliance Repair', description: 'Repair for home appliances' },
    { name: 'Cleaning & Pest Control', description: 'Home cleaning and pest control' },
    { name: 'Car Care', description: 'Car cleaning and detailing' },
    { name: 'Home Decor', description: 'Interior decoration services' }
  ]) {
    categories[c.name] = await prisma.serviceCategory.upsert({
      where: { name: c.name }, update: {}, create: c
    });
  }

  const services: Array<[string, string, number, number, string, string]> = [
    ['Haircut & Styling (Women)', 'Professional at-home haircut and styling', 4500, 60, 'Salon & Beauty', "Women's Salon"],
    ['Facial & Cleanup', 'Deep-cleansing facial treatment', 6000, 75, 'Salon & Beauty', "Women's Salon"],
    ['Haircut & Beard Trim (Men)', 'Haircut with beard shaping', 3000, 45, 'Salon & Beauty', "Men's Salon"],
    ['Washing Machine Repair', 'Diagnosis and repair of washing machines', 8000, 90, 'Appliance Repair', 'Appliance Repair'],
    ['Refrigerator Repair', 'Cooling issues, gas refill, part replacement', 9500, 90, 'Appliance Repair', 'Appliance Repair'],
    ['Deep Home Cleaning', 'Full-home deep cleaning, 2-person crew', 15000, 240, 'Cleaning & Pest Control', 'Cleaning & Pest Control'],
    ['Pest Control (General)', 'Cockroach, ant and spider treatment', 7000, 60, 'Cleaning & Pest Control', 'Cleaning & Pest Control'],
    ['Car Wash & Interior Detail', 'Exterior wash plus interior detailing', 5500, 90, 'Car Care', 'Car Cleaning'],
    ['Accent Wall Painting', 'Single accent wall, paint included', 12000, 180, 'Home Decor', 'Home Decor']
  ];
  for (const [name, description, priceCents, durationMins, cat, org] of services) {
    const existing = await prisma.service.findFirst({ where: { name } });
    if (!existing) {
      await prisma.service.create({
        data: {
          name, description, priceCents, durationMins,
          categoryId: categories[cat].id, organizationId: orgs[org].id
        }
      });
    }
  }

  const users: Array<[string, string, string, string | null]> = [
    ['admin@servique.com', 'System Admin', 'SYSTEM_ADMIN', null],
    ['customer@servique.com', 'Casey Customer', 'CUSTOMER', null],
    ['supervisor@servique.com', 'Sam Supervisor', 'SUPERVISOR', orgs['Appliance Repair'].id],
    ['manager@servique.com', 'Morgan Manager', 'SERVICE_MANAGER', orgs['Appliance Repair'].id],
    ['agent@servique.com', 'Alex Agent', 'SERVICE_AGENT', orgs['Appliance Repair'].id],
    ['agent2@servique.com', 'Aria Agent', 'SERVICE_AGENT', orgs["Women's Salon"].id],
    ['inventory@servique.com', 'Ira Inventory', 'INVENTORY_MANAGER', warehouseOrg.id],
    ['auditor@servique.com', 'Quinn Auditor', 'QUALITY_AUDITOR', null]
  ];
  for (const [email, name, role, organizationId] of users) {
    await prisma.user.upsert({
      where: { email },
      update: {},
      create: { email, name, role, organizationId, passwordHash: hash }
    });
  }

  for (const item of [
    { name: 'Washing machine drive belt', unit: 'pcs', quantity: 25, reorderThreshold: 5 },
    { name: 'Refrigerant gas canister', unit: 'pcs', quantity: 12, reorderThreshold: 4 },
    { name: 'Cleaning solution (5L)', unit: 'bottles', quantity: 40, reorderThreshold: 10 },
    { name: 'Pest control spray', unit: 'bottles', quantity: 18, reorderThreshold: 6 },
    { name: 'Salon kit (disposables)', unit: 'kits', quantity: 60, reorderThreshold: 15 },
    { name: 'Car shampoo (1L)', unit: 'bottles', quantity: 30, reorderThreshold: 8 }
  ]) {
    await prisma.inventoryItem.upsert({
      where: { name: item.name },
      update: {},
      create: { ...item, organizationId: warehouseOrg.id }
    });
  }

  console.log(`Seed complete. All users share password: ${PASSWORD}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
