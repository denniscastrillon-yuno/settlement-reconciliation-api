import {
  IReconciliationRepository,
  DiscrepancyFilter,
  PaginatedResults,
} from '../../domain/interfaces/repositories/IReconciliationRepository.js';
import { ReconciliationResultDTO } from '../dto/ReconciliationResultDTO.js';
import { DiscrepancyType } from '../../domain/value-objects/DiscrepancyType.js';

export class GetDiscrepanciesUseCase {
  constructor(private reconciliationRepository: IReconciliationRepository) {}

  async execute(filter: {
    type?: string;
    excludeTypes?: string[];
    pspName?: string;
    reconciliationRunId?: string;
    page?: number;
    pageSize?: number;
    sortBy?: 'createdAt' | 'confidenceScore' | 'amountDifference';
    sortOrder?: 'asc' | 'desc';
  }): Promise<PaginatedResults<ReconciliationResultDTO>> {
    const domainFilter: DiscrepancyFilter = {
      type: filter.type ? (filter.type as DiscrepancyType) : undefined,
      excludeTypes: filter.excludeTypes?.map((t) => t as DiscrepancyType),
      pspName: filter.pspName,
      reconciliationRunId: filter.reconciliationRunId,
      page: filter.page || 1,
      pageSize: filter.pageSize || 20,
      sortBy: filter.sortBy,
      sortOrder: filter.sortOrder,
    };

    const results = await this.reconciliationRepository.findDiscrepancies(domainFilter);

    return {
      data: results.data.map((r) => ({
        id: r.id,
        reconciliationRunId: r.reconciliationRunId,
        transactionId: r.transactionId,
        settlementId: r.settlementId,
        discrepancyType: r.discrepancyType,
        confidenceScore: r.confidenceScore,
        expectedAmount: r.expectedAmount?.toString(),
        actualAmount: r.actualAmount?.toString(),
        amountDifference: r.amountDifference?.toString(),
        currency: r.currency,
        notes: r.notes,
        createdAt: r.createdAt.toISOString(),
      })),
      total: results.total,
      page: results.page,
      pageSize: results.pageSize,
      totalPages: results.totalPages,
    };
  }
}
