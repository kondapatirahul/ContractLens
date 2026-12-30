const test = require("node:test");
const assert = require("node:assert/strict");
const c = require("./core");
const registry = require("./registry");
test("JSON pointers preserve slash, tilde, empty keys and array indexes", () => {
  const value = {"a/b":{"~x":[{"":4}]}};
  assert.deepEqual(c.get(value,"/a~1b/~0x/0/"),{found:true,value:4});
  assert.equal(c.get(value,"/a~1b/~0x/00").found,false);
  assert.deepEqual(c.get(value,""),{found:true,value});
  assert.throws(()=>c.tokens("/bad~2"),/escape/);
});
test("JSON guard rejects cycles and excessive nesting", () => {
  const cyclic = {};
  cyclic.self = cyclic;
  assert.throws(()=>c.jsonGuard(cyclic),/size or depth/);
  let deep = 1;
  for(let i=0;i<50;i++) deep=[deep];
  assert.throws(()=>c.jsonGuard(deep),/size or depth/);
  assert.throws(()=>c.jsonGuard(Infinity),/finite JSON/);
  assert.throws(()=>c.parse("{"),/valid JSON/);
});
test("canonical equality ignores object member order, not array order", () => {
  assert.equal(c.equal({b:2,a:1},{a:1,b:2}),true);
  assert.equal(c.equal([1,2],[2,1]),false);
  assert.equal(c.percentile([8,2,4,1],.95),8);
  assert.equal(c.ratio(1,3),33.33);
});
test("registry protects example and request objects from mutation", () => {
  registry.register([{id:"example-tool",title:"Example",description:"Test tool",group:"Test",
    example:{value:1},run:data=>{data.value=2;return data;}}]);
  const data={value:1};
  assert.deepEqual(registry.execute("example-tool",data),{value:2});
  assert.equal(data.value,1);
  registry.catalog()[0].example.value=99;
  assert.equal(registry.catalog()[0].example.value,1);
  assert.throws(()=>registry.execute("unknown",{}),/Unknown/);
});
