const test = require("node:test");
const assert = require("node:assert/strict");
const {spawnSync} = require("node:child_process");
const schema = "examples/orders.schema.json";
const data = "examples/orders.json";
function cli(...files) {
  return spawnSync(process.execPath,["validate.js",...files],{cwd:__dirname,encoding:"utf8"});
}
test("sample contract passes",()=>{
  const result = cli(schema,data);
  assert.equal(result.status,0);
  assert.deepEqual(JSON.parse(result.stdout),[{file:data,issues:[]}]);
});
test("batch fails on one invalid response",()=>{
  const result = cli(schema,data,"package.json");
  assert.equal(result.status,1);
  assert.equal(JSON.parse(result.stdout)[1].issues[0].keyword,"type");
});
test("input errors are separate from violations",()=>{
  for (const args of [[],[schema,"README.md"],["package.json",data],[schema,"missing.json"]]) {
    assert.equal(cli(...args).status,2);
  }
});
