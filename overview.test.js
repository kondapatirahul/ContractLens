const test=require("node:test");
const assert=require("node:assert/strict");
const summary=require("./overview");
const {snapshot}=require("./archive");
const {compare}=require("./compare");
const day=86400000;
const now=40*day;
const rows=compare({a:1,b:null,c:[]},{a:"1",c:[1],d:true});
const old=snapshot("Older",rows,"a",now-8*day);
const recent=snapshot("New",rows,"b",now-7*day);
test("dashboard distinguishes additions and reviews from potential breaks",()=>{
  const stats=summary([recent],0);
  assert.equal(stats.total,4);
  assert.equal(stats.risks,2);
  assert.deepEqual([...stats.counts.values()],[1,1,1,1]);
});
test("period includes the boundary and omits older records",()=>{
  assert.deepEqual(summary([old,recent],7,now).selected,[recent]);
  assert.equal(summary([old],7,now).risks,0);
});
test("all reports sorted newest first without mutating history",()=>{
  const entries=[old,recent];
  assert.deepEqual(summary(entries,0).selected,[recent,old]);
  assert.equal(entries[0],old);
});
test("all local page scripts and assets are served",async t=>{
  const server=require("./server")({});
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(()=>server.close());
  const url="http://127.0.0.1:"+server.address().port+"/";
  const html=await (await fetch(url)).text();
  const ids=Array.from(html.matchAll(/ id="([^"]+)"/g),m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const [,target] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(target),target);
  for(const [,file] of html.matchAll(/(?:src|href)="([\w.-]+\.(?:js|css))"/g)) {
    const result=await fetch(url+file);
    assert.equal(result.status,200,file);
    const source=await result.text();
    if(file.endsWith(".js")) new Function(source);
  }
});
