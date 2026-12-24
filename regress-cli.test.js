const test = require("node:test");
const assert = require("node:assert/strict");
const {spawnSync} = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
test("regression CLI returns distinct outcomes",t=>{
  const dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"contractlens-"));
  const file=path.join(dir,"suite.json");
  t.after(()=>{fs.unlinkSync(file); fs.rmdirSync(dir);});
  function run(data) {
    fs.writeFileSync(file,JSON.stringify(data));
    return spawnSync(process.execPath,[path.join(__dirname,"regress.js"),file],{encoding:"utf8"});
  }
  const sample=require("./examples/regression.json");
  assert.equal(run(sample).status,0);
  const mismatch=run([{...sample[0],status:404}]);
  assert.equal(mismatch.status,1);
  assert.equal(JSON.parse(mismatch.stdout).summary.failed,1);
  assert.equal(run([]).status,2);
});
