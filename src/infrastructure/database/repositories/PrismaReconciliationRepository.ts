import { PrismaClient, ReconciliationResult as PrismaResult } from '@prisma/client';
import { ReconciliationResult } from '../../../domain/entities/ReconciliationResult.js';
import { DiscrepancyType } from '../../../domain/value-objects/DiscrepancyType.js';
import { Money } from '../../../domain/value-objects/Money.js';
import {
  IReconciliationRepository,
  ReconciliationRunData,
  ReconciliationSummary,
  DiscrepancyFilter,
  PaginatedResults,
} from '../../../domain/interfaces/repositories/IReconciliationRepository.js';

export class PrismaReconciliationRepository implements IReconciliationRepository {
  constructor(private prisma: PrismaClient) {}

  async createRun(run: ReconciliationRunData): Promise<ReconciliationRunData> {
    const record = await this.prisma.reconciliationRun.create({
      data: {
        id: run.id,
        startedAt: run.startedAt,
        status: run.status,
        transactionsProcessed: run.transactionsProcessed,
        settlementsProcessed: run.settlementsProcessed,
        matchedCount: run.matchedCount,
        missingCount: run.missingCount,
        delayedCount: run.delayedCount,
        mismatchedCount: run.mismatchedCount,
        orphanedCount: run.orphanedCount,
        totalDiscrepancyAmount: run.totalDiscrepancyAmount || null,
      },
    });
    return this.runToDomain(record);
  }

  async updateRun(
    id: string,
    data: Partial<ReconciliationRunData>,
  ): Promise<ReconciliationRunData> {
    const record = await this.prisma.reconciliationRun.update({
      where: { id },
      data: {
        completedAt: data.completedAt,
        status: data.status,
        transactionsProcessed: data.transactionsProcessed,
        settlementsProcessed: data.settlementsProcessed,
        matchedCount: data.matchedCount,
        missingCount: data.missingCount,
        delayedCount: data.delayedCount,
        mismatchedCount: data.mismatchedCount,
        orphanedCount: data.orphanedCount,
        totalDiscrepancyAmount: data.totalDiscrepancyAmount,
      },
    });
    return this.runToDomain(record);
  }

  async saveResults(results: ReconciliationResult[]): Promise<number> {
    let count = 0;
    // Batch in groups of 50 for SQLite
    const batchSize = 50;
    for (let i = 0; i < results.length; i += batchSize) {
      const batch = results.slice(i, i + batchSize);
      await this.prisma.$transaction(async (tx) => {
        for (const r of batch) {
          await tx.reconciliationResult.create({
            data: {
              id: r.id,
              reconciliationRunId: r.reconciliationRunId,
              transactionId: r.transactionId || null,
              settlementId: r.settlementId || null,
              discrepancyType: r.discrepancyType,
              confidenceScore: r.confidenceScore,
              expectedAmount: r.expectedAmount?.toString() || null,
              actualAmount: r.actualAmount?.toString() || null,
              amountDifference: r.amountDifference?.toString() || null,
              currency: r.currency || null,
              notes: r.notes || null,
              createdAt: r.createdAt,
            },
          });
          count++;
        }
      });
    }
    return count;
  }

  async findRunById(id: string): Promise<ReconciliationRunData | null> {
    const record = await this.prisma.reconciliationRun.findUnique({
      where: { id },
    });
    return record ? this.runToDomain(record) : null;
  }

  async findResultsByRunId(runId: string): Promise<ReconciliationResult[]> {
    const records = await this.prisma.reconciliationResult.findMany({
      where: { reconciliationRunId: runId },
    });
    return records.map(this.resultToDomain);
  }

  async findDiscrepancies(
    filter: DiscrepancyFilter,
  ): Promise<PaginatedResults<ReconciliationResult>> {
    const page = filter.page || 1;
    const pageSize = filter.pageSize || 20;
    const skip = (page - 1) * pageSize;

    const where: Record<string, unknown> = {};

    if (filter.type) {
      where.discrepancyType = filter.type;
    }

    if (filter.excludeTypes?.length) {
      where.discrepancyType = { ...(where.discrepancyType as object || {}), notIn: filter.excludeTypes };
    }

    if (filter.reconciliationRunId) {
      where.reconciliationRunId = filter.reconciliationRunId;
    }

    // For PSP filtering, we need to join through transaction or settlement
    if (filter.pspName) {
      where.OR = [
        { transaction: { pspName: filter.pspName } },
        { settlement: { pspName: filter.pspName } },
      ];
    }

    const [records, total] = await Promise.all([
      this.prisma.reconciliationResult.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { [filter.sortBy || 'createdAt']: filter.sortOrder || 'desc' },
        include: { transaction: true, settlement: true },
      }),
      this.prisma.reconciliationResult.count({ where }),
    ]);

    return {
      data: records.map(this.resultToDomain),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async getSummary(): Promise<ReconciliationSummary> {
    const runs = await this.prisma.reconciliationRun.findMany({
      orderBy: { startedAt: 'desc' },
    });

    const latestRun = runs.length > 0 ? this.runToDomain(runs[0]) : undefined;

    // Get aggregate counts from latest run results
    const discrepancyCounts: Record<string, number> = {};
    const discrepancyAmounts: Record<string, string> = {};

    if (latestRun) {
      const results = await this.prisma.reconciliationResult.findMany({
        where: { reconciliationRunId: latestRun.id },
      });

      for (const type of Object.values(DiscrepancyType)) {
        const typeResults = results.filter((r) => r.discrepancyType === type);
        discrepancyCounts[type] = typeResults.length;

        const amountsByCurrency = new Map<string, Money>();
        for (const r of typeResults) {
          if (r.amountDifference) {
            const cur = r.currency || 'USD';
            const current = amountsByCurrency.get(cur) || Money.zero(cur);
            amountsByCurrency.set(cur, current.add(new Money(r.amountDifference, cur).abs()));
          }
        }
        const amounts: Record<string, string> = {};
        for (const [cur, money] of amountsByCurrency) {
          amounts[cur] = money.toString();
        }
        discrepancyAmounts[type] = JSON.stringify(amounts);
      }
    }

    return {
      totalRuns: runs.length,
      latestRun,
      discrepancyCounts,
      discrepancyAmounts,
    };
  }

  async findAllRuns(): Promise<ReconciliationRunData[]> {
    const records = await this.prisma.reconciliationRun.findMany({
      orderBy: { startedAt: 'desc' },
    });
    return records.map(this.runToDomain);
  }

  private runToDomain(record: {
    id: string;
    startedAt: Date;
    completedAt: Date | null;
    status: string;
    transactionsProcessed: number;
    settlementsProcessed: number;
    matchedCount: number;
    missingCount: number;
    delayedCount: number;
    mismatchedCount: number;
    orphanedCount: number;
    totalDiscrepancyAmount: string | null;
  }): ReconciliationRunData {
    return {
      id: record.id,
      startedAt: record.startedAt,
      completedAt: record.completedAt || undefined,
      status: record.status,
      transactionsProcessed: record.transactionsProcessed,
      settlementsProcessed: record.settlementsProcessed,
      matchedCount: record.matchedCount,
      missingCount: record.missingCount,
      delayedCount: record.delayedCount,
      mismatchedCount: record.mismatchedCount,
      orphanedCount: record.orphanedCount,
      totalDiscrepancyAmount: record.totalDiscrepancyAmount || undefined,
    };
  }

  private resultToDomain(record: PrismaResult): ReconciliationResult {
    const currency = record.currency || 'USD';
    return new ReconciliationResult({
      id: record.id,
      reconciliationRunId: record.reconciliationRunId,
      transactionId: record.transactionId || undefined,
      settlementId: record.settlementId || undefined,
      discrepancyType: record.discrepancyType as DiscrepancyType,
      confidenceScore: record.confidenceScore,
      expectedAmount: record.expectedAmount
        ? new Money(record.expectedAmount, currency)
        : undefined,
      actualAmount: record.actualAmount
        ? new Money(record.actualAmount, currency)
        : undefined,
      amountDifference: record.amountDifference
        ? new Money(record.amountDifference, currency)
        : undefined,
      currency,
      notes: record.notes || undefined,
      createdAt: record.createdAt,
    });
  }
}
