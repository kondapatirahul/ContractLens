# Offline QA workbench

Open QA workbench from the navigation. Search or select a tool, load the synthetic example or paste an input object, then analyze. Results are generated entirely locally. Export is explicit and contains the result as JSON. Do not paste or share secret data. Tools are advisory quality checks, not a security scanner or a complete specification validator.

CLI: `node workbench-cli.js --list` lists tools and examples. Save an example as JSON and run `node workbench-cli.js <tool-id> input.json`. Exit 2 indicates invalid input. A successful invocation does not imply that the reported checks passed.
