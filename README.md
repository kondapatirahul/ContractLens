# ContractLens

Open index.html locally and paste two JSON response bodies. Export a report of changed paths and types. No dependencies or network requests.

With Node 22 run node --test or node cli.js baseline.json candidate.json.
Exit codes: 0 for no detected breaks, 1 for removals or type changes, 2 for input errors.

This is sample-based. Optional keys may appear removed. Only the first array item is compared, and an empty versus populated array prompts manual review. For an added or removed object only its parent path is reported. Values and array lengths are otherwise ignored. Keep real responses and sensitive reports out of Git.
