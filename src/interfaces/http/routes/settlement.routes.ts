import { FastifyInstance } from 'fastify';
import { SettlementController } from '../controllers/SettlementController.js';

export function registerSettlementRoutes(
  app: FastifyInstance,
  controller: SettlementController,
) {
  app.post('/api/settlements/ingest', {
    schema: {
      description: 'Bulk import settlements',
      tags: ['Settlements'],
      body: {
        type: 'object',
        properties: {
          settlements: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                transactionReference: { type: 'string' },
                pspName: { type: 'string' },
                settlementAmount: { type: 'string' },
                currency: { type: 'string', enum: ['NGN', 'KES', 'ZAR', 'USD'] },
                settledAt: { type: 'string', format: 'date-time' },
                pspBatchId: { type: 'string' },
                pspFeeAmount: { type: 'string' },
                settlementBatchId: { type: 'string' },
                metadata: { type: 'object' },
              },
              required: ['transactionReference', 'pspName', 'settlementAmount', 'currency', 'settledAt'],
            },
          },
        },
        required: ['settlements'],
      },
      response: {
        201: {
          type: 'object',
          properties: {
            inserted: { type: 'number' },
            message: { type: 'string' },
          },
        },
      },
    },
    handler: controller.ingest.bind(controller),
  });

  app.post('/api/settlements/webhook', {
    schema: {
      description: 'Webhook for real-time settlement ingestion',
      tags: ['Settlements'],
      response: {
        201: {
          type: 'object',
          properties: {
            inserted: { type: 'number' },
            message: { type: 'string' },
          },
        },
      },
    },
    handler: controller.webhook.bind(controller),
  });
}
