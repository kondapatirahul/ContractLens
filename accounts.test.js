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

test("unknown usernames and empty passwords cannot verify",async t=>{
  const db=accounts(":memory:");
  t.after(db.close);
  assert.equal(await db.verify("missing",password),null);
  await db.create("alice",password);
  await assert.rejects(db.verify("alice",""),/15-256 characters/);
});

test("password change replaces the old password",async t=>{
  const db=accounts(":memory:");
  t.after(db.close);
  const user=await db.create("alice",password);
  await db.change(user.id,password,"a different long password");
  assert.equal(await db.verify("alice",password),null);
  assert.deepEqual(await db.verify("alice","a different long password"),user);
});

test("password change rejects incorrect and unchanged passwords",async t=>{
  const db=accounts(":memory:");
  t.after(db.close);
  const user=await db.create("alice",password);
  await assert.rejects(db.change(user.id,"wrong password that is long enough","another long password"),/Incorrect password/);
  await assert.rejects(db.change(user.id,password,password),/different password/);
  assert.deepEqual(await db.verify("alice",password),user);
});

test("password change rejects unknown account IDs",async t=>{
  const db=accounts(":memory:");
  t.after(db.close);
  await assert.rejects(db.change("missing",password,"another long password"),/Incorrect password/);
});

