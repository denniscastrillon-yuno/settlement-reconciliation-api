import { FastifyInstance } from 'fastify';
import { TransactionController } from '../controllers/TransactionController.js';

export function registerTransactionRoutes(
  app: FastifyInstance,
  controller: TransactionController,
) {
  app.post('/api/transactions/ingest', {
    schema: {
      description: 'Bulk import transactions',
      tags: ['Transactions'],
      body: {
        type: 'object',
        properties: {
          transactions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                externalId: { type: 'string' },
                customerId: { type: 'string' },
                customerReference: { type: 'string' },
                amount: { type: 'string' },
                currency: { type: 'string', enum: ['NGN', 'KES', 'ZAR', 'USD'] },
                pspName: { type: 'string' },
                status: { type: 'string', enum: ['COMPLETED', 'FAILED', 'PENDING', 'REFUNDED'] },
                createdAt: { type: 'string', format: 'date-time' },
                processedAt: { type: 'string', format: 'date-time' },
                metadata: { type: 'object' },
              },
              required: ['externalId', 'customerId', 'amount', 'currency', 'pspName', 'status'],
            },
          },
        },
        required: ['transactions'],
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
}
