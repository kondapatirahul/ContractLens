const test = require("node:test");
const assert = require("node:assert/strict");
const {compare, breaking} = require("./compare");
const filterReport = require("./dashboard");
const items = compare({old:1,order:42,rows:[]},{order:"42",rows:[1],currency:"INR"});
test("breaks match the CLI", () => {
  assert.deepEqual(filterReport(items,"Breaks",""), items.filter(breaking));
});
test("search combines with selected category", () => {
  assert.equal(filterReport(items,"Added"," CURR ").length,1);
  assert.equal(filterReport(items,"Removed","currency").length,0);
});
test("review remains separate from breaks", () => {
  assert.equal(filterReport(items,"Review","")[0].path,'$["rows"]');
});
test("literal searches leave export intact", () => {
  assert.equal(filterReport(items,"All","[").length,4);
  assert.equal(filterReport(items,"All",".*").length,0);
  assert.equal(items.length,4);
});

test("all category returns every item when search is empty",()=>{
  assert.deepEqual(filterReport(items,"All",""),items);
});

test("category matching is exact and case sensitive",()=>{
  assert.deepEqual(filterReport(items,"Added",""),items.filter(item=>item.status==="Added"));
  assert.deepEqual(filterReport(items,"added",""),[]);
});

test("search trims whitespace and ignores path casing",()=>{
  const result=filterReport(items,"All","  CURRENCY  ");
  assert.equal(result.length,1);
  assert.match(result[0].path,/currency/i);
});

test("unknown categories return no results without changing input",()=>{
  const before=structuredClone(items);
  assert.deepEqual(filterReport(items,"Unknown",""),[]);
  assert.deepEqual(items,before);
});
