The Ghost Transactions: Build AyobaMarket's Settlement Reconciliation API
The Scenario
You've just received an urgent escalation from AyobaMarket, a fast-growing e-commerce platform operating across Nigeria, Kenya, and South Africa. They process approximately 50,000 transactions per day through Yuno's payment orchestration layer, which routes payments across multiple payment service providers (PSPs) depending on availability, cost, and success rates.

Last week, their finance team discovered a shocking discrepancy: $47,000 USD worth of transactions that customers were charged for never appeared in their bank account. These "ghost transactions" show as successful in their order management system, but the corresponding settlement funds are missing.

After investigation, the root cause became clear: AyobaMarket's current reconciliation process is completely manual. An accountant downloads CSV exports from 4 different PSPs every Friday, cross-references them against their database using spreadsheets, and flags discrepancies. With transaction volume growing 40% month-over-month, this process is breaking down. Transactions are falling through the cracks, and the finance team is spending 20+ hours per week on reconciliation.

Your mission: Build a backend service that automates the settlement reconciliation process, identifies missing settlements, and flags anomalies that require human review.

Domain Background: Key Concepts
Before diving into requirements, here's what you need to know about payment settlement and reconciliation:

What is Settlement?
When a customer completes a purchase, the transaction goes through several stages:

Authorization: The customer's bank approves the transaction (checking if they have funds)
Capture: The merchant actually claims the money (sometimes happens days after authorization)
Settlement: The PSP transfers the captured funds to the merchant's bank account
Settlement doesn't happen instantly—it typically occurs 1-7 days after capture, depending on the PSP, payment method, and country. For example, credit card settlements might take 2-3 business days, while mobile money settlements in Africa might settle within 24 hours.

What is Reconciliation?
Reconciliation is the process of matching transactions in the merchant's system against the actual money received in their bank account. For each transaction, you need to verify:

Did the customer pay? (transaction record)
Did we receive the money? (settlement record from PSP)
Do the amounts match? (accounting for fees)
Why Reconciliation is Hard with Multiple PSPs
When you use Yuno (a payment orchestration platform), a single merchant might route transactions through 4-5 different PSPs. Each PSP:

Sends settlement reports in different formats (CSV, JSON, XML)
Uses different field names and data structures
Settles on different schedules (daily, weekly, per transaction)
Charges different fee structures (percentage, flat fee, or both)
Reports in different currencies and timezones
A merchant needs to check: "For transaction X that happened 3 days ago, did PSP Y actually send us the money?"

Common Reconciliation Problems
Missing settlements: Transaction succeeded but PSP never sent the money
Partial settlements: PSP sent less than expected (often due to unexpected fees)
Duplicate settlements: PSP sent money twice (rare but costly)
Delayed settlements: Money is coming, but later than the PSP's stated settlement schedule
Amount mismatches: Settlement amount doesn't match transaction amount after fees
Functional Requirements
Build a backend service/API that helps AyobaMarket's finance team reconcile settlements across multiple PSPs. Your solution should support the following workflows:

Requirement 1: Settlement Ingestion & Matching Engine
The system should be able to ingest settlement reports from multiple PSPs and automatically match them against transaction records.

What "done" looks like:

A way to load/import settlement data (representing reports from different PSPs)
A way to load/import transaction data (representing AyobaMarket's order database)
An algorithm that matches settlements to transactions based on reference IDs, amounts, dates, and PSP identifiers
Proper handling of timing: settlements can arrive 1-7 days after the transaction date
A data structure or endpoint that shows the matching results: which transactions have been settled, which are missing settlements, and which have discrepancies
The matching logic should be intelligent—settlement amounts will be slightly less than transaction amounts due to PSP fees, and reference ID formats might vary slightly between systems.

Requirement 2: Discrepancy Detection & Classification API
The system should automatically identify and classify reconciliation issues that need attention.

What "done" looks like:

An endpoint or query interface that returns all unreconciled transactions (ghost transactions)
Clear categorization of issues:
Missing settlements: Transaction succeeded 7+ days ago but no settlement record exists
Amount mismatches: Settlement received but amount differs from expected (after accounting for standard fees)
Delayed settlements: Settlement missing but still within the PSP's normal settlement window
Orphaned settlements: Settlement record exists but no matching transaction (possible duplicate or data sync issue)
Each discrepancy should include enough context for a finance team member to investigate (transaction ID, date, amount, PSP, expected vs actual values)
A summary/dashboard endpoint showing counts by discrepancy type and total monetary value at risk
Requirement 3: Fee Calculation & Validation
PSPs deduct fees before settling funds to the merchant. The system should calculate expected settlement amounts and flag unexpected deductions.

What "done" looks like:

A configurable fee structure for each PSP (percentage-based, flat fee, or tiered)
Automatic calculation of expected settlement amount: transaction_amount - PSP_fees
Detection of settlements where the received amount deviates from the expected amount by more than a threshold (e.g., 2%)
Clear reporting of fee-related discrepancies: "Expected $97.00 after 3% fee, but received $95.50 — potential unexpected fee"
Stretch Goals (Partial Completion Expected)
If you have time and want to demonstrate additional technical depth, consider:

Multi-currency support: Handle transactions in NGN (Nigerian Naira), KES (Kenyan Shilling), ZAR (South African Rand), and USD, with currency conversion validation
Batch settlement handling: Some PSPs settle in batches (one bank transfer covering 100 transactions)—design a way to reconcile batch settlements
Webhook/event-driven ingestion: Instead of file uploads, accept settlement data via webhook/API as it arrives from PSPs
Audit trail: Track when each transaction was reconciled, by whom/what process, and any status changes over time
Remember: These are stretch goals. A solid implementation of the 3 core requirements is far better than a rushed attempt at everything.

Test Data
Your solution should include test data that simulates a realistic reconciliation scenario. You can generate this data yourself (using AI tools, scripts, or manual creation). Your test dataset should include:

Transaction Data (representing AyobaMarket's order database):

At least 300 transactions across a 14-day period
Mix of successful, failed, and pending transactions (only successful ones should have settlements)
Transactions processed through 4 different PSPs (e.g., "FlutterwaveNG", "PaystackNG", "PesaPalKE", "PayfastZA")
Various transaction amounts (ranging from $5 to $500 USD equivalent)
Transaction currencies: NGN, KES, ZAR, USD
Each transaction should have: unique ID, timestamp, amount, currency, PSP identifier, status, customer reference
Settlement Data (representing PSP reports):

At least 250 settlement records (simulating ~17% of transactions having reconciliation issues)
Settlement dates should be 1-5 days after the corresponding transaction dates
Settlement amounts should reflect PSP fees (e.g., 2.5% + $0.30 flat fee)
Include deliberate discrepancies to test your detection logic:
15-20 missing settlements (successful transactions with no settlement record)
5-10 amount mismatches (settlement amount differs from expected by more than normal fees)
3-5 orphaned settlements (settlement with no matching transaction)
8-12 delayed settlements (transactions within normal settlement window but not yet settled)
The data format is up to you (JSON, CSV, SQL inserts, etc.).

Acceptance Criteria
A successful solution should demonstrate:

It works: A reviewer can load your test data, run your service/API, and see matched transactions, unmatched transactions, and discrepancy classifications
Accurate matching: The matching algorithm correctly pairs settlements with transactions despite timing delays and minor amount differences due to fees
Clear issue identification: Discrepancies are clearly categorized and include actionable information for the finance team
Realistic fee handling: Fee calculations are configurable per PSP and used to validate settlement amounts
Code quality: Well-structured, readable code with appropriate separation of concerns (even if built quickly with AI assistance)
Documentation: A README explaining how to run the solution, what endpoints/functions exist, and how to interpret the results
You may use any backend language, framework, or database you prefer. The goal is to demonstrate your ability to model a complex business domain, implement matching/reconciliation logic, and build a practical tool.

Time Guidance
Suggested time allocation: 90 minutes for core requirements, 30 minutes for documentation and polish
AI tool usage encouraged: This challenge is designed to be completed WITH AI assistance (Claude, Cursor, Copilot, etc.)
Partial completion is OK: A well-executed subset of features is better than a rushed full implementation
Deliverables
-
Working backend service or API that ingests transaction and settlement data
-
Implementation of settlement matching logic with discrepancy detection
-
Test dataset (transactions + settlements) demonstrating realistic reconciliation scenarios
-
README with setup instructions, API documentation, and explanation of matching algorithm
-
Brief summary (5-10 sentences) of technical decisions made and trade-offs considered
Evaluation Criteria
Settlement matching algorithm accuracy and handling of timing/amount variations
25pts
Discrepancy detection and classification (missing, mismatched, delayed, orphaned)
20pts
Fee calculation and validation logic for different PSP fee structures
15pts
Code structure, readability, and appropriate domain modeling
15pts
Quality and realism of test data (representing real reconciliation challenges)
10pts
API/interface design and usability for finance team workflows
10pts
Documentation quality and clarity of technical decisions
5pts
Total
100pts
Submit Your Solution
Deliverable URL
https://github.com/you/solution or https://your-app.vercel.app
GitHub Repository URL (optional)
https://github.com/you/your-solution
Notes (optional)
Any context about your solution, tradeoffs, or what you'd improve with more time...
Submit Solution