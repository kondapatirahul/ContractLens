const test = require("node:test");
const assert = require("node:assert/strict");
const {validate,check} = require("./schema");
test("escapes pointers inside later rows",()=>{
  const schema = {items:{properties:{"a/b~":{type:"integer"}}}};
  assert.equal(validate(schema,[{},{"a/b~":1.2}])[0].path,"/1/a~1b~0");
});
test("checks own properties only",()=>{
  const issues = validate({required:["constructor"],additionalProperties:false},{x:1});
  assert.deepEqual(issues.map(x=>x.path),["/constructor","/x"]);
});
test("checks unused rules before reading data",()=>{
  for (const rule of [{items:{type:"bogus"}},{required:["x","x"]},{pattern:"x"},{properties:null}]) {
    assert.throws(()=>check(rule));
  }
});
test("distinguishes arrays and null from objects",()=>{
  for (const data of [null,[]]) assert.equal(validate({type:"object"},data).length,1);
});
