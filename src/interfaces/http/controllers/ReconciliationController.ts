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
        sortBy?: string;
        sortOrder?: string;
      };
    }>,
    reply: FastifyReply,
  ) {
    const { type, pspName, reconciliationRunId, page, pageSize, sortBy, sortOrder } = request.query;

    const validSortBy = ['createdAt', 'confidenceScore', 'amountDifference'] as const;
    const validSortOrder = ['asc', 'desc'] as const;

    const result = await this.getDiscrepanciesUseCase.execute({
      type,
      pspName,
      reconciliationRunId,
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
      sortBy: sortBy && validSortBy.includes(sortBy as typeof validSortBy[number])
        ? sortBy as typeof validSortBy[number]
        : undefined,
      sortOrder: sortOrder && validSortOrder.includes(sortOrder as typeof validSortOrder[number])
        ? sortOrder as typeof validSortOrder[number]
        : undefined,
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
        sortBy?: string;
        sortOrder?: string;
      };
    }>,
    reply: FastifyReply,
  ) {
    const { type, pspName, reconciliationRunId, page, pageSize, sortBy, sortOrder } = request.query;

    // Only non-MATCHED results
    const validTypes = ['MISSING', 'DELAYED', 'MISMATCHED', 'ORPHANED'];
    const filterType = type && validTypes.includes(type) ? type : undefined;

    const validSortBy = ['createdAt', 'confidenceScore', 'amountDifference'] as const;
    const validSortOrder = ['asc', 'desc'] as const;

    const result = await this.getDiscrepanciesUseCase.execute({
      type: filterType || undefined,
      excludeTypes: !filterType && !type ? ['MATCHED'] : undefined,
      pspName,
      reconciliationRunId,
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
      sortBy: sortBy && validSortBy.includes(sortBy as typeof validSortBy[number])
        ? sortBy as typeof validSortBy[number]
        : undefined,
      sortOrder: sortOrder && validSortOrder.includes(sortOrder as typeof validSortOrder[number])
        ? sortOrder as typeof validSortOrder[number]
        : undefined,
    });

    return reply.status(200).send(result);
  }

  async getSummary(_request: FastifyRequest, reply: FastifyReply) {
    const result = await this.getSummaryUseCase.execute();
    return reply.status(200).send(result);
  }
}
