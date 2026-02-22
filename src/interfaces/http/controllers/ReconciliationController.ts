import { FastifyRequest, FastifyReply } from 'fastify';
import { RunReconciliationUseCase } from '../../../application/use-cases/RunReconciliationUseCase.js';
import { GetDiscrepanciesUseCase } from '../../../application/use-cases/GetDiscrepanciesUseCase.js';
import { GetReconciliationSummaryUseCase } from '../../../application/use-cases/GetReconciliationSummaryUseCase.js';

export class ReconciliationController {
  constructor(
    private runReconciliationUseCase: RunReconciliationUseCase,
    private getDiscrepanciesUseCase: GetDiscrepanciesUseCase,
    private getSummaryUseCase: GetReconciliationSummaryUseCase,
  ) {}

  async run(request: FastifyRequest, reply: FastifyReply) {
    const body = (request.body || {}) as Record<string, unknown>;
    const tolerancePercent = typeof body.tolerancePercent === 'number'
      ? body.tolerancePercent
      : parseFloat(process.env.FEE_TOLERANCE_PERCENT || '2');
    const settlementWindowDays = typeof body.settlementWindowDays === 'number'
      ? body.settlementWindowDays
      : parseInt(process.env.SETTLEMENT_WINDOW_DAYS || '7', 10);

    const result = await this.runReconciliationUseCase.execute(
      tolerancePercent,
      settlementWindowDays,
    );

    return reply.status(200).send(result);
  }

  async getResults(
    request: FastifyRequest<{
      Querystring: {
        type?: string;
        pspName?: string;
        reconciliationRunId?: string;
        page?: string;
        pageSize?: string;
      };
    }>,
    reply: FastifyReply,
  ) {
    const { type, pspName, reconciliationRunId, page, pageSize } = request.query;

    const result = await this.getDiscrepanciesUseCase.execute({
      type,
      pspName,
      reconciliationRunId,
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
    });

    return reply.status(200).send(result);
  }

  async getDiscrepancies(
    request: FastifyRequest<{
      Querystring: {
        type?: string;
        pspName?: string;
        reconciliationRunId?: string;
        page?: string;
        pageSize?: string;
      };
    }>,
    reply: FastifyReply,
  ) {
    const { type, pspName, reconciliationRunId, page, pageSize } = request.query;

    // Only non-MATCHED results
    const validTypes = ['MISSING', 'DELAYED', 'MISMATCHED', 'ORPHANED'];
    const filterType = type && validTypes.includes(type) ? type : undefined;

    const result = await this.getDiscrepanciesUseCase.execute({
      type: filterType || undefined,
      excludeTypes: !filterType && !type ? ['MATCHED'] : undefined,
      pspName,
      reconciliationRunId,
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
    });

    return reply.status(200).send(result);
  }

  async getSummary(_request: FastifyRequest, reply: FastifyReply) {
    const result = await this.getSummaryUseCase.execute();
    return reply.status(200).send(result);
  }
}
