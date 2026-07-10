export const ROLES = [
  'SYSTEM_ADMIN',
  'CUSTOMER',
  'SUPERVISOR',
  'SERVICE_MANAGER',
  'SERVICE_AGENT',
  'INVENTORY_MANAGER',
  'QUALITY_AUDITOR'
] as const;

export type Role = (typeof ROLES)[number];

export const ORDER_STATUSES = ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
