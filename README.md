# ContractLens

Open index.html locally and paste two JSON response bodies. Export a report of changed paths and types. No dependencies or network requests.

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
