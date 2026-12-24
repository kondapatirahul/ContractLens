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
