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

test("generates unique 256-bit session tokens",()=>{
  const store=sessions();
  const first=store.issue({id:1});
  const second=store.issue({id:1});
  assert.match(first,/^[a-f0-9]{64}$/);
  assert.notEqual(first,second);
});

test("revokes every session belonging to a user",()=>{
  const store=sessions();
  const first=store.issue({id:7});
  const second=store.issue({id:7});
  const other=store.issue({id:8});
  store.revokeUser(7);
  assert.equal(store.get(first),undefined);
  assert.equal(store.get(second),undefined);
  assert.equal(store.get(other).id,8);
});

test("ignores unrelated and empty cookie values",()=>{
  assert.equal(readCookie("other=value"),undefined);
  assert.equal(readCookie("cl_session=; other=value"),"");
  assert.equal(readCookie(""),undefined);
});

test("expires sessions exactly at their expiration time",()=>{
  let now=1000;
  const store=sessions(()=>now);
  const token=store.issue({id:3});
  now+=lifetime-1;
  assert.equal(store.get(token).id,3);
  now+=1;
  assert.equal(store.get(token),undefined);
});

test("sets secure session cookie attributes",()=>{
  const value=cookie("abc123");
  assert.match(value,/HttpOnly/);
  assert.match(value,/SameSite=Strict/);
  assert.match(value,/Path=\//);
  assert.match(value,new RegExp("Max-Age="+(lifetime/1000)));
});

test("unknown tokens can be looked up and revoked safely",()=>{
  const store=sessions();
  assert.equal(store.get("unknown-token"),undefined);
  assert.doesNotThrow(()=>store.revoke("unknown-token"));
  const token=store.issue({id:1});
  store.revoke(token);
  assert.doesNotThrow(()=>store.revoke(token));
  assert.equal(store.get(token),undefined);
});

test("user revocation matches IDs without type coercion",()=>{
  const store=sessions();
  const numeric=store.issue({id:7});
  const textual=store.issue({id:"7"});
  store.revokeUser(7);
  assert.equal(store.get(numeric),undefined);
  assert.equal(store.get(textual).id,"7");
});

test("cookie parser matches only the exact session cookie name",()=>{
  assert.equal(
    readCookie("cl_session_extra=wrong; other=1"),
    undefined
  );
  assert.equal(
    readCookie(" other=1 ; cl_session=valid-token ; another=2"),
    "valid-token"
  );
});

test("session cookie uses the configured lifetime and clears with zero age",()=>{
  assert.equal(
    cookie("token"),
    "cl_session=token; Path=/; HttpOnly; SameSite=Strict; Max-Age="+(lifetime/1000)
  );
  assert.equal(
    cookie(""),
    "cl_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0"
  );
});
