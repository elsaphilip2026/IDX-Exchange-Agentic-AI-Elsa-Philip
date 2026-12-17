# Week 11 — Email Agents and Safety Guardrails

## Project Information

| Item | Details |
|---|---|
| Project | IDX Exchange Agentic AI |
| Contributor | Elsa Philip |
| Track | Agentic AI Engineer |
| Milestone | Week 11 |
| Date | December 16, 2026 |
| Branch | week11-email-agents-safety-guardrails |
| Language | TypeScript |
| Runtime | Node.js |
| AI Framework | OpenClaw |
| Database | MySQL |
| Email Library | Nodemailer |

## 1. Executive Summary

Week 11 focused on implementing controlled email
workflows, saved property searches, listing alerts,
explicit approval mechanisms, and safety guardrails.

The implementation separates email draft creation
from approval and delivery.

Listing alerts generate pending-approval drafts
instead of automatically sending notifications.

A system-wide security assessment evaluated MLS
database access, AI agents, RAG, WhatsApp, email
safety, and repository protection.

The historical regression completed with 347
passing tests and zero failures.

## 2. Week 11 Objectives

- Implement draft-first email workflows.
- Establish explicit approval and rejection.
- Protect email content integrity.
- Prevent duplicate delivery attempts.
- Implement owner-scoped saved searches.
- Detect newly observed property listings.
- Generate consolidated listing alert drafts.
- Implement concurrency and rollback protection.
- Verify controlled live MLS retrieval.
- Conduct a system-wide security assessment.
- Protect sensitive repository files.

## 3. Technology Stack

| Technology | Purpose |
|---|---|
| TypeScript | Application implementation |
| Node.js | Runtime environment |
| OpenClaw | Agent orchestration |
| MySQL | MLS data retrieval |
| mysql2 | Parameterized SQL execution |
| Nodemailer | Secure SMTP transport |
| Node Crypto | UUID and SHA-256 hashing |
| Node Readline | Interactive approval |
| Node Test Runner | Automated testing |
| tsx | TypeScript execution |
| Git | Version control |

## 4. System Architecture

The Week 11 implementation introduces modular
email safety and listing alert components.

### Managed Email Workflow

    Draft Creation
          |
    Pending Approval
          |
    Owner-Scoped Review
          |
    Explicit Approval and Hash Verification
          |
    Approved Draft
          |
    Controlled Transport Invocation
          |
    Sent or Failed

Draft creation does not initiate external delivery.

The existing conversational email agent generates
content previews. Full production integration with
managed approval and delivery remains future work.

### Listing Alert Workflow

    Saved Property Search
          |
    Validate Owner and Active Status
          |
    Acquire Per-Search Lock
          |
    Retrieve Matching Active Listings
          |
    Compare Observed Listing History
          |
          +-- Initial Check: Establish Baseline
          |
          +-- No New Listings: Update History
          |
          +-- New Listings: Create Email Draft
                                  |
                          Record Observed Listings
                                  |
                          Failure: Cancel Draft

The listing alert agent does not directly invoke
email delivery.

## 5. Implementation File Inventory

### Email Safety Modules

- email-types.ts
- email-draft-manager.ts
- email-approval-controller.ts
- email-review-interface.ts
- email-transport.ts

### Saved Search Modules

- saved-search-types.ts
- saved-search-manager.ts

### Listing Alert Modules

- listing-alert-agent.ts
- listing-alert-detector.ts
- listing-alert-lock.ts
- listing-alert-search.ts
- listing-alert-template.ts

### Simulation Demonstration

- scripts/demo-email-approval.ts


## 6. Email Draft Lifecycle

The managed email system defines seven lifecycle states.

| State | Description |
|---|---|
| pending_approval | Awaiting explicit approval |
| approved | Approval checks passed |
| sending | Transport invocation in progress |
| sent | Transport resolved successfully |
| cancelled | Draft cancelled or rejected |
| expired | Draft approval lifetime exceeded |
| failed | Delivery attempt reported failure |

Normal delivery lifecycle:

    pending_approval -> approved -> sending -> sent

Transport failures transition the draft to failed.
Pending or approved drafts may be cancelled or expired.

Terminal drafts cannot be reused through the normal
managed delivery workflow.

Successful transport execution does not guarantee
delivery to the recipient inbox.


## 7. Email Safety Guardrails

### Implemented Controls

- Owner-scoped draft access.
- Explicit approval and rejection.
- SHA-256 content integrity verification.
- Recipient and subject validation.
- CRLF header injection protection.
- Draft expiration and capacity limits.
- Process-local duplicate delivery prevention.
- No automatic retry after delivery failure.

Approval requires APPROVE followed by the draft ID.
Rejection requires REJECT followed by the draft ID.

Content integrity is verified before approval
and again before delivery.

### Draft Limits

| Control | Limit |
|---|---|
| Draft lifetime | 30 minutes |
| Maximum subject length | 200 |
| Maximum body length | 50000 |
| Maximum stored drafts | 1000 |
| Terminal retention threshold | 24 hours |
| Draft listing limit | 50 |

Durable idempotency and independently authenticated
human approval remain future requirements.


## 8. Secure SMTP Transport

The email transport uses Nodemailer with secure
SMTP configuration.

| Setting | Value |
|---|---|
| Provider | Gmail SMTP |
| Port | 465 |
| Secure connection | Enabled |
| Certificate verification | Enabled |
| Minimum TLS version | TLS 1.2 |
| Connection timeout | 10000 ms |
| Greeting timeout | 10000 ms |
| Socket timeout | 30000 ms |
| Debug logging | Disabled |
| File access | Disabled |
| URL access | Disabled |

Environment variables:

- EMAIL_SEND_ENABLED
- EMAIL_USER
- EMAIL_PASSWORD

Transport creation requires explicit enablement
and valid credential configuration.

Recipient acceptance and rejection counts are
checked before reporting transport success.

No actual email delivery was attempted during
the Week 11 safety assessment.


## 9. Saved Property Search Implementation

The saved search subsystem maintains owner-scoped
property search definitions.

### Implemented Features

- Saved search creation and retrieval.
- Owner-scoped search access.
- Search activation and deactivation.
- Search deletion.
- Property search filter validation.
- Observed listing history.
- Baseline initialization.
- Observation capacity validation.

Search filters are validated before MLS retrieval.

Saved searches and observation history are stored
in memory within the current application process.

Persistent storage and restart recovery remain
future improvements.


## 10. Listing Alert Detection

The listing alert agent retrieves active properties
matching saved search criteria.

### Implemented Features

- Initial baseline establishment.
- New listing identification.
- Listing identifier validation.
- Duplicate listing prevention.
- Observed listing history tracking.
- Consolidated email draft generation.
- Pending-approval notification status.

The initial check establishes a baseline without
generating notifications for existing listings.

Subsequent checks identify newly observed listings
and generate email drafts requiring approval.

Retrieval is limited to 50 matching active listings.
Raw MLS remarks are excluded from retrieval.

Complete detection beyond the first 50 matching
records remains a future improvement.

No automatic email delivery occurs.


## 11. Concurrency and Rollback Protection

### Concurrency Protection

- Per-search locking prevents overlapping checks.
- Search ownership and active status are revalidated.
- Observation capacity is checked before draft creation.

### Rollback Protection

If recording observed listings fails after draft
creation, the agent attempts to cancel the draft.

The rollback test verified:

- Original observation history remained unchanged.
- Newly created draft was cancelled.
- Cancelled draft could not be approved.
- Successful retry created a distinct draft.
- Observation history was updated after retry.
- No actual email was delivered.

Concurrency protection is process-local.
Secondary rollback cancellation failure remains
an outstanding testing requirement.


## 12. Automated Testing

### New Week 11 Test Files

- email-draft-manager.test.ts
- email-approval-controller.test.ts
- email-review-interface.test.ts
- email-transport.test.ts
- listing-alert-agent.test.ts
- listing-alert-capacity.test.ts
- listing-alert-rollback.test.ts

### Historical Regression Results

| Metric | Result |
|---|---|
| Total tests | 347 |
| Passed | 347 |
| Failed | 0 |
| Cancelled | 0 |
| Skipped | 0 |
| Pass rate | 100% |
| Execution time | 728.51 ms |
| Listing alert tests | 18/18 passed |

Nine related test files contain 2467 source lines
and 108 literal test declarations.

Parameterized tests may execute multiple cases.

Testing covered approval, ownership, expiration,
duplicate prevention, concurrency, capacity,
failure handling and rollback protection.

Final regression verification completed successfully.


## 13. Controlled Live MLS Verification

Controlled MLS retrieval testing was completed.

All eight verification checks passed.

Testing covered result validation, search criteria,
bounded retrieval and data minimization.

No property records or credentials were printed.
No database writes were performed.
No email delivery was attempted.

Detailed operational evidence is maintained
separately for authorized review.

## 14. Simulation Demonstration

The demonstration script is located at:

    scripts/demo-email-approval.ts

The demonstration uses synthetic property information,
an example-domain recipient and simulated transport.

### Demonstration Capabilities

- Create a pending-approval email draft.
- Prevent delivery before approval.
- Display draft content for review.
- Accept explicit approval or rejection.
- Simulate delivery after approval.
- Prevent duplicate delivery.

Demonstration command:

    npx --no-install tsx scripts/demo-email-approval.ts

The demonstration does not use live SMTP transport.
Its source was inspected during the security audit.
The demonstration was not executed during that audit.


## 15. System-Wide Security Assessment

A system-wide security assessment was completed.

The assessment covered data protection, responsible
AI communication, approval workflows, access
controls and operational safety.

See the public-facing assessment:

[Security Assessment](week11-security-compliance-audit.md)

Detailed internal findings are maintained separately
for authorized review.

This assessment does not constitute formal security
certification or legal compliance approval.

## 16. Repository and Credential Protection

Git ignore rules were extended to protect:

- Environment files containing credentials.
- Certificate bundles.
- Authentication profiles.
- Local development backups.
- MLS data and generated caches.

### Verification Results

| Protection Check | Result |
|---|---|
| Credential filename checks | 9/9 passed |
| Backup protection checks | 5/5 passed |
| MLS data path checks | 3/3 passed |
| Original backup files preserved | 5/5 |
| Example-domain email references | 25 |
| Other email-like references | 0 |

No production credentials were identified during
targeted candidate file screening.

Pattern-based screening does not guarantee
the absence of all sensitive information.


## 17. Engineering Decisions

### Modular Architecture

Email management, approval, transport, saved searches
and listing alerts use separate modules to improve
maintainability and independent testing.

### Dependency Injection

Listing retrieval and email transport dependencies
can be replaced with controlled test implementations.

### Fail-Closed Approval

Managed delivery requires an approved draft and
successful content integrity verification.

### Draft-First Notifications

Listing alerts generate drafts instead of
automatically contacting recipients.

### Bounded Retrieval

Listing retrieval is limited to control workloads.

### Conservative Failure Handling

Automatic delivery retries are avoided.
Draft cancellation protects against observation
history update failures.


## 18. Known Limitations and Future Work

Future development priorities include:

- Persistent workflow state management.
- Automated notification scheduling.
- Enhanced conversational integration.
- Improved scalability and reliability.
- Expanded security and operational testing.
- Comprehensive audit trails.
- Responsible data governance.

Live external email delivery remains unverified.

Additional validation and authorization are
required before production deployment.

## 19. Week 11 Deliverables

| Deliverable | Status |
|---|---|
| Email draft management | Implemented |
| Approval controller | Implemented |
| Interactive review interface | Implemented |
| Secure SMTP transport | Implemented |
| Saved search management | Implemented |
| Listing alert detection | Implemented |
| Concurrency protection | Implemented |
| Rollback protection | Tested |
| Automated regression | 347/347 passed |
| Listing alert tests | 18/18 passed |
| Live MLS verification | 8/8 passed |
| Security audit | Documented |
| Repository protection | Verified |
| Simulation demonstration | Implemented |
| Live email delivery | Not verified |
| Final regression | 347/347 passed |
| GitHub submission | Pending |


## 20. Conclusion

Week 11 extended the IDX Exchange Agentic AI platform
with controlled email workflows, saved property
searches and listing alert notifications.

The implementation demonstrates explicit approval,
content integrity verification, owner-scoped access,
duplicate prevention, concurrency and rollback safety.

The historical regression passed all 347 tests.
All eight controlled live MLS checks passed.

The security assessment identified additional
requirements for production deployment.

This milestone establishes a foundation for
human-supervised real estate notifications and
controlled agentic communication.


### Final Regression Verification

| Metric | Final Result |
|---|---|
| Total tests | 347 |
| Passed | 347 |
| Failed | 0 |
| Cancelled | 0 |
| Skipped | 0 |
| TODO | 0 |
| Pass rate | 100% |
| Execution time | 934.917137 ms |
| Exit code | 0 |
| Rollback protection | Passed |
| Rollback test duration | 13.755017 ms |

Final regression testing completed successfully.
