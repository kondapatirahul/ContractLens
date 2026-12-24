const test = require("node:test");
const assert = require("node:assert/strict");
const archive = require("./archive");
const sample = {status:"Removed",path:"$.id",from:"number",to:"-",secret:"private"};
test("snapshots keep only report fields",()=>{
  const row = {...sample};
  const snap = archive.snapshot("  Orders ",[row],"a",123);
  row.path = "other";
  assert.equal(snap.rows[0].path,"$.id");
  assert.equal(snap.name,"Orders");
  assert.equal(snap.breaks,1);
  assert.ok(!JSON.stringify(snap).includes("private"));
});
test("latest saves come first with a hard limit",()=>{
  let rows = [];
  for (let id=0;id<60;id++) rows = archive.insert(rows,{id});
  assert.equal(rows.length,50);
  assert.equal(rows[49].id,10);
  assert.equal(archive.insert(rows,{id:10}).length,50);
});
test("unavailable storage fails explicitly",async()=>{
  await assert.rejects(archive.store(null,null),/unavailable/);
});
test("oversize reports are rejected",()=>{
  assert.throws(()=>archive.snapshot("",[{...sample,path:"x".repeat(200001)}],"a"),/large/);
});
