import { FastifyRequest, FastifyReply } from 'fastify';
import { IngestTransactionsUseCase } from '../../../application/use-cases/IngestTransactionsUseCase.js';
import { TransactionIngestSchema } from '../validators/transaction.schema.js';

export class TransactionController {
  constructor(private ingestUseCase: IngestTransactionsUseCase) {}

  async ingest(request: FastifyRequest, reply: FastifyReply) {
    const parsed = TransactionIngestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: parsed.error.issues,
      });
    }

    const result = await this.ingestUseCase.execute(parsed.data.transactions);
    return reply.status(201).send(result);
  }
}
