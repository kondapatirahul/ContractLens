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
