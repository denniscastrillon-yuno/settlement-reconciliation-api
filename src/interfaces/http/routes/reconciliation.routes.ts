import { FastifyInstance } from 'fastify';
import { ReconciliationController } from '../controllers/ReconciliationController.js';

export function registerReconciliationRoutes(
  app: FastifyInstance,
  controller: ReconciliationController,
) {
  app.post('/api/reconciliation/run', {
    schema: {
      description: 'Trigger a reconciliation run',
      tags: ['Reconciliation'],
      response: {
        200: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            startedAt: { type: 'string' },
            completedAt: { type: 'string' },
            status: { type: 'string' },
            transactionsProcessed: { type: 'number' },
            settlementsProcessed: { type: 'number' },
            matchedCount: { type: 'number' },
            missingCount: { type: 'number' },
            delayedCount: { type: 'number' },
            mismatchedCount: { type: 'number' },
            orphanedCount: { type: 'number' },
            totalDiscrepancyAmount: { type: 'string' },
          },
        },
      },
    },
    handler: controller.run.bind(controller),
  });

  app.get('/api/reconciliation/results', {
    schema: {
      description: 'Get all reconciliation results (paginated, filterable, sortable)',
      tags: ['Reconciliation'],
      querystring: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['MATCHED', 'MISSING', 'DELAYED', 'MISMATCHED', 'ORPHANED'] },
          pspName: { type: 'string' },
          reconciliationRunId: { type: 'string' },
          page: { type: 'string' },
          pageSize: { type: 'string' },
          sortBy: { type: 'string', enum: ['createdAt', 'confidenceScore', 'amountDifference'] },
          sortOrder: { type: 'string', enum: ['asc', 'desc'] },
        },
      },
    },
    handler: controller.getResults.bind(controller),
  });

  app.get('/api/reconciliation/discrepancies', {
    schema: {
      description: 'Get unreconciled results only (filterable by type, PSP, sortable)',
      tags: ['Reconciliation'],
      querystring: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['MISSING', 'DELAYED', 'MISMATCHED', 'ORPHANED'] },
          pspName: { type: 'string' },
          reconciliationRunId: { type: 'string' },
          page: { type: 'string' },
          pageSize: { type: 'string' },
          sortBy: { type: 'string', enum: ['createdAt', 'confidenceScore', 'amountDifference'] },
          sortOrder: { type: 'string', enum: ['asc', 'desc'] },
        },
      },
    },
    handler: controller.getDiscrepancies.bind(controller),
  });

  app.get('/api/reconciliation/summary', {
    schema: {
      description: 'Dashboard: counts and amounts by discrepancy type',
      tags: ['Reconciliation'],
      response: {
        200: {
          type: 'object',
          properties: {
            totalRuns: { type: 'number' },
            latestRun: { type: 'object', additionalProperties: true },
            discrepancyCounts: { type: 'object', additionalProperties: { type: 'number' } },
            discrepancyAmounts: { type: 'object', additionalProperties: { type: 'string' } },
          },
        },
      },
    },
    handler: controller.getSummary.bind(controller),
  });
}
