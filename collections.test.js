const test = require("node:test");
const assert = require("node:assert/strict");
const lib = require("./collections");
const sample = {group:"Shop",name:"List",method:"GET",url:"https://example.test/orders"};
test("templates omit headers, replies and stale GET bodies",()=>{
  assert.deepEqual(lib.template({...sample,headers:"private",reply:"secret",body:"hidden"}),{...sample,body:""});
});
test("duplicate names require explicit replacement",()=>{
  const rows=lib.put([],sample);
  assert.throws(()=>lib.put(rows,{...sample,name:"LIST"}));
  assert.equal(lib.put(rows,sample,true).length,1);
  assert.equal(lib.put(rows,{...sample,group:"Other"}).length,2);
  assert.equal(lib.remove(rows,sample).length,0);
});
test("search respects group and literal text",()=>{
  assert.equal(lib.search([sample],"shop","ORDERS").length,1);
  assert.equal(lib.search([sample],"other","").length,0);
});
test("rejects blank names and invalid JSON",()=>{
  assert.throws(()=>lib.template({...sample,name:" "}));
  assert.throws(()=>lib.template({...sample,method:"POST",body:"{"}));
});

const env = lib.environment("Test","https://example.test/api/","id=a/b&x=2");
test("variables are encoded once",()=>{
  assert.equal(lib.resolve("{{base}}/orders/{{id}}",env),"https://example.test/api/orders/a%2Fb%26x%3D2");
  assert.equal(lib.resolve(sample.url),sample.url);
});
test("rejects missing values and malformed URLs",()=>{
  for (const url of ["{{base}}/{{unknown}}","{{base}}@other.test/","{{base}}/{{bad-key}}"]) {
    assert.throws(()=>lib.resolve(url,env));
  }
});
test("rejects duplicate variables, credentials and reserved names",()=>{
  for (const raw of ["base=x","x=1\nx=2","=none"]) assert.throws(()=>lib.environment("A",sample.url,raw));
  assert.throws(()=>lib.environment("A","https://a:b@example.test",""));
});

test("preset updates are case insensitive and bounded",()=>{
  const item = lib.preset("Dev",sample.url,"id=1");
  assert.equal(lib.savePreset([item],{...item,name:"DEV"}).length,1);
  const rows = Array.from({length:20},(_,i)=>({...item,name:String(i)}));
  assert.throws(()=>lib.savePreset(rows,item));
});

test("export and reimport retain only request fields",()=>{
  const data=lib.bundle([{...sample,headers:"secret",env:"hidden"}]);
  assert.deepEqual(lib.merge([],JSON.parse(JSON.stringify(data))),[lib.template(sample)]);
});
test("conflicts do not change existing templates",()=>{
  const rows=lib.put([],sample);
  const data=lib.bundle([sample,{...sample,name:"other"}]);
  assert.throws(()=>lib.merge(rows,data),/already/);
  assert.equal(rows.length,1);
  assert.throws(()=>lib.merge(rows,{format:"unknown",requests:[]}));
});
