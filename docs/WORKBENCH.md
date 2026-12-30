# Offline QA workbench

Open QA workbench from the navigation. Search or select a tool, load the synthetic example or paste an input object, then analyze. Results are generated entirely locally. Export is explicit and contains the result as JSON. Do not paste or share secret data. Tools are advisory quality checks, not a security scanner or a complete specification validator.

CLI: `node workbench-cli.js --list` lists tools and examples. Save an example as JSON and run `node workbench-cli.js <tool-id> input.json`. Exit 2 indicates invalid input. A successful invocation does not imply that the reported checks passed.

## Add JSON navigation and patch utilities

Resolve JSON Pointers, apply safe test/add/remove/replace operations and produce structural inventories.

- `pointer-lookup`: JSON Pointer lookup — Resolve a list of JSON Pointer paths; report missing paths separately from null.
- `json-patch`: Apply JSON Patch subset — Apply add, replace, remove and test atomically on a copy; reject unsupported operations.
- `json-inventory`: Payload path inventory — Enumerate JSON Pointer paths and types without including actual scalar values.

## Add value aware contract comparison

Detect exact value changes, compare keyed collections and assess tolerances without ignoring entire arrays.

- `value-diff`: Value-aware JSON diff — Compare full JSON values; optionally ignore exact JSON Pointer paths and apply numeric tolerance.
- `keyed-compare`: Keyed collection comparison — Compare records by unique string or numeric ID instead of their array position.
- `array-multiset`: Order-independent array comparison — Compare duplicate-aware item multiplicities without losing repeated records.

## Add multi sample schema engineering

Infer draft schemas across examples, evaluate observed field coverage and compare compatible schema subsets.

- `schema-infer`: Multi-sample schema inference — Draft types and required keys from every sample; mixed types remain unrestricted.
- `field-coverage`: Observed field coverage — Measure how often specified JSON Pointer fields occur across sample responses.
- `schema-change-review`: Schema compatibility review — Flag changes in supported object properties, required keys, types, bounds and enum restrictions. Manual review remains necessary.

## Add request design and URL diagnostics

Inspect prepared requests without network access, verify header syntax and analyze query parameters.

- `request-lint`: Offline request lint — Validate method, URL, body presence and basic request header policy without sending a request.
- `header-audit`: Request header syntax audit — Check names, control characters and duplicate case-insensitive names; return names only.
- `query-shape`: URL query shape analysis — Inventory parameter names, repeated names and empty values without returning query values.

## Add response policy checks

Evaluate supplied response headers, cache directives and content metadata against explicit offline review rules.

- `security-header-review`: Response security header review — Review presence of selected browser security headers; absence is advisory, not proof of vulnerability.
- `cache-policy`: Cache-Control directive review — Parse cache directives and flag contradictory or potentially inappropriate caching for private data.
- `response-metadata`: Response metadata consistency — Check expected no-content statuses, byte length, JSON parseability and media type.

## Add API catalog and endpoint governance

Inspect endpoint inventories and JSON OpenAPI operation summaries, detect duplicate method-path combinations and untested operations.

- `openapi-inventory`: OpenAPI operation inventory — Extract methods, paths, operation IDs, status codes and security declarations from supplied OpenAPI JSON. Does not resolve references.
- `endpoint-duplicates`: Endpoint duplicate analysis — Normalize parameter names in route templates and detect duplicate method-and-path signatures.
- `operation-coverage`: Endpoint test coverage matrix — Match endpoint IDs with test definitions and flag missing success or error scenarios.

## Add boundary and synthetic case design

Generate numeric and text boundary inputs, pairwise combinations and schema-directed example values for QA planning.

- `numeric-boundaries`: Numeric boundary cases — Generate below, at and above integer limits, classifying each input against the chosen closed range.
- `string-boundaries`: String boundary cases — Generate deterministic synthetic strings around Unicode code-point length constraints.
- `pairwise-cases`: Pairwise combination planner — Build deterministic pairwise coverage for small input factor domains using greedy selection from bounded Cartesian candidates.

## Add regression cohort diagnostics

Analyze supplied run samples for unstable outcomes, result status drift and cohort failure rates without running network tests.

- `flakiness-review`: Case stability review — Identify cases with both observed pass and fail results across runs; this is a signal rather than proof of flakiness.
- `status-drift`: Observed HTTP status drift — Compare status distributions across baseline and candidate observations by named test case.
- `failure-cohorts`: Failure cohort breakdown — Compare counts and failure percentages by environment or suite labels using current supplied observations.

## Add release readiness gates

Evaluate release evidence, severity budgets and dated waivers offline.

- `release-readiness`: Release readiness — Check required evidence and distinguish missing, failed and passing checks.
- `severity-budget`: Severity budget — Compare findings against configured severity limits.
- `waiver-expiry`: Waiver expiry review — Check expiry dates against an explicit review date without consulting the clock.

## Add offline mock fixture review

Validate mock routes and select deterministic local examples without hosting or sending requests.

- `fixture-match`: Fixture matcher — Find exact method and path matches with ambiguity reporting.
- `fixture-body-review`: Response fixture body review — Identify bodies attached to statuses that cannot have a response body.
- `fixture-coverage`: Mock coverage matrix — Compare endpoint requirements with mock status variants.

## Add pagination contract checks

Review offsets, cursor chains and ordering across API response pages.

- `offset-audit`: Offset page audit — Detect gaps, overlaps and inconsistent totals between supplied pages.
- `cursor-audit`: Cursor chain audit — Check continuity, duplicate cursors and terminal pages in supplied order.
- `page-order`: Cross-page order check — Check numeric or string ordering across page boundaries.
- `page-total-review`: Page total consistency — Compare declared totals against observed distinct records and optional snapshot identifiers.

## Add performance regression analysis

Review latency distributions, regressions and endpoint budgets from supplied measurements.

- `latency-cohorts`: Latency cohort statistics — Calculate count, mean, median and nearest-rank p95 for endpoint groups.
- `latency-regression`: Latency regression threshold — Compare baseline and candidate endpoint timings against a relative tolerance.
- `endpoint-budgets`: Endpoint latency budgets — Evaluate sample counts and limit breaches per configured endpoint.

## Add privacy-aware payload review

Redact named fields, flag credential-like keys without echoing their values and project approved fields.

- `redact-fields`: Redact named fields — Replace matching field values recursively on a copy.
- `credential-key-review`: Credential key review — Report paths of common credential fields without reporting values; this is not a secret scanner.
- `field-projection`: Approved field projection — Return only values at explicitly approved JSON Pointer paths.
- `header-redaction`: Sensitive header redaction — Redact credentials and cookies from a list of header pairs while preserving duplicates and order.

## Add dependency impact mapping

Trace changed contracts, consumer coverage and dependency cycles.

- `dependency-impact`: Dependency impact traversal — Find transitive consumers of a changed service with shortest distances.
- `consumer-coverage`: Consumer contract coverage — List consumer expectations missing from supplied verification evidence.
- `dependency-cycle`: Dependency cycle review — Find one cycle if a directed service graph is cyclic.
- `version-sunset`: API version sunset review — Compare version retirement dates and registered consumer usage.

## Add requirement traceability and risk review

Build requirement-to-test mappings, check evidence and prioritize unresolved risks.

- `requirement-matrix`: Requirement coverage matrix — Map requirement identifiers to distinct test cases and detect orphan references.
- `evidence-review`: Verification evidence review — Identify missing, failed, skipped or stale verification records.
- `risk-priority`: Risk prioritization — Sort unresolved risks by impact multiplied by likelihood, with deterministic ties.
- `requirement-change-impact`: Requirement change impact — Identify tests affected by changed requirements and changed requirements without tests.
