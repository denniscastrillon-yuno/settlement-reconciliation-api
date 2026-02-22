# Settlement Reconciliation API

Automated settlement reconciliation service for AyobaMarket. Processes ~50K transactions/day across Nigeria, Kenya, South Africa, and the US through 5 PSPs, detecting missing settlements ("ghost transactions"), fee mismatches, and orphaned records.

## Quick Start

```bash
# Install dependencies
npm install

# Generate Prisma client and run migrations
npx prisma generate
npx prisma migrate dev --name init

# Seed test data (380 transactions, ~281 settlements, deliberate discrepancies)
npm run seed

# Start development server
npm run dev
```

Server runs at **http://localhost:3000** | Swagger docs at **http://localhost:3000/docs**

## Quick Test

```bash
# Run reconciliation (no body required)
curl -X POST http://localhost:3000/api/reconciliation/run

# View summary (counts + amounts grouped by currency)
curl http://localhost:3000/api/reconciliation/summary

# View missing settlement discrepancies
curl "http://localhost:3000/api/reconciliation/discrepancies?type=MISSING"

# View PSP fee configurations
curl http://localhost:3000/api/psp/fees

# Ingest a test transaction
curl -X POST http://localhost:3000/api/transactions/ingest \
  -H "Content-Type: application/json" \
  -d '{"transactions":[{"externalId":"TEST-001","customerId":"CUST-1","amount":"100.00","currency":"USD","pspName":"YunoUSD","status":"COMPLETED"}]}'
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/transactions/ingest` | Bulk import transactions (max 1000/batch) |
| POST | `/api/settlements/ingest` | Bulk import settlements (max 1000/batch) |
| POST | `/api/settlements/webhook` | Webhook for real-time settlement ingestion |
| POST | `/api/reconciliation/run` | Trigger reconciliation run |
| GET | `/api/reconciliation/results` | All results (paginated, filterable) |
| GET | `/api/reconciliation/discrepancies` | Unreconciled only (filterable by type, PSP) |
| GET | `/api/reconciliation/summary` | Dashboard: counts + amounts by type |
| GET | `/api/psp/fees` | List PSP fee configurations |
| POST | `/api/psp/fees` | Create/update PSP fee configuration |
| GET | `/api/health` | Health check |

### Query Parameters (GET endpoints)

- `type` — Filter by discrepancy type: `MATCHED`, `MISSING`, `DELAYED`, `MISMATCHED`, `ORPHANED`
- `pspName` — Filter by PSP name
- `reconciliationRunId` — Filter by specific run
- `page` / `pageSize` — Pagination (default: page 1, 20 per page)

## Matching Algorithm

The reconciliation engine uses a **two-pass matching algorithm**:

### Pass 1: Exact Match
Matches settlements to transactions by `transactionReference === externalId` AND `pspName` match. Confidence score: **1.0**.

### Pass 2: Fuzzy Match
For unmatched settleable transactions, finds candidates matching:
- Same PSP and currency
- Settlement within 0-7 days after transaction
- Amount within ±2% of expected (after fee calculation)

**Confidence scoring:**
```
score = 0.5 (base)
      + 0.3 * (1 - daysBetween/7)       // date proximity
      + 0.3 * (1 - amountDiffPct/2)      // amount accuracy
      + 0.2 if partialReferenceMatch     // reference similarity
```
Minimum threshold: **0.7** (below = no match)

## Discrepancy Classification

| Type | Condition | Description |
|------|-----------|-------------|
| **MATCHED** | Settlement found, amount within tolerance | Successfully reconciled |
| **MISSING** | No settlement, transaction >7 days old | Ghost transaction - requires investigation |
| **DELAYED** | No settlement, transaction 1-7 days old | Still within settlement window |
| **MISMATCHED** | Settlement found, amount beyond tolerance | Fee calculation error or incorrect settlement |
| **ORPHANED** | Settlement exists, no matching transaction | Unknown settlement source |

## Fee Types

| PSP | Type | Rate | Currency |
|-----|------|------|----------|
| FlutterwaveNG | PERCENTAGE | 1.4% | NGN |
| PaystackNG | MIXED | 1.5% + 100 NGN | NGN |
| PesaPalKE | PERCENTAGE | 2.9% | KES |
| PayfastZA | MIXED | 2.85% + 2 ZAR | ZAR |
| YunoUSD | PERCENTAGE | 2.0% | USD |

**Supported fee calculation types:**
- **PERCENTAGE**: `fee = amount * (rate / 100)`
- **FLAT**: `fee = flatAmount`
- **MIXED**: `fee = amount * (rate / 100) + flatAmount`
- **TIERED**: Amount-range-based rates with optional flat components

## Test Data

The seed script generates realistic test data with deliberate discrepancies:

- **380 transactions** over 14 days across 5 PSPs (FlutterwaveNG, PaystackNG, PesaPalKE, PayfastZA, YunoUSD)
- **~281 settlements** with correct fee deductions
- **~18 MISSING** — old completed transactions with no settlement
- **~7 MISMATCHED** — settlements with 5-15% amount errors
- **~5 ORPHANED** — settlements referencing non-existent transactions (one per PSP)
- **~10 DELAYED** — recent transactions still within settlement window

## Architecture

```
src/
├── domain/           # Entities, value objects, services (ZERO external deps)
│   ├── entities/     # Transaction, Settlement, ReconciliationResult
│   ├── value-objects/ # Money (decimal.js), DiscrepancyType, TransactionStatus
│   ├── services/     # MatchingEngine, FeeCalculator, DiscrepancyDetector
│   └── interfaces/   # Repository port interfaces
├── application/      # Use cases, DTOs
├── infrastructure/   # Prisma repositories, config
├── interfaces/       # Fastify routes, controllers, validators (Zod)
└── seed/             # Test data generators
```

**Dependency rule:** Domain ← Application ← Infrastructure/Interfaces (inner layers never depend on outer layers)

## Stack

- **Runtime:** Node.js + TypeScript (strict mode)
- **Framework:** Fastify 5 (3x faster than Express, native TypeScript)
- **ORM:** Prisma + SQLite (zero-config, no Docker needed)
- **Money:** decimal.js (exact arithmetic, no floating-point errors)
- **Validation:** Zod (runtime validation + TypeScript type inference)
- **Docs:** @fastify/swagger + @fastify/swagger-ui
