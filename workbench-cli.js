const fs = require("node:fs");
const core = require("./workbench/core");
const registry = require("./workbench/catalog");
function main(args) {
  if (args[0] === "--list" && args.length === 1) {
    console.log(JSON.stringify(registry.catalog(), null, 2));
    return 0;
  }
  if (args.length !== 2) throw Error("Usage: node workbench-cli.js <tool-id> <input.json> or --list");
  const [tool, file] = args;
  if (fs.statSync(file).size > core.LIMIT) throw Error("Input exceeds the byte limit.");
  const data = core.parse(fs.readFileSync(file, "utf8"));
  console.log(JSON.stringify(registry.execute(tool, data), null, 2));
  return 0;
}
try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
