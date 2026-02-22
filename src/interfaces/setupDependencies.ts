import { PrismaClient } from '@prisma/client';
import { FeeCalculator, FeeConfiguration } from '../domain/services/FeeCalculator.js';
import { MatchingEngine } from '../domain/services/MatchingEngine.js';
import { DiscrepancyDetector } from '../domain/services/DiscrepancyDetector.js';
import { PrismaTransactionRepository } from '../infrastructure/database/repositories/PrismaTransactionRepository.js';
import { PrismaSettlementRepository } from '../infrastructure/database/repositories/PrismaSettlementRepository.js';
import { PrismaReconciliationRepository } from '../infrastructure/database/repositories/PrismaReconciliationRepository.js';
import { PrismaFeeRepository } from '../infrastructure/database/repositories/PrismaFeeRepository.js';
import { IngestTransactionsUseCase } from '../application/use-cases/IngestTransactionsUseCase.js';
import { IngestSettlementsUseCase } from '../application/use-cases/IngestSettlementsUseCase.js';
import { RunReconciliationUseCase, PspFeeConfigProvider } from '../application/use-cases/RunReconciliationUseCase.js';
import { GetDiscrepanciesUseCase } from '../application/use-cases/GetDiscrepanciesUseCase.js';
import { GetReconciliationSummaryUseCase } from '../application/use-cases/GetReconciliationSummaryUseCase.js';
import { ConfigurePspFeesUseCase } from '../application/use-cases/ConfigurePspFeesUseCase.js';
import { TransactionController } from './http/controllers/TransactionController.js';
import { SettlementController } from './http/controllers/SettlementController.js';
import { ReconciliationController } from './http/controllers/ReconciliationController.js';
import { PspController } from './http/controllers/PspController.js';
import { FeeType } from '../domain/services/FeeCalculator.js';

export interface Dependencies {
  prisma: PrismaClient;
  transactionController: TransactionController;
  settlementController: SettlementController;
  reconciliationController: ReconciliationController;
  pspController: PspController;
}

class PrismaFeeConfigProvider implements PspFeeConfigProvider {
  constructor(private prisma: PrismaClient) {}

  async getActiveConfigs(): Promise<Map<string, FeeConfiguration>> {
    const configs = await this.prisma.pspFeeConfiguration.findMany({
      where: { isActive: true },
    });

    const map = new Map<string, FeeConfiguration>();
    for (const c of configs) {
      map.set(c.pspName, {
        pspName: c.pspName,
        feeType: c.feeType as FeeType,
        feeValue: c.feeValue,
        flatFee: c.flatFee || undefined,
        tieredRules: c.tieredRules ? JSON.parse(c.tieredRules) : undefined,
        currency: c.currency,
      });
    }
    return map;
  }
}

export function setupDependencies(): Dependencies {
  const prisma = new PrismaClient();

  // Domain services
  const feeCalculator = new FeeCalculator();
  const matchingEngine = new MatchingEngine(feeCalculator);
  const discrepancyDetector = new DiscrepancyDetector(feeCalculator);

  // Repositories
  const transactionRepository = new PrismaTransactionRepository(prisma);
  const settlementRepository = new PrismaSettlementRepository(prisma);
  const reconciliationRepository = new PrismaReconciliationRepository(prisma);
  const feeRepository = new PrismaFeeRepository(prisma);

  // Fee config provider
  const feeConfigProvider = new PrismaFeeConfigProvider(prisma);

  // Use cases
  const ingestTransactionsUseCase = new IngestTransactionsUseCase(transactionRepository);
  const ingestSettlementsUseCase = new IngestSettlementsUseCase(settlementRepository);
  const runReconciliationUseCase = new RunReconciliationUseCase(
    transactionRepository,
    settlementRepository,
    reconciliationRepository,
    matchingEngine,
    discrepancyDetector,
    feeConfigProvider,
  );
  const getDiscrepanciesUseCase = new GetDiscrepanciesUseCase(reconciliationRepository);
  const getSummaryUseCase = new GetReconciliationSummaryUseCase(reconciliationRepository);
  const configurePspFeesUseCase = new ConfigurePspFeesUseCase(feeRepository);

  // Controllers
  const transactionController = new TransactionController(ingestTransactionsUseCase);
  const settlementController = new SettlementController(ingestSettlementsUseCase);
  const reconciliationController = new ReconciliationController(
    runReconciliationUseCase,
    getDiscrepanciesUseCase,
    getSummaryUseCase,
  );
  const pspController = new PspController(configurePspFeesUseCase);

  return {
    prisma,
    transactionController,
    settlementController,
    reconciliationController,
    pspController,
  };
}
