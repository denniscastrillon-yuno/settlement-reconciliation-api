# QA Review Plan - AyobaMarket Settlement Reconciliation API

## Objective: Guarantee 100/100 Points

This document is the QA blueprint. Every item below maps directly to the CHALLENGE.md evaluation criteria. The development agent MUST satisfy every checkpoint to achieve the maximum score.

---

## SCORING BREAKDOWN

| Category | Points | Weight |
|---|---|---|
| Settlement matching algorithm accuracy | 25 | HIGHEST |
| Discrepancy detection & classification | 20 | HIGH |
| Fee calculation & validation logic | 15 | MEDIUM-HIGH |
| Code structure, readability, domain modeling | 15 | MEDIUM-HIGH |
| Quality and realism of test data | 10 | MEDIUM |
| API/interface design & usability | 10 | MEDIUM |
| Documentation quality & technical decisions | 5 | LOW |

---

## SECTION 1: Settlement Matching Algorithm (25 pts)

### 1.1 Core Matching Logic
- [ ] **Reference ID matching**: Algorithm matches settlements to transactions using reference IDs
- [ ] **Fuzzy/flexible reference matching**: Must handle "reference ID formats might vary slightly between systems" (e.g., prefixes, case differences, dashes vs no dashes)
- [ ] **Amount-aware matching**: Matching considers amounts (settlement = transaction - fees), NOT exact amount match
- [ ] **Date-aware matching**: Settlements can arrive 1-7 days AFTER transaction date. The matcher must accept this window
- [ ] **PSP-aware matching**: Matching considers the PSP identifier to avoid cross-PSP false matches

### 1.2 Matching Results Output
- [ ] **Matched transactions**: Clear list of successfully reconciled (transaction + settlement pair)
- [ ] **Unmatched transactions**: Transactions with no settlement
- [ ] **Discrepancies list**: Transactions where settlement exists but something is wrong
- [ ] **Each result includes**: transaction ID, settlement ID, amounts, dates, PSP, status

### 1.3 Edge Cases the Matcher MUST Handle
- [ ] Settlement arrives on day 1 (same day) - should match
- [ ] Settlement arrives on day 7 (max window) - should match
- [ ] Settlement for a FAILED transaction - should NOT match (only successful transactions get settlements)
- [ ] Settlement for a PENDING transaction - should NOT match
- [ ] Multiple settlements for same transaction reference - detect duplicate
- [ ] Settlement amount is less than transaction due to fees - should still match (within tolerance)
- [ ] Transaction with no settlement but within 7-day window - classify as "delayed", not "missing"

### QA VERIFICATION TESTS (Matching):
```
TEST 1: Load all test data -> run matching -> count matched should be ~250 (matching the settlement records to transactions)
TEST 2: No false positives - failed/pending transactions should NOT appear as "missing settlement"
TEST 3: Timing - transaction from day 1 with settlement from day 4 should match
TEST 4: Amounts - transaction $100 with settlement $97.20 (after 2.5% + $0.30 fee) should match
TEST 5: Reference variation - if settlement ref has prefix "PSP_" and transaction doesn't, still matches
```

---

## SECTION 2: Discrepancy Detection & Classification (20 pts)

### 2.1 Required Discrepancy Categories (ALL FOUR ARE MANDATORY)
- [ ] **MISSING_SETTLEMENT**: Transaction succeeded 7+ days ago, NO settlement record exists
  - Must have: transaction ID, date, amount, PSP, days since transaction
- [ ] **AMOUNT_MISMATCH**: Settlement exists but amount differs from expected (after standard fees) by more than threshold
  - Must have: transaction ID, expected amount, actual amount, difference, percentage deviation
- [ ] **DELAYED_SETTLEMENT**: Transaction succeeded, no settlement yet, but still within PSP's normal settlement window (< 7 days)
  - Must have: transaction ID, date, expected settlement date, days remaining
- [ ] **ORPHANED_SETTLEMENT**: Settlement record exists but NO matching transaction
  - Must have: settlement ID, amount, date, PSP, reason it couldn't match

### 2.2 Discrepancy Endpoint Requirements
- [ ] **Query/filter by type**: Endpoint returns discrepancies filtered by category
- [ ] **Actionable context**: Each discrepancy includes enough info for a finance person (no raw IDs only)
- [ ] **Summary/dashboard endpoint**: Returns counts by discrepancy type + total monetary value at risk
  - Example response:
    ```json
    {
      "summary": {
        "missing_settlements": { "count": 18, "total_value": 4230.50 },
        "amount_mismatches": { "count": 7, "total_value": 156.30 },
        "delayed_settlements": { "count": 10, "total_value": 2100.00 },
        "orphaned_settlements": { "count": 4, "total_value": 890.00 },
        "total_at_risk": 7376.80
      }
    }
    ```

### 2.3 Critical Classification Logic
- [ ] Only SUCCESSFUL transactions can have "missing" settlements (failed/pending are excluded)
- [ ] "Delayed" vs "Missing" cutoff: 7 days is the boundary
- [ ] Amount mismatch threshold: >2% deviation from expected (after fees)
- [ ] Orphaned settlements don't count as "at risk" money (money received without matching tx)

### QA VERIFICATION TESTS (Discrepancies):
```
TEST 1: GET discrepancies -> verify exactly 4 categories present
TEST 2: Missing settlements count should be 15-20 (per test data spec)
TEST 3: Amount mismatches count should be 5-10
TEST 4: Orphaned settlements count should be 3-5
TEST 5: Delayed settlements count should be 8-12
TEST 6: Summary endpoint returns correct total monetary values
TEST 7: Each discrepancy includes transaction_id, date, amount, psp, description
```

---

## SECTION 3: Fee Calculation & Validation (15 pts)

### 3.1 Fee Structure Configuration
- [ ] **Per-PSP fee configuration**: Each of the 4 PSPs has its own fee structure
- [ ] **Fee types supported**:
  - Percentage-based (e.g., 2.5%)
  - Flat fee (e.g., $0.30)
  - Combined (percentage + flat fee, e.g., 2.5% + $0.30)
  - Tiered fees (optional but shows depth, e.g., different rate above $100)
- [ ] **Fee configuration is NOT hardcoded** - must be configurable (config file, database, or API)

### 3.2 Expected Fee Structures for Test PSPs
```
Recommended PSP fee structures (must be documented):
- FlutterwaveNG: 1.4% (local) or 3.8% (international) - suggest flat 2.5% + $0.30 for simplicity
- PaystackNG:    1.5% + $0.25 flat fee
- PesaPalKE:     3.0% flat percentage
- PayfastZA:     2.0% + $0.50 flat fee
```

### 3.3 Fee Calculation Logic
- [ ] `expected_settlement = transaction_amount - (transaction_amount * percentage_fee) - flat_fee`
- [ ] Calculation handles edge cases: very small amounts, zero fees, rounding
- [ ] Currency-aware: fees might be in different currencies than the transaction

### 3.4 Fee Validation & Reporting
- [ ] Threshold detection: flag when `|actual - expected| / expected > 0.02` (2%)
- [ ] Clear reporting format: "Expected $97.00 after 3% fee, but received $95.50 - potential unexpected fee of $1.50"
- [ ] Fee discrepancies are separate from "amount mismatches" OR clearly labeled within them

### QA VERIFICATION TESTS (Fees):
```
TEST 1: For a $100 transaction through FlutterwaveNG (2.5% + $0.30):
         expected_settlement = 100 - 2.50 - 0.30 = $97.20
TEST 2: For a $10 transaction through PesaPalKE (3.0%):
         expected_settlement = 10 - 0.30 = $9.70
TEST 3: Settlement of $94.00 for a $100 tx with expected $97.20 -> FLAG as mismatch (3.3% deviation > 2%)
TEST 4: Settlement of $97.00 for expected $97.20 -> might NOT flag (0.2% deviation < 2%)
TEST 5: Fee configuration can be changed without code changes
```

---

## SECTION 4: Code Structure & Domain Modeling (15 pts)

### 4.1 Project Structure
- [ ] **Clear separation of concerns**:
  - Models/Entities layer (Transaction, Settlement, Discrepancy, FeeConfig)
  - Service/Business logic layer (MatchingEngine, FeeCalculator, DiscrepancyDetector)
  - API/Controller layer (routes/endpoints)
  - Data/Repository layer (data access)
- [ ] **No god files** - no single file doing everything
- [ ] **Consistent naming conventions** throughout

### 4.2 Domain Modeling Quality
- [ ] **Transaction entity** has: id, timestamp, amount, currency, psp_id, status, customer_reference, merchant_reference
- [ ] **Settlement entity** has: id, transaction_reference, settlement_date, amount, currency, psp_id, batch_id (optional)
- [ ] **Discrepancy entity** has: id, type (enum), transaction_id, settlement_id, expected_amount, actual_amount, description, severity
- [ ] **FeeConfig entity** has: psp_id, percentage_fee, flat_fee, currency, effective_date
- [ ] **ReconciliationResult** has: matched pairs, unmatched transactions, discrepancies, summary stats

### 4.3 Code Quality Checklist
- [ ] Proper error handling (not just happy path)
- [ ] Input validation on API endpoints
- [ ] No hardcoded magic numbers (thresholds, windows, etc. are configurable)
- [ ] Appropriate use of types/interfaces
- [ ] Business logic is testable (not coupled to HTTP layer)
- [ ] Clean imports, no unused dependencies

### 4.4 Language/Framework Specific
- [ ] If Go: proper package structure, interfaces, error handling
- [ ] If Python: type hints, proper module structure, Pydantic/dataclasses for models
- [ ] If Node/TS: proper typing, clear module boundaries
- [ ] If Kotlin/Java: proper OOP, DTOs, service layer pattern

---

## SECTION 5: Test Data Quality & Realism (10 pts)

### 5.1 Mandatory Data Requirements
- [ ] **300+ transactions** across 14-day period
- [ ] **Mix of statuses**: successful, failed, pending (ONLY successful should have settlements)
- [ ] **4 PSPs**: FlutterwaveNG, PaystackNG, PesaPalKE, PayfastZA
- [ ] **Amount range**: $5 to $500 USD equivalent
- [ ] **4 currencies**: NGN, KES, ZAR, USD
- [ ] **Transaction fields**: unique ID, timestamp, amount, currency, PSP identifier, status, customer reference

### 5.2 Settlement Data Requirements
- [ ] **250+ settlement records** (~17% reconciliation issues rate)
- [ ] **Settlement dates**: 1-5 days after corresponding transaction dates
- [ ] **Settlement amounts**: Reflect PSP fees (e.g., 2.5% + $0.30)
- [ ] **Deliberate discrepancies**:
  - 15-20 missing settlements
  - 5-10 amount mismatches
  - 3-5 orphaned settlements
  - 8-12 delayed settlements

### 5.3 Realism Checks
- [ ] Transaction IDs look realistic (UUIDs or sequential with prefix)
- [ ] Timestamps are spread across business hours (not all at midnight)
- [ ] Currency amounts are realistic for the currency (NGN amounts should be 1000s, not $5)
- [ ] PSP distribution is somewhat realistic (not perfectly equal 25% each)
- [ ] Some transactions on weekends (but fewer)
- [ ] Failed transactions should NOT have settlements
- [ ] Settlement references correlate to transaction references (with possible format variations)

### 5.4 Data Verification Script
The data should be verifiable:
```
VERIFY: total transactions >= 300
VERIFY: total settlements >= 250
VERIFY: transactions with status "successful" >= 270 (90%)
VERIFY: transactions with status "failed" or "pending" >= 30
VERIFY: distinct PSPs = 4
VERIFY: distinct currencies = 4
VERIFY: date range covers 14 days
VERIFY: amount range $5-$500 USD equivalent
VERIFY: missing settlements (successful tx with no settlement after 7+ days) = 15-20
VERIFY: amount mismatches = 5-10
VERIFY: orphaned settlements = 3-5
VERIFY: delayed settlements = 8-12
```

---

## SECTION 6: API/Interface Design & Usability (10 pts)

### 6.1 Required Endpoints/Functions

| Endpoint | Method | Purpose | Required? |
|---|---|---|---|
| POST /transactions/import | POST | Load transaction data | YES |
| POST /settlements/import | POST | Load settlement data | YES |
| POST /reconciliation/run | POST | Execute the matching engine | YES |
| GET /reconciliation/results | GET | Get matching results | YES |
| GET /discrepancies | GET | List all discrepancies | YES |
| GET /discrepancies?type=missing | GET | Filter by type | YES |
| GET /discrepancies/summary | GET | Dashboard summary | YES |
| GET /fees/config | GET | View fee configurations | RECOMMENDED |
| PUT /fees/config/{psp} | PUT | Update PSP fee config | RECOMMENDED |

### 6.2 API Quality Checks
- [ ] **Consistent response format**: All endpoints use same envelope (e.g., `{ data, meta, errors }`)
- [ ] **Proper HTTP status codes**: 200, 201, 400, 404, 500
- [ ] **Pagination**: Results with many items should support pagination
- [ ] **Filtering**: Discrepancies can be filtered by type, PSP, date range
- [ ] **Sorting**: Results can be sorted (by amount, date, severity)
- [ ] **Error responses**: Clear error messages with details
- [ ] **Content-Type**: JSON responses with proper headers

### 6.3 Usability for Finance Team
- [ ] Endpoints are intuitive (a non-technical person can understand the URL structure)
- [ ] Response data includes human-readable descriptions, not just codes
- [ ] Monetary values include currency
- [ ] Dates are in ISO 8601 format
- [ ] Summary endpoint can be used directly for reporting

---

## SECTION 7: Documentation (5 pts)

### 7.1 README.md Must Include
- [ ] **How to run**: Step-by-step setup instructions (dependencies, build, run)
- [ ] **API documentation**: All endpoints with request/response examples
- [ ] **How to load test data**: Clear instructions to load the included test data
- [ ] **How to interpret results**: Explanation of what each discrepancy type means
- [ ] **Matching algorithm explanation**: How the reconciliation engine works
- [ ] **Fee configuration**: How fees are configured per PSP

### 7.2 Technical Decisions Summary (5-10 sentences)
- [ ] Language/framework choice and why
- [ ] Database choice (if any) and why
- [ ] Matching algorithm approach and trade-offs
- [ ] Fee calculation approach
- [ ] What would be improved with more time
- [ ] Architecture decisions (monolith vs microservices, etc.)

### 7.3 Documentation Quality
- [ ] No broken commands (reviewer can copy-paste and run)
- [ ] No placeholder text ("TODO", "fill in later")
- [ ] Consistent formatting
- [ ] Includes example curl commands or equivalent

---

## STRETCH GOALS (Bonus Differentiation - Not Scored But Impressive)

These are NOT required for 100 points but could differentiate in case of ties:

- [ ] **Multi-currency support**: NGN/KES/ZAR/USD conversions with exchange rates
- [ ] **Batch settlement handling**: One settlement covering multiple transactions
- [ ] **Webhook/event-driven ingestion**: POST endpoint accepting real-time settlement webhooks
- [ ] **Audit trail**: Log of all reconciliation runs with timestamps and results

**Recommendation**: Implement multi-currency at minimum since the test data already uses 4 currencies. At least validate that amounts make sense in their respective currencies.

---

## CRITICAL RISK AREAS (Things That Could Lose Points)

### RED FLAGS - Immediate Point Loss:
1. **Matching algorithm ignores fees** -> Settlement of $97.20 for $100 tx flagged as "mismatch" instead of matched = WRONG
2. **No orphaned settlement detection** -> Missing an entire discrepancy category = -5 pts minimum
3. **Hardcoded fee rates** -> "Fee calculation is configurable per PSP" is explicit requirement
4. **Test data doesn't match specs** -> Wrong number of transactions/settlements = -3 pts minimum
5. **No summary/dashboard endpoint** -> Explicitly required = -3 pts minimum
6. **Can't actually run the service** -> If reviewer can't `docker compose up` or equivalent = FAIL
7. **Failed/pending transactions appear as "missing settlement"** -> Logic error = -5 pts
8. **No README** -> Explicit deliverable = -5 pts

### YELLOW FLAGS - Partial Point Loss:
1. Missing pagination on list endpoints
2. No input validation (malformed data crashes the service)
3. Single file with all logic (poor separation)
4. No error handling on import endpoints
5. Test data amounts don't match currencies (e.g., $5 in NGN should be ~2500 NGN)
6. Settlement dates before transaction dates (impossible in real life)
7. All transactions at exactly the same time

---

## QA EXECUTION CHECKLIST (Run After Development)

### Phase 1: Can It Run?
```
[ ] Clone repo
[ ] Follow README setup instructions exactly
[ ] Service starts without errors
[ ] Health check endpoint responds (if exists)
```

### Phase 2: Data Loading
```
[ ] Import transaction data -> returns success + count
[ ] Import settlement data -> returns success + count
[ ] Verify counts match expected (300+ tx, 250+ settlements)
[ ] Import malformed data -> returns clear error (not 500)
```

### Phase 3: Reconciliation
```
[ ] Run reconciliation -> completes without error
[ ] Get results -> shows matched, unmatched, discrepancies
[ ] Matched count is reasonable (~230-250 matched)
[ ] Unmatched count is reasonable (~15-20 missing + ~8-12 delayed)
```

### Phase 4: Discrepancy Verification
```
[ ] GET /discrepancies returns all types
[ ] Filter by type=missing -> returns 15-20 items
[ ] Filter by type=mismatch -> returns 5-10 items
[ ] Filter by type=orphaned -> returns 3-5 items
[ ] Filter by type=delayed -> returns 8-12 items
[ ] Each item has: id, type, amount, date, psp, description
[ ] Summary endpoint returns counts + monetary values
```

### Phase 5: Fee Validation
```
[ ] Fee config exists for all 4 PSPs
[ ] Fee calculation produces correct expected amounts
[ ] Mismatches are correctly identified (>2% threshold)
[ ] Fee config is changeable (not hardcoded)
```

### Phase 6: Code Review
```
[ ] Clear project structure (layers/modules)
[ ] Domain models are well-defined
[ ] Business logic is separated from API layer
[ ] No obvious bugs or security issues
[ ] Consistent code style
```

### Phase 7: Documentation
```
[ ] README exists with all required sections
[ ] Setup instructions work as documented
[ ] API docs cover all endpoints
[ ] Technical decisions summary included (5-10 sentences)
[ ] Matching algorithm explained
```

---

## FINAL SCORE PREDICTION TEMPLATE

| Category | Max | Achieved | Notes |
|---|---|---|---|
| Settlement matching algorithm | 25 | /25 | |
| Discrepancy detection & classification | 20 | /20 | |
| Fee calculation & validation | 15 | /15 | |
| Code structure & domain modeling | 15 | /15 | |
| Test data quality & realism | 10 | /10 | |
| API/interface design & usability | 10 | /10 | |
| Documentation quality | 5 | /5 | |
| **TOTAL** | **100** | **/100** | |

---

*This QA plan was created before development started. It should be used as the definitive checklist for the development agent and as the final review document before submission.*
