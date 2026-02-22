import Fastify from 'fastify';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import { setupDependencies } from './setupDependencies.js';
import { registerTransactionRoutes } from './http/routes/transaction.routes.js';
import { registerSettlementRoutes } from './http/routes/settlement.routes.js';
import { registerReconciliationRoutes } from './http/routes/reconciliation.routes.js';
import { registerPspRoutes } from './http/routes/psp.routes.js';
import { registerHealthRoutes } from './http/routes/health.routes.js';

export async function buildServer() {
  const app = Fastify({
    logger: true,
  });

  // Swagger documentation
  await app.register(fastifySwagger, {
    openapi: {
      info: {
        title: 'Settlement Reconciliation API',
        description: 'Automated settlement reconciliation service for AyobaMarket. Processes transactions across multiple PSPs in Nigeria, Kenya, and South Africa, detecting missing settlements, fee mismatches, and orphaned records.',
        version: '1.0.0',
      },
      tags: [
        { name: 'Transactions', description: 'Transaction ingestion endpoints' },
        { name: 'Settlements', description: 'Settlement ingestion endpoints' },
        { name: 'Reconciliation', description: 'Reconciliation run and results endpoints' },
        { name: 'PSP Configuration', description: 'PSP fee configuration endpoints' },
        { name: 'System', description: 'System health endpoints' },
      ],
    },
  });

  await app.register(fastifySwaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: true,
    },
  });

  // Handle empty body for application/json
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
    if (!body || body === '') return done(null, {});
    try { done(null, JSON.parse(body as string)); } catch (e) { done(e as Error); }
  });

  // Global error handler
  app.setErrorHandler((error: Error & { statusCode?: number }, _request, reply) => {
    app.log.error(error);
    const statusCode = error.statusCode || 500;
    reply.status(statusCode).send({
      error: error.name || 'InternalServerError',
      message: error.message || 'An unexpected error occurred',
      statusCode,
    });
  });

  // Setup DI and register routes
  const deps = setupDependencies();

  registerHealthRoutes(app);
  registerTransactionRoutes(app, deps.transactionController);
  registerSettlementRoutes(app, deps.settlementController);
  registerReconciliationRoutes(app, deps.reconciliationController);
  registerPspRoutes(app, deps.pspController);

  // Graceful shutdown
  const shutdown = async () => {
    await deps.prisma.$disconnect();
    await app.close();
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  return app;
}
