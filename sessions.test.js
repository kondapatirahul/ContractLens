const test = require("node:test");
const assert = require("node:assert/strict");
const {sessions,lifetime,readCookie,cookie} = require("./sessions");
test("independent tokens expire and revoke",()=>{
  let now = 0;
  const store = sessions(()=>now);
  const a = store.issue({id:1}), b = store.issue({id:2});
  assert.equal(readCookie("other=1; "+cookie(a)),a);
  store.revoke(a);
  assert.equal(store.get(a),undefined);
  assert.equal(store.get(b).id,2);
  now = lifetime;
  assert.equal(store.get(b),undefined);
  assert.match(cookie(""),/Max-Age=0/);
});
test("local budget resets and blocks concurrent hashes",()=>{
  let now=0;
  const gate=require("./limits")(()=>now);
  for(let i=0;i<12;i++) {
    assert.ok(gate.acquire());
    assert.ok(!gate.acquire());
    gate.release();
  }
  assert.ok(!gate.acquire());
  now=60000;
  assert.ok(gate.acquire());
});
