-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "externalId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "customerReference" TEXT,
    "amount" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "pspName" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" DATETIME,
    "metadata" TEXT
);

-- CreateTable
CREATE TABLE "Settlement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "transactionReference" TEXT NOT NULL,
    "pspName" TEXT NOT NULL,
    "settlementAmount" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "settledAt" DATETIME NOT NULL,
    "pspBatchId" TEXT,
    "pspFeeAmount" TEXT,
    "settlementBatchId" TEXT,
    "metadata" TEXT,
    CONSTRAINT "Settlement_settlementBatchId_fkey" FOREIGN KEY ("settlementBatchId") REFERENCES "SettlementBatch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SettlementBatch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "batchReference" TEXT NOT NULL,
    "pspName" TEXT NOT NULL,
    "totalAmount" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "settledAt" DATETIME NOT NULL,
    "transactionCount" INTEGER NOT NULL
);

-- CreateTable
CREATE TABLE "ReconciliationResult" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reconciliationRunId" TEXT NOT NULL,
    "transactionId" TEXT,
    "settlementId" TEXT,
    "discrepancyType" TEXT NOT NULL,
    "confidenceScore" REAL NOT NULL,
    "expectedAmount" TEXT,
    "actualAmount" TEXT,
    "amountDifference" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReconciliationResult_reconciliationRunId_fkey" FOREIGN KEY ("reconciliationRunId") REFERENCES "ReconciliationRun" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ReconciliationResult_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ReconciliationResult_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "Settlement" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ReconciliationRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    "status" TEXT NOT NULL,
    "transactionsProcessed" INTEGER NOT NULL DEFAULT 0,
    "settlementsProcessed" INTEGER NOT NULL DEFAULT 0,
    "matchedCount" INTEGER NOT NULL DEFAULT 0,
    "missingCount" INTEGER NOT NULL DEFAULT 0,
    "delayedCount" INTEGER NOT NULL DEFAULT 0,
    "mismatchedCount" INTEGER NOT NULL DEFAULT 0,
    "orphanedCount" INTEGER NOT NULL DEFAULT 0,
    "totalDiscrepancyAmount" TEXT
);

-- CreateTable
CREATE TABLE "PspFeeConfiguration" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pspName" TEXT NOT NULL,
    "feeType" TEXT NOT NULL,
    "feeValue" TEXT NOT NULL,
    "flatFee" TEXT,
    "tieredRules" TEXT,
    "currency" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "performedBy" TEXT NOT NULL,
    "changes" TEXT,
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_externalId_key" ON "Transaction"("externalId");

-- CreateIndex
CREATE INDEX "Transaction_pspName_createdAt_idx" ON "Transaction"("pspName", "createdAt");

-- CreateIndex
CREATE INDEX "Transaction_status_idx" ON "Transaction"("status");

-- CreateIndex
CREATE INDEX "Settlement_transactionReference_idx" ON "Settlement"("transactionReference");

-- CreateIndex
CREATE INDEX "Settlement_pspName_settledAt_idx" ON "Settlement"("pspName", "settledAt");

-- CreateIndex
CREATE INDEX "Settlement_settlementBatchId_idx" ON "Settlement"("settlementBatchId");

-- CreateIndex
CREATE UNIQUE INDEX "SettlementBatch_batchReference_key" ON "SettlementBatch"("batchReference");

-- CreateIndex
CREATE INDEX "ReconciliationResult_reconciliationRunId_idx" ON "ReconciliationResult"("reconciliationRunId");

-- CreateIndex
CREATE INDEX "ReconciliationResult_discrepancyType_idx" ON "ReconciliationResult"("discrepancyType");

-- CreateIndex
CREATE INDEX "ReconciliationResult_transactionId_idx" ON "ReconciliationResult"("transactionId");

-- CreateIndex
CREATE INDEX "ReconciliationResult_settlementId_idx" ON "ReconciliationResult"("settlementId");

-- CreateIndex
CREATE UNIQUE INDEX "PspFeeConfiguration_pspName_key" ON "PspFeeConfiguration"("pspName");

-- CreateIndex
CREATE INDEX "PspFeeConfiguration_pspName_isActive_idx" ON "PspFeeConfiguration"("pspName", "isActive");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_timestamp_idx" ON "AuditLog"("timestamp");
