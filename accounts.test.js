const test = require("node:test");
const assert = require("node:assert/strict");
const accounts = require("./accounts");
const password = "long sample for tests only";
test("invalid inputs are rejected",async t=>{
  const db = accounts(":memory:");
  t.after(db.close);
  await assert.rejects(db.create("",password));
  await assert.rejects(db.create("alice","short"));
});
test("case insensitive identity and public fields",async t=>{
  const db = accounts(":memory:");
  t.after(db.close);
  const user = await db.create("ALICE",password);
  assert.deepEqual(Object.keys(user),["id","name"]);
  assert.deepEqual(await db.verify("alice",password),user);
  assert.equal(await db.verify("alice",password+"x"),null);
  await assert.rejects(db.create("Alice",password),/taken/);
});
