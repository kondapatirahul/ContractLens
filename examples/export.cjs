const fs = require("node:fs");
const path = require("node:path");
const reports = require("../reports");
const engine = require("../regression");
const workbook = require("../workbook");
const pdf = require("../pdf");
async function generate() {
  const dir = process.argv[2];
  if (!dir) throw Error("Choose a new output directory.");
  fs.mkdirSync(dir);
  const results = engine.offline(require("./regression.json"));
  const doc = reports.regression({mode:"offline",results});
  for (const [extension,writer] of [["xlsx",workbook],["pdf",pdf]]) {
    const blob = writer.build(doc);
    fs.writeFileSync(path.join(dir,"orders."+extension),Buffer.from(await blob.arrayBuffer()),{flag:"wx"});
  }
}
generate().catch(error=>{ console.error(error.message); process.exitCode=1; });
