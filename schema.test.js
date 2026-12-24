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

test("inclusive numeric endpoints",()=>{
  const r={minimum:0,maximum:5};
  for (const x of [0,5]) assert.deepEqual(validate(r,x),[]);
  for (const x of [-1,6]) assert.equal(validate(r,x).length,1);
});
test("counts code points and array entries",()=>{
  assert.deepEqual(validate({maxLength:1},String.fromCodePoint(128512)),[]);
  assert.equal(validate({minItems:1},[])[0].keyword,"minItems");
  assert.throws(()=>check({minLength:-1}));
});
test("object order does not affect choices",()=>{
  const x={a:1,b:2}, y={b:2,a:1};
  assert.deepEqual(validate({enum:[x]},y),[]);
  assert.throws(()=>check({enum:[x,y]}));
  assert.equal(validate({const:null},false).length,1);
});

test("sample drafts handle mixed arrays and special property names",()=>{
  const {draft} = require("./schema");
  const value = JSON.parse('{"__proto__":[1,"a"],"nested":[{"n":1}]}');
  const schema = draft(value);
  assert.deepEqual(validate(schema,value),[]);
  assert.deepEqual(schema.properties["__proto__"],{type:"array"});
  assert.equal(schema.properties.nested.items.properties.n.type,"number");
});

test("rejects invalid schema types and non-string descriptions",()=>{
  for (const rule of [
    {type:"function"},
    {title:1},
    {description:null}
  ]) assert.throws(()=>check(rule));
});

test("rejects invalid numeric and size constraints",()=>{
  for (const rule of [
    {minimum:Infinity},
    {maximum:NaN},
    {maxItems:1.5},
    {minLength:-1}
  ]) assert.throws(()=>check(rule));
});

test("reports nested missing properties with escaped paths",()=>{
  const issues = validate({
    properties:{"user/name":{required:["first~name"]}}
  },{"user/name":{}});
  assert.equal(issues[0].path,"/user~1name/first~0name");
  assert.equal(issues[0].keyword,"required");
});

test("validates nested array items and additional properties",()=>{
  const issues = validate({
    type:"object",
    properties:{items:{type:"array",items:{type:"integer"}}},
    additionalProperties:false
  },{items:[1,"bad"],extra:true});
  assert.deepEqual(issues.map(x=>x.keyword),["type","additionalProperties"]);
});
