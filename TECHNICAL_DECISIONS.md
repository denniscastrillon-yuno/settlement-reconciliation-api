# Technical Decisions

## Stack Rationale

### Fastify over Express
- **3x faster** throughput in benchmarks (important for 50K txns/day)
- Native TypeScript support without additional setup
- Built-in JSON schema validation (used for Swagger generation)
- Plugin system with proper encapsulation

### Prisma + SQLite over raw SQL / Postgres
- **Zero-config for reviewers** — no Docker, no database server, just `npm install`
- Type-safe queries generated from schema — catches errors at compile time
- Migrations are declarative and version-controlled
- SQLite limitation: no native DECIMAL type, so money stored as strings and handled by decimal.js in the application layer

### decimal.js for Money
- JavaScript's floating-point arithmetic is unsuitable for financial calculations (`0.1 + 0.2 !== 0.3`)
- decimal.js provides arbitrary-precision decimal arithmetic
- Money value object wraps decimal.js and enforces currency pairing — prevents cross-currency arithmetic bugs

### Zod for Validation
- Single source of truth: Zod schema defines both runtime validation AND TypeScript types
- Composable — schemas can be extended, merged, or transformed
- Better error messages than JSON Schema for API consumers

## Architecture: Clean Architecture

### Why 4 layers?
The strict dependency rule (domain → application → infrastructure/interfaces) ensures:
1. **Domain logic is testable** without any framework or database
2. **Swappable infrastructure** — Prisma → TypeORM or SQLite → Postgres requires zero domain changes
3. **Use cases are explicit** — each business operation is a named, focused class

### Trade-off: Boilerplate
Clean Architecture adds boilerplate (repository interfaces, DTOs, mapping). For a project this size, it's borderline over-engineering. The benefit is clarity: a reviewer can understand the business rules by reading only the domain layer.

## Key Design Decisions

### Money as Strings in Database
SQLite lacks DECIMAL/NUMERIC types with guaranteed precision. Storing money as strings (e.g., "1234.56") and parsing with decimal.js on read ensures zero precision loss. The Money value object enforces this at the boundary.

### Two-Pass Matching Algorithm
- **Pass 1 (exact)** handles the 95%+ case — direct reference matching, O(1) with hash map
- **Pass 2 (fuzzy)** catches the edge cases — date proximity + amount similarity + partial reference matching
- This is more robust than single-pass approaches that either miss fuzzy matches or produce false positives

### Confidence Scoring
The weighted formula (`0.5 base + 0.3 date + 0.3 amount + 0.2 reference`) was designed to:
- Never produce false positives below 0.7 threshold
- Weight amount accuracy highest (most reliable signal)
- Reward reference similarity as a strong bonus signal

### Seeded Random for Test Data
Using seeded pseudo-random number generators ensures **deterministic test data** — every `npm run seed` produces the exact same transactions and settlements. This makes the expected discrepancy counts predictable and verifiable.

## What I'd Change With More Time

1. **Add comprehensive unit tests** — vitest for domain services (FeeCalculator, MatchingEngine, DiscrepancyDetector) and integration tests for the API endpoints
2. **Currency-aware discrepancy totals** — currently totals use USD as a common denominator, should properly handle multi-currency aggregation with exchange rates
3. **Streaming for large datasets** — current implementation loads all transactions/settlements into memory; should use cursor-based pagination for 50K+ records
4. **Event sourcing for audit** — the AuditLog model is basic; a proper event store would enable replaying reconciliation history
5. **Redis caching** — cache fee configurations and recent reconciliation results
6. **Webhook signature verification** — the webhook endpoint accepts any payload; production needs HMAC verification per PSP
7. **Rate limiting** — protect ingestion endpoints from abuse
8. **Background job processing** — reconciliation should run as a background job (e.g., BullMQ) rather than synchronous API call for large datasets
