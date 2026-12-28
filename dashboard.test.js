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

test("sorts field paths A-Z and Z-A without mutating input",()=>{
  const before=structuredClone(items);
  assert.deepEqual(
    filterReport(items,"All","","asc").map(item=>item.path),
    ['$["currency"]','$["old"]','$["order"]','$["rows"]']
  );
  assert.deepEqual(
    filterReport(items,"All","","desc").map(item=>item.path),
    ['$["rows"]','$["order"]','$["old"]','$["currency"]']
  );
  assert.deepEqual(items,before);
});

test("default and unknown sort modes preserve filtered order",()=>{
  const expected=items.map(item=>item.path);
  assert.deepEqual(filterReport(items,"All","","default").map(item=>item.path),expected);
  assert.deepEqual(filterReport(items,"All","","other").map(item=>item.path),expected);
});

test("sorting combines with risk filter and field-path search",()=>{
  const mixed=compare(
    {zebra:1,alpha:1,beta:{item:1}},
    {zebra:"1",alpha:"1",beta:{item:"1"},gamma:1}
  );
  assert.deepEqual(
    filterReport(mixed,"Breaks","a","asc").map(item=>item.path),
    ['$["alpha"]','$["beta"]["item"]','$["zebra"]']
  );
  assert.deepEqual(
    filterReport(mixed,"Breaks","a","desc").map(item=>item.path),
    ['$["zebra"]','$["beta"]["item"]','$["alpha"]']
  );
  assert.deepEqual(
    filterReport(mixed,"Added","a","desc").map(item=>item.path),
    ['$["gamma"]']
  );
});

test("sorting compares mixed-case field paths alphabetically",()=>{
  const cased=compare({beta:1,Alpha:1,gamma:1},{beta:"1",Alpha:"1",gamma:"1"});
  assert.deepEqual(
    filterReport(cased,"All","","asc").map(item=>item.path),
    ['$["Alpha"]','$["beta"]','$["gamma"]']
  );
  assert.deepEqual(
    filterReport(cased,"All","","desc").map(item=>item.path),
    ['$["gamma"]','$["beta"]','$["Alpha"]']
  );
});

test("summarizes zero changes correctly",()=>{
  assert.deepEqual(
    filterReport.summarize(compare({order:42},{order:42})),
    {total:0,added:0,removed:0,typeChanged:0}
  );
});

test("summarizes individual change types accurately",()=>{
  assert.deepEqual(
    filterReport.summarize(compare({},{currency:"INR",paid:true})),
    {total:2,added:2,removed:0,typeChanged:0}
  );
  assert.deepEqual(
    filterReport.summarize(compare({old:1,extra:2},{})),
    {total:2,added:0,removed:2,typeChanged:0}
  );
  assert.deepEqual(
    filterReport.summarize(compare({order:42,paid:true},{order:"42",paid:"yes"})),
    {total:2,added:0,removed:0,typeChanged:2}
  );
});

test("summarizes mixed results including review items without mutating input",()=>{
  const before=structuredClone(items);
  assert.deepEqual(
    filterReport.summarize(items),
    {total:4,added:1,removed:1,typeChanged:1}
  );
  assert.deepEqual(items,before);
});

test("summary counts stay identical regardless of display sort order",()=>{
  const baseline=filterReport.summarize(items);
  assert.deepEqual(filterReport.summarize(filterReport(items,"All","","asc")),baseline);
  assert.deepEqual(filterReport.summarize(filterReport(items,"All","","desc")),baseline);
});

test("converts normal, root, and nested field paths to JSON Pointers",()=>{
  assert.equal(filterReport.toJsonPointer("$"),"");
  assert.equal(filterReport.toJsonPointer('$["order"]'),"/order");
  assert.equal(filterReport.toJsonPointer('$["customer"]["phone"]'),"/customer/phone");
  assert.equal(filterReport.toJsonPointer('$["rows"][0]'),"/rows/0");
  assert.equal(filterReport.toJsonPointer('$["rows"][0]["id"]'),"/rows/0/id");
});

test("escapes JSON Pointer special characters and preserves quoted keys",()=>{
  const special=compare(
    {"a/b~c":{"~/":1,'q"u\\o[t]e':1,"":1}},
    {"a/b~c":{"~/":"1",'q"u\\o[t]e':"1","":"1"}}
  );
  assert.deepEqual(
    special.map(item=>filterReport.toJsonPointer(item.path)),
    ["/a~1b~0c/~0~1",'/a~1b~0c/q"u\\o[t]e',"/a~1b~0c/"]
  );
  assert.throws(()=>filterReport.toJsonPointer("order"),/Invalid field path/);
  assert.throws(()=>filterReport.toJsonPointer('$["unclosed'),/Invalid field path/);
});

test("copies the escaped JSON Pointer via clipboard",async()=>{
  let copied="";
  const pointer=await filterReport.copyJsonPointer('$["a/b"]["c~d"][0]',{
    async writeText(value){ copied=value; }
  });
  assert.equal(pointer,"/a~1b/c~0d/0");
  assert.equal(copied,"/a~1b/c~0d/0");
});

test("rejects gracefully when clipboard is unavailable or fails",async()=>{
  await assert.rejects(
    ()=>filterReport.copyJsonPointer('$["order"]',null),
    /Clipboard is unavailable/
  );
  await assert.rejects(
    ()=>filterReport.copyJsonPointer('$["order"]',{
      async writeText(){ throw Error("Permission denied"); }
    }),
    /Permission denied/
  );
});

test("swaps two populated responses preserving exact whitespace and formatting",()=>{
  const base='{\n  "order": 1,   \n  "note": "raw"\n}\n';
  const next='{\t"order":"1",\n"added":true}';
  assert.deepEqual(filterReport.swapValues(base,next),[next,base]);
});

test("swaps invalid JSON text without parsing or reformatting",()=>{
  const raw="{ bad json\n  ";
  const valid='{"ok":true}';
  assert.deepEqual(filterReport.swapValues(raw,valid),[valid,raw]);
});

test("swaps when one editor is empty",()=>{
  const populated='{\n  "a": 1\n}';
  assert.deepEqual(filterReport.swapValues(populated,""),["",populated]);
  assert.deepEqual(filterReport.swapValues("",populated),[populated,""]);
});

test("swaps two empty editors",()=>{
  assert.deepEqual(filterReport.swapValues("",""),["",""]);
});
