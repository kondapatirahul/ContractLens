const fs = require("node:fs");
const contracts = require("./schema");

function read(path) {
  const raw = fs.readFileSync(path,"utf8").replace(/^\uFEFF/,"");
  try { return JSON.parse(raw); }
  catch { throw Error("Invalid JSON in "+path); }
}
try {
  const [schemaFile,...files] = process.argv.slice(2);
  if (!schemaFile || !files.length) throw Error("Usage: node validate.js schema.json response.json [...]");
  const schema = read(schemaFile);
  contracts.check(schema);
  const results = files.map(file=>({file,issues:contracts.validate(schema,read(file))}));
  console.log(JSON.stringify(results,null,2));
  process.exitCode = results.some(row=>row.issues.length) ? 1 : 0;
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
