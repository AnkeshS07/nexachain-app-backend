/**
 * OpenAPI 3 spec for Swagger UI (/api-docs).
 * Paths mirror live Express routes.
 */
const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Nexachain API',
    version: '1.0.0',
    description:
      'Investment & multi-level referral platform API — JWT auth, investments, dashboard, ROI, referrals, admin ROI job.',
  },
  servers: [{ url: '/', description: 'Current host (local / Render)' }],
  tags: [
    { name: 'Health' },
    { name: 'Auth' },
    { name: 'Investments' },
    { name: 'Dashboard' },
    { name: 'ROI' },
    { name: 'Referrals' },
    { name: 'Admin' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
      adminJobSecret: {
        type: 'apiKey',
        in: 'header',
        name: 'x-admin-job-secret',
      },
    },
    schemas: {
      ApiSuccess: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string' },
          data: {},
          meta: { type: 'object', nullable: true },
        },
      },
      RegisterBody: {
        type: 'object',
        required: ['fullName', 'email', 'mobileNumber', 'password'],
        properties: {
          fullName: { type: 'string', example: 'Ada Lovelace' },
          email: { type: 'string', format: 'email', example: 'ada@example.com' },
          mobileNumber: { type: 'string', example: '9876543210' },
          password: { type: 'string', format: 'password', minLength: 8 },
          referralCode: { type: 'string', example: 'ABC123XY' },
        },
      },
      LoginBody: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', format: 'password' },
        },
      },
      CreateInvestmentBody: {
        type: 'object',
        required: ['amount'],
        properties: {
          amount: { type: 'number', example: 10000, minimum: 100 },
        },
      },
      RunRoiBody: {
        type: 'object',
        properties: {
          date: { type: 'string', format: 'date', example: '2026-07-23' },
          force: { type: 'boolean', default: false },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        responses: {
          200: {
            description: 'OK',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ApiSuccess' },
              },
            },
          },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/RegisterBody' } },
          },
        },
        responses: { 201: { description: 'Registered' }, 400: { description: 'Validation error' } },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/LoginBody' } },
          },
        },
        responses: { 200: { description: 'JWT + user' }, 401: { description: 'Invalid credentials' } },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Current user',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'User profile' }, 401: { description: 'Unauthorized' } },
      },
    },
    '/api/investments': {
      post: {
        tags: ['Investments'],
        summary: 'Create investment',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateInvestmentBody' },
            },
          },
        },
        responses: { 201: { description: 'Created' }, 401: { description: 'Unauthorized' } },
      },
      get: {
        tags: ['Investments'],
        summary: 'List my investments',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
        ],
        responses: { 200: { description: 'Paginated list' } },
      },
    },
    '/api/dashboard/summary': {
      get: {
        tags: ['Dashboard'],
        summary: 'Dashboard summary cards',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Totals + wallet' } },
      },
    },
    '/api/dashboard/charts': {
      get: {
        tags: ['Dashboard'],
        summary: 'Dashboard charts data',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'ROI series + income split' } },
      },
    },
    '/api/roi/history': {
      get: {
        tags: ['ROI'],
        summary: 'ROI history',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
        ],
        responses: { 200: { description: 'Paginated ROI history' } },
      },
    },
    '/api/referrals/direct': {
      get: {
        tags: ['Referrals'],
        summary: 'Direct (level-1) referrals',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Direct referrals' } },
      },
    },
    '/api/referrals/tree': {
      get: {
        tags: ['Referrals'],
        summary: 'Nested referral tree',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Referral tree' } },
      },
    },
    '/api/referrals/income': {
      get: {
        tags: ['Referrals'],
        summary: 'Referral / level income history',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
        ],
        responses: { 200: { description: 'Paginated level income' } },
      },
    },
    '/api/admin/run-roi': {
      post: {
        tags: ['Admin'],
        summary: 'Run daily ROI job (ops)',
        security: [{ adminJobSecret: [] }],
        requestBody: {
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/RunRoiBody' } },
          },
        },
        responses: { 200: { description: 'Job stats' }, 403: { description: 'Forbidden' } },
      },
    },
    '/api/admin/test/cron-info': {
      get: {
        tags: ['Admin'],
        summary: 'Cron schedule info (Test Lab)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Cron info' } },
      },
    },
    '/api/admin/test/run-roi': {
      post: {
        tags: ['Admin'],
        summary: 'Run daily ROI job (Test Lab)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/RunRoiBody' } },
          },
        },
        responses: { 200: { description: 'Job stats' } },
      },
    },
  },
};

module.exports = { openApiSpec };
