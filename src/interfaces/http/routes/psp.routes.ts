import { FastifyInstance } from 'fastify';
import { PspController } from '../controllers/PspController.js';

export function registerPspRoutes(
  app: FastifyInstance,
  controller: PspController,
) {
  app.get('/api/psp/fees', {
    schema: {
      description: 'List PSP fee configurations',
      tags: ['PSP Configuration'],
      response: {
        200: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              pspName: { type: 'string' },
              feeType: { type: 'string' },
              feeValue: { type: 'string' },
              flatFee: { type: 'string' },
              tieredRules: { type: 'array' },
              currency: { type: 'string' },
              isActive: { type: 'boolean' },
            },
          },
        },
      },
    },
    handler: controller.getFees.bind(controller),
  });

  app.post('/api/psp/fees', {
    schema: {
      description: 'Create or update PSP fee configuration',
      tags: ['PSP Configuration'],
      body: {
        type: 'object',
        properties: {
          pspName: { type: 'string' },
          feeType: { type: 'string', enum: ['PERCENTAGE', 'FLAT', 'MIXED', 'TIERED'] },
          feeValue: { type: 'string' },
          flatFee: { type: 'string' },
          tieredRules: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                minAmount: { type: 'string' },
                maxAmount: { type: 'string' },
                rate: { type: 'string' },
                flatFee: { type: 'string' },
              },
            },
          },
          currency: { type: 'string' },
          isActive: { type: 'boolean' },
        },
        required: ['pspName', 'feeType', 'feeValue', 'currency'],
      },
    },
    handler: controller.upsertFee.bind(controller),
  });
}
