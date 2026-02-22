import { PrismaClient } from '@prisma/client';
import { TransactionGenerator } from './generators/TransactionGenerator.js';
import { SettlementGenerator } from './generators/SettlementGenerator.js';
import { DEFAULT_PSP_FEES } from '../infrastructure/config/psp-fees.config.js';

async function seed() {
  const prisma = new PrismaClient();

  try {
    console.log('Clearing existing data...');
    await prisma.reconciliationResult.deleteMany();
    await prisma.reconciliationRun.deleteMany();
    await prisma.settlement.deleteMany();
    await prisma.settlementBatch.deleteMany();
    await prisma.transaction.deleteMany();
    await prisma.pspFeeConfiguration.deleteMany();
    await prisma.auditLog.deleteMany();

    // Seed PSP fee configurations
    console.log('Seeding PSP fee configurations...');
    for (const config of DEFAULT_PSP_FEES) {
      await prisma.pspFeeConfiguration.create({
        data: {
          pspName: config.pspName,
          feeType: config.feeType,
          feeValue: config.feeValue,
          flatFee: config.flatFee || null,
          tieredRules: config.tieredRules ? JSON.stringify(config.tieredRules) : null,
          currency: config.currency,
          isActive: true,
        },
      });
    }
    console.log(`  Seeded ${DEFAULT_PSP_FEES.length} PSP fee configs`);

    // Generate transactions
    console.log('Generating transactions...');
    const txnGenerator = new TransactionGenerator(42);
    const transactions = txnGenerator.generate(380, 14);

    for (const txn of transactions) {
      await prisma.transaction.create({
        data: {
          id: txn.id,
          externalId: txn.externalId,
          customerId: txn.customerId,
          customerReference: txn.customerReference,
          amount: txn.amount,
          currency: txn.currency,
          pspName: txn.pspName,
          status: txn.status,
          createdAt: txn.createdAt,
          processedAt: txn.processedAt,
          metadata: txn.metadata,
        },
      });
    }

    const statusCounts = transactions.reduce(
      (acc, t) => {
        acc[t.status] = (acc[t.status] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );
    console.log(`  Seeded ${transactions.length} transactions`);
    console.log(`  Status distribution:`, statusCounts);

    // Generate settlements and batches
    console.log('Generating settlements...');
    const settlementGenerator = new SettlementGenerator(123);
    const { settlements, batches, expectedDiscrepancies } = settlementGenerator.generate(transactions);

    // Insert settlement batches first (FK constraint)
    console.log('Seeding settlement batches...');
    for (const batch of batches) {
      await prisma.settlementBatch.create({
        data: {
          id: batch.id,
          batchReference: batch.batchReference,
          pspName: batch.pspName,
          totalAmount: batch.totalAmount,
          currency: batch.currency,
          settledAt: batch.settledAt,
          transactionCount: batch.transactionCount,
        },
      });
    }
    console.log(`  Seeded ${batches.length} settlement batches`);

    for (const stl of settlements) {
      await prisma.settlement.create({
        data: {
          id: stl.id,
          transactionReference: stl.transactionReference,
          pspName: stl.pspName,
          settlementAmount: stl.settlementAmount,
          currency: stl.currency,
          settledAt: stl.settledAt,
          pspBatchId: stl.pspBatchId,
          pspFeeAmount: stl.pspFeeAmount,
          settlementBatchId: stl.settlementBatchId,
          metadata: stl.metadata,
        },
      });
    }

    console.log(`  Seeded ${settlements.length} settlements`);
    console.log(`  Expected discrepancies after reconciliation:`);
    console.log(`    MISSING (ghost transactions): ~${expectedDiscrepancies.missing}`);
    console.log(`    MISMATCHED (wrong amounts):   ~${expectedDiscrepancies.mismatched}`);
    console.log(`    ORPHANED (no matching txn):   ~${expectedDiscrepancies.orphaned}`);
    console.log(`    DELAYED (within window):      ~${expectedDiscrepancies.delayed}`);
    console.log(`    FUZZY MATCHED (Pass 2):       ~${expectedDiscrepancies.fuzzyMatched}`);

    // Create audit log entry
    await prisma.auditLog.create({
      data: {
        entityType: 'SYSTEM',
        entityId: 'SEED',
        action: 'DATABASE_SEEDED',
        performedBy: 'seed-script',
        changes: JSON.stringify({
          transactions: transactions.length,
          settlements: settlements.length,
          feeConfigs: DEFAULT_PSP_FEES.length,
          expectedDiscrepancies,
        }),
      },
    });

    console.log('\nSeed completed successfully!');
    console.log('Run `npm run dev` and POST to /api/reconciliation/run to see results.');
  } catch (error) {
    console.error('Seed failed:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

seed();
