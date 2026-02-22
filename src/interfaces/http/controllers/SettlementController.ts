import { FastifyRequest, FastifyReply } from 'fastify';
import { IngestSettlementsUseCase } from '../../../application/use-cases/IngestSettlementsUseCase.js';
import { SettlementIngestSchema } from '../validators/settlement.schema.js';

export class SettlementController {
  constructor(private ingestUseCase: IngestSettlementsUseCase) {}

  async ingest(request: FastifyRequest, reply: FastifyReply) {
    const parsed = SettlementIngestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: parsed.error.issues,
      });
    }

    const result = await this.ingestUseCase.execute(parsed.data.settlements);
    return reply.status(201).send(result);
  }

  async webhook(request: FastifyRequest, reply: FastifyReply) {
    // Real-time settlement ingestion via webhook
    const body = request.body as Record<string, unknown>;
    const settlements = Array.isArray(body.settlements)
      ? body.settlements
      : [body];

    const parsed = SettlementIngestSchema.safeParse({ settlements });
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: parsed.error.issues,
      });
    }

    const result = await this.ingestUseCase.execute(parsed.data.settlements);
    return reply.status(201).send(result);
  }
}
