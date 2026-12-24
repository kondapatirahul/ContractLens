const {readFileSync} = require("node:fs");
const {compare, breaking} = require("./compare");
try {
  const files = process.argv.slice(2);
  if (files.length !== 2) throw Error("Usage: node cli.js baseline.json candidate.json");
  const changes = compare(...files.map(file => JSON.parse(readFileSync(file,"utf8").replace(/^\uFEFF/,""))));
  console.log(JSON.stringify(changes,null,2));
  process.exitCode = changes.some(breaking) ? 1 : 0;
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
