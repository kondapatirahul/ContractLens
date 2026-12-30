const test = require("node:test");
const assert = require("node:assert/strict");
const cp = require("node:child_process");
const path = require("node:path");
const registry = require("./catalog");
test("registered tools expose JSON examples and execute without network", () => {
  for (const tool of registry.catalog()) {
    const result=registry.execute(tool.id,tool.example);
    assert.doesNotThrow(()=>JSON.stringify(result),tool.id);
  }
});
test("CLI catalog matches registry", () => {
  const run=cp.spawnSync(process.execPath,[path.join(__dirname,"../workbench-cli.js"),"--list"],{encoding:"utf8"});
  assert.equal(run.status,0,run.stderr);
  assert.deepEqual(JSON.parse(run.stdout),registry.catalog());
});
