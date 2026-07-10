/** Minimal OpenAPI 3 spec served at /api/v1/docs. */
const bearer = [{ bearerAuth: [] }];

function op(summary: string, opts: Record<string, unknown> = {}) {
  return { summary, responses: { '200': { description: 'OK' } }, ...opts };
}

export const openapiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'ServiQue v2 API',
    version: '2.0.0',
    description:
      'Service booking platform API. ServiQue v2 is the production rewrite of the original Java Swing/DB4O desktop app (v1).'
  },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } }
  },
  paths: {
    '/health': { get: op('Liveness/readiness probe') },
    '/auth/register': { post: op('Register a customer account') },
    '/auth/login': { post: op('Login, returns access + refresh tokens') },
    '/auth/refresh': { post: op('Rotate refresh token') },
    '/auth/logout': { post: op('Revoke refresh token', { security: bearer }) },
    '/auth/me': { get: op('Current user profile', { security: bearer }) },
    '/users': {
      get: op('List users (admin)', { security: bearer }),
      post: op('Create staff user (admin)', { security: bearer })
    },
    '/users/agents': { get: op('List active service agents (supervisor/admin)', { security: bearer }) },
    '/users/{id}': {
      patch: op('Update user (admin)', { security: bearer }),
      delete: op('Deactivate user (admin)', { security: bearer })
    },
    '/catalog/categories': { get: op('List categories'), post: op('Create category (manager)', { security: bearer }) },
    '/catalog/services': { get: op('List/search services'), post: op('Create service (manager)', { security: bearer }) },
    '/catalog/services/{id}': {
      patch: op('Update service (manager)', { security: bearer }),
      delete: op('Deactivate service (manager)', { security: bearer })
    },
    '/catalog/organizations': { get: op('List provider organizations') },
    '/orders': {
      get: op('List orders (scoped by role)', { security: bearer }),
      post: op('Place an order (customer)', { security: bearer })
    },
    '/orders/{id}': { get: op('Order detail', { security: bearer }) },
    '/orders/{id}/pay': { post: op('Pay for order (customer)', { security: bearer }) },
    '/orders/{id}/assign': { post: op('Assign agent (supervisor)', { security: bearer }) },
    '/orders/{id}/start': { post: op('Start work (agent)', { security: bearer }) },
    '/orders/{id}/complete': { post: op('Complete order (agent)', { security: bearer }) },
    '/orders/{id}/cancel': { post: op('Cancel order (customer)', { security: bearer }) },
    '/inventory/items': {
      get: op('List inventory items', { security: bearer }),
      post: op('Create item (inventory manager)', { security: bearer })
    },
    '/inventory/requests': {
      get: op('List inventory requests', { security: bearer }),
      post: op('Request stock (service manager)', { security: bearer })
    },
    '/inventory/requests/{id}/approve': { post: op('Approve request (inventory manager)', { security: bearer }) },
    '/inventory/requests/{id}/reject': { post: op('Reject request (inventory manager)', { security: bearer }) },
    '/quality/feedback': {
      get: op('List feedback (auditor)', { security: bearer }),
      post: op('Leave feedback (customer)', { security: bearer })
    },
    '/quality/audits': {
      get: op('List audits (auditor)', { security: bearer }),
      post: op('Audit a completed order (auditor)', { security: bearer })
    },
    '/stats': { get: op('Dashboard metrics (staff)', { security: bearer }) }
  }
} as const;
