import { FastifyRequest, FastifyReply } from 'fastify';
import { ConfigurePspFeesUseCase } from '../../../application/use-cases/ConfigurePspFeesUseCase.js';
import { FeeConfigSchema } from '../validators/fee.schema.js';

export class PspController {
  constructor(private configurePspFeesUseCase: ConfigurePspFeesUseCase) {}

  async getFees(_request: FastifyRequest, reply: FastifyReply) {
    const configs = await this.configurePspFeesUseCase.getAll();
    return reply.status(200).send(configs);
  }

  async upsertFee(request: FastifyRequest, reply: FastifyReply) {
    const parsed = FeeConfigSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: parsed.error.issues,
      });
    }

    const result = await this.configurePspFeesUseCase.upsert(parsed.data);
    return reply.status(200).send(result);
  }
}
