const fs = require("node:fs");
const engine = require("./regression");
try {
  if (process.argv.length !== 3) throw Error("Usage: node regress.js suite.json");
  const text = fs.readFileSync(process.argv[2],"utf8").replace(/^\uFEFF/,"");
  let suite;
  try { suite = JSON.parse(text); } catch { throw Error("Invalid suite JSON."); }
  const results = engine.offline(suite);
  const summary = engine.summary(results);
  console.log(JSON.stringify({summary,results},null,2));
  process.exitCode = summary.failed ? 1 : 0;
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
