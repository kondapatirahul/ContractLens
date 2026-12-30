# ContractLens team edition

Start with npm start from this folder on Node 22.18 or 24. Open http://127.0.0.1:4173. On first startup save the four auto-generated usernames and passwords printed in the console. They are shown once. Do not share the terminal in a presentation. Change passwords from Account settings.

Local demo workflow
1. Use #login-QA to compare two responses. Click Report issue, check the field paths, give the issue a title and assign a developer.
2. Sign out from Account. Use #login-Developer to start the issue and submit a resolution.
3. Use #login-Lead to review, return or close it. Refresh to see changes from another browser profile.
4. Use #login-Admin to view the audit log and manage team roles. New self-registered accounts join as QA.

The portals share a local SQLite database in .contractlens. Keep that directory private and backed up. All tabs in one browser profile share a session. Use separate browser profiles for concurrent roles. Personal reports remain browser-local. Guest tools are available without signing in. This is a local demonstration, not a public deployment.


Use Node.js 22.18 or 24. Run npm start from the extracted ContractLens folder and open http://127.0.0.1:4173. No npm dependencies required. On Windows you can also double-click Start-ContractLens.cmd. Keep the terminal open. Press Ctrl+C to stop.

Try the sample on the landing page, save the comparison and open Overview. Under Tests load the example and run offline, then open Performance. Live requests depend on the remote server allowing browser access. Use Sign in to register a local profile. Signing in or out clears unsaved work. Browser history is device-local and is not a secure vault.

With Node 22 run node --test or node cli.js baseline.json candidate.json.
Exit codes: 0 for no detected breaks, 1 for removals or type changes, 2 for input errors.

This is sample-based. Optional keys may appear removed. Only the first array item is compared, and an empty versus populated array prompts manual review. For an added or removed object only its parent path is reported. Values and array lengths are otherwise ignored. Keep real responses and sensitive reports out of Git.

## Check JSON responses

Open Schema to paste a response or use Check schema in Requests. Drafts are suggestions.
Inspect required fields before using a draft in CI. Mixed arrays may have no item restriction.
The editor lists supported keywords. This validator implements a subset, with no references,
combinators, formats, pattern matching or boolean schemas. Unknown keywords are errors.
Unlike the comparison dashboard, schema validation visits all array elements.

Run node validate.js examples/orders.schema.json examples/orders.json
and optionally append more response paths. Exit 0 means pass, 1 means violations,
2 means invalid input or a file error. Paths use JSON Pointer, with the empty path for root.

## Local history

Run a comparison, enter a label and choose Save report. IndexedDB retains the last 50 saves
in this browser profile and origin. Local file storage behavior depends on browser settings.
If file storage is blocked, serve the app from a stable localhost address.
Reports contain labels, timestamps, field names, types and array counts. Avoid sensitive
keys and labels. Export needed records before clearing site data or changing origins.

Choose a reference in History, then compare a second report. Matching uses the path,
change category and both type or count descriptions. An absent finding does not prove a fix.
History cannot restore raw payloads. Clear all history removes even filtered-out saves.

## Local accounts

Use Node.js 22.18 or later. Run npm start and open http://127.0.0.1:4173/#account.
The file-based version remains available without accounts. The server is intended
for one trusted device, not public deployment. It accepts up to 12 credential
operations per minute across all accounts, one at a time. Sessions last up to
eight hours and end when the process stops. Account changes reload the app.
Passwords are stored as salted scrypt hashes in .contractlens/users.sqlite.
Keep that folder private. No password recovery service is provided.

History stays in IndexedDB per origin and profile. This separates views, but
anyone with browser storage access can inspect all local reports. File-based
history does not migrate to localhost. Avoid storing secrets in labels and paths.

## Request collections and environments

Under Requests, expand Environment variables. Enter a name, a base URL such as
https://example.test/api and one variable per line, for example id=42.
Save the preset. Select Load environment to reuse it later.
Set the endpoint to {{base}}/orders/{{id}} and choose Preview URL.
Variables are URL-only and their values are encoded. Check the destination before sending.

To save the current request, open Request collections and supply a collection and name.
Storage is local to the browser and active profile. Saved URLs, bodies and environment
values are plaintext. Never store secrets there. Headers are excluded from saves and
cleared on template or preset load. Loading a request does not send it.

Export uses the collection dropdown, ignoring search text. All collections exports
every saved template. Environments are excluded. Import accepts exported bundles
and rejects duplicate names rather than replacing existing requests.

## Regression testing

In Requests, expand Regression tests. Load the example and run offline.
Change the expected status on the first case to 201 to see a failure.
Offline checks use fixture.status, fixture.ms and optional fixture.body.
They do not measure current availability or speed. Save suites only with sanitized data.

Run node regress.js examples/regression.json for CI. Exit codes are 0 for success,
1 for failed checks and 2 for invalid input. Use an array of 1-50 unique case names.
Each case requires name and status. Optional maxMs is inclusive. Optional schema uses
the same subset as the Schema panel. Live-only cases may omit fixture.

For live testing, save GET requests named like the cases, select one collection,
and load any needed environment. Preview destinations before confirming Run live.
Each request uses the existing timeout and response limit. CORS applies. Custom
headers and cookies are omitted. Stop cancels the active request and leaves a
partial report. Export includes case names and failure paths but no response bodies.

## Performance

Run a regression suite in Requests, then open Performance. The tab holds up to
100 regression batches. Live and offline data are separate. Stopped runs are
excluded by default. No background requests are made. This view does not
include individual requests sent outside the regression runner.

Percentiles use nearest rank across individual measured responses. Cases with
the same name are grouped, even across environments. Use distinct names when
comparing environments. Missing responses count as failures without timings.
The initial 500 ms budget is adjustable and independent of test expectations.

Import accepts an Export results JSON file from Regression tests. Each import
adds a sample at import time, including repeat imports. Export analysis writes
filtered aggregate metrics, not a restorable regression report. Save original
reports before reloading. Case names appear in exports.

## PDF and Excel exports

Use PDF or Excel next to the JSON action after a comparison, schema check,
regression run or performance analysis. Comparisons include the entire report.
Schema exports include every violation. Performance exports use the active
filters and budget. Exported labels and paths can contain private information.

No server or extra package is required. PDFs have a 500-page limit and
represent non-ASCII characters as code points. Excel retains Unicode text,
uses numeric timings and treats formula-like labels as text. Use JSON for
cells over 32767 characters. The files are reports, not importable suites.

To inspect an example, run node examples/export.cjs sample-output with a new
directory name. Run python examples/check_exports.py sample-output to verify it.


## Offline QA workbench

Use the QA workbench navigation link for local contract engineering tools. See [workbench guide](docs/WORKBENCH.md).
