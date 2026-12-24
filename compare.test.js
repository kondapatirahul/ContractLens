const test = require("node:test");
const assert = require("node:assert/strict");
const {compare,breaking} = require("./compare");
test("ignores values and key order",()=>assert.deepEqual(compare({a:1,b:true},{b:false,a:4}),[]));
test("flags nested removal",()=>assert.equal(compare([{id:1}],[{}])[0].path,'$[0]["id"]'));
test("allows additions",()=>assert.equal(compare({},{id:1}).some(breaking),false));
test("detects null",()=>assert.ok(compare(null,{}).some(breaking)));
test("empty array needs review",()=>assert.equal(compare([], [1])[0].status,"Review"));
test("handles inherited names",()=>assert.ok(compare({constructor:1},{}).some(breaking)));
test("distinguishes arrays",()=>assert.ok(compare([],{}).some(breaking)));

test("escapes special characters in property paths",()=>{
  const before=JSON.parse('{"user.name":{"a/b":1}}');
  const after=JSON.parse('{"user.name":{"a/b":"one"}}');
  const changes=compare(before,after);
  assert.equal(changes[0].path,'$["user.name"]["a/b"]');
  assert.equal(changes[0].from,"number");
  assert.equal(changes[0].to,"string");
});

test("detects nested additions and removals independently",()=>{
  const changes=compare(
    {account:{oldField:true,keep:1}},
    {account:{newField:"x",keep:2}}
  );
  assert.deepEqual(changes,[
    {status:"Removed",path:'$["account"]["oldField"]',from:"boolean",to:"-"},
    {status:"Added",path:'$["account"]["newField"]',from:"-",to:"string"}
  ]);
});

test("detects type changes inside nested arrays",()=>{
  const changes=compare(
    {items:[{id:1}]},
    {items:[{id:"1"}]}
  );
  assert.deepEqual(changes,[
    {status:"Type changed",path:'$["items"][0]["id"]',from:"number",to:"string"}
  ]);
});

test("breaking classification handles every change status",()=>{
  for(const status of ["Removed","Type changed"]){
    assert.equal(breaking({status}),true);
  }
  for(const status of ["Added","Review","Unchanged"]){
    assert.equal(breaking({status}),false);
  }
});
