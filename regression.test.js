const test = require("node:test");
const assert = require("node:assert/strict");
const engine = require("./regression");
const rule = {name:"Orders",status:200,maxMs:50,schema:{type:"array",items:{type:"integer"}}};
const ok = {status:200,ms:50,body:[1,2]};
test("threshold is inclusive",()=>assert.deepEqual(engine.evaluate(rule,ok).failures,[]));
test("collects all failures including later items",()=>{
  const result = engine.evaluate(rule,{status:500,ms:51,body:[1,"private"]});
  assert.equal(result.failures.length,3);
  assert.match(result.failures[2],/\/1/);
  assert.ok(!JSON.stringify(result).includes("private"));
});
test("rejects typos, duplicate names and bad expectations",()=>{
  for(const input of [[],[rule,{...rule,name:"ORDERS"}],[{...rule,maxMS:1}],
    [{...rule,status:999}],[{...rule,maxMs:-1}],[{...rule,schema:{unknown:true}}]]) {
    assert.throws(()=>engine.checkSuite(input));
  }
});
test("null is JSON and missing body is not",()=>{
  const item={...rule,schema:{type:"null"}};
  assert.equal(engine.evaluate(item,{...ok,body:null}).failures.length,0);
  assert.equal(engine.evaluate(item,{status:200,ms:1}).failures.length,1);
});

test("offline summary distinguishes failed cases from checks",()=>{
  const rows=engine.offline([{...rule,fixture:ok},{...rule,name:"Other",fixture:{status:400,ms:60}}]);
  assert.deepEqual(engine.summary(rows),{total:2,passed:1,failed:1,elapsedMs:110});
});
test("offline fixtures require status and elapsed time",()=>{
  assert.throws(()=>engine.offline([rule]));
  assert.throws(()=>engine.offline([{...rule,fixture:{status:200}}]));
});

const request = {name:"Orders",group:"Shop",method:"GET",url:"https://example.test/orders"};
test("live plan matches within the selected collection only",()=>{
  const plan = engine.plan([rule],[request,{...request,group:"Other"}],"shop",x=>x);
  assert.equal(plan[0].url,request.url);
  for (const rows of [[],[request,request],[{...request,method:"DELETE"}]]) {
    assert.throws(()=>engine.plan([rule],rows,"Shop",x=>x));
  }
  assert.throws(()=>engine.plan([rule],[request],"",x=>x));
});
test("non JSON fails only when schema is expected",()=>{
  const response = {status:200,ms:12,text:"plain"};
  assert.equal(engine.assess(rule,response).failures.length,1);
  assert.deepEqual(engine.assess({name:"Plain",status:200},response).failures,[]);
});

test("batch continues after a network failure without revealing URLs",async()=>{
  const plan = [rule,{...rule,name:"Next"}].map(rule=>({rule,url:request.url}));
  let calls = 0;
  const run = engine.batch(plan,input=>{
    assert.deepEqual(input,{url:request.url,method:"GET"});
    calls++;
    return {promise:calls===1 ? Promise.reject(Error(request.url)) :
      Promise.resolve({status:200,ms:10,text:"[1]"})};
  });
  const outcome=await run.promise;
  assert.equal(engine.summary(outcome.results).failed,1);
  assert.ok(!JSON.stringify(outcome).includes(request.url));
  assert.equal(calls,2);
});
test("stop cancels the current job and skips remaining work",async()=>{
  let calls=0;
  const item={rule,url:request.url};
  const run=engine.batch([item,item],()=>{
    calls++;
    let cancel;
    const promise=new Promise((resolve,reject)=>{cancel=()=>reject(Error("cancel"));});
    return {promise,cancel};
  });
  run.stop();
  assert.deepEqual(await run.promise,{results:[],stopped:true,planned:2});
  assert.equal(calls,1);
});

test("offline fixtures reject unsupported fields",()=>{
  assert.throws(
    ()=>engine.offline([{...rule,fixture:{status:200,ms:10,body:[1],url:"https://example.test"}}]),
    /Unknown fixture field/
  );
});

test("empty results produce a zero summary",()=>{
  assert.deepEqual(engine.summary([]),{
    total:0,passed:0,failed:0,elapsedMs:0
  });
});

test("invalid JSON produces a safe schema failure",()=>{
  const result=engine.assess(rule,{
    status:200,ms:10,text:'{"invalid":'
  });
  assert.deepEqual(result.failures,["Expected a JSON response"]);
  assert.ok(!JSON.stringify(result).includes("invalid"));
});

test("batch reports progress in execution order",async()=>{
  const plan=[
    {rule,url:request.url},
    {rule:{...rule,name:"Customers"},url:"https://example.test/customers"}
  ];
  const progress=[];
  const run=engine.batch(plan,({url})=>({
    promise:Promise.resolve({
      status:200,ms:10,text:"[1]"
    })
  }),(index,total,name)=>{
    progress.push({index,total,name});
  });
  const outcome=await run.promise;
  assert.deepEqual(progress,[
    {index:0,total:2,name:"Orders"},
    {index:1,total:2,name:"Customers"}
  ]);
  assert.deepEqual(outcome.results.map(row=>row.name),["Orders","Customers"]);
  assert.equal(outcome.stopped,false);
});

test("filters regression results by all, failed, and passed without mutating input",()=>{
  const results = engine.offline([
    {...rule,name:"Passing",fixture:ok},
    {...rule,name:"Failing",fixture:{status:500,ms:20}}
  ]);
  const before = structuredClone(results);
  assert.deepEqual(engine.filterResults(results,"all").map(row=>row.name),["Passing","Failing"]);
  assert.deepEqual(engine.filterResults(results,"failed").map(row=>row.name),["Failing"]);
  assert.deepEqual(engine.filterResults(results,"passed").map(row=>row.name),["Passing"]);
  assert.deepEqual(engine.filterResults([],"failed"),[]);
  assert.deepEqual(engine.filterResults([results[0]],"failed"),[]);
  assert.deepEqual(engine.filterResults([results[1]],"passed"),[]);
  assert.deepEqual(results,before);
});

test("regression UI filters cases live, resets on clear/rerun, and exports all cases",()=>{
  const fs = require("node:fs");
  const vm = require("node:vm");
  const path = require("node:path");
  const elements = new Map();
  const makeEl = id => ({
    id,value:id==="suiteFilter"?"all":"",textContent:"",hidden:false,disabled:false,className:"",children:[],
    replaceChildren(){ this.children=[]; },
    append(...nodes){ this.children.push(...nodes); }
  });
  for (const id of [
    "suiteInput","suiteNote","metricMode","exportRun","runTargets","suiteFilter",
    "suiteControls","suiteFilterStatus","suiteResults","runOffline","exampleSuite",
    "writeSuite","readSuiteFile","suiteFile","previewRun","stopRun","startRun"
  ]) elements.set(id,makeEl(id));
  let exported = null;
  const ctx = vm.createContext({
    regression:engine,
    metrics:{remember:runs=>runs,capture:report=>report},
    el:id=>elements.get(id),
    document:{createElement:tag=>makeEl(tag)},
    downloadJson:(name,value)=>{ exported={name,value}; },
    location:{hash:"#requests"},
    confirm:()=>true,
    drawMetrics:()=>{},
    workspace:async()=>[],
    library:{},
    client:{}
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname,"regression-ui.js"),"utf8"),ctx);

  elements.get("suiteInput").value = JSON.stringify([
    {name:"PassOne",status:200,fixture:{status:200,ms:10}},
    {name:"FailOne",status:200,fixture:{status:500,ms:15}}
  ]);
  elements.get("runOffline").onclick();
  assert.equal(elements.get("suiteControls").hidden,false);
  assert.equal(elements.get("suiteResults").children.length,2);
  assert.equal(elements.get("suiteFilterStatus").textContent,"");

  elements.get("suiteFilter").value = "failed";
  elements.get("suiteFilter").onchange();
  assert.equal(elements.get("suiteResults").children.length,1);
  assert.match(elements.get("suiteResults").children[0].children[0].textContent,/FAIL \/ FailOne/);
  assert.equal(elements.get("suiteFilterStatus").textContent,"Showing 1 of 2 cases");

  elements.get("exportRun").onclick();
  assert.equal(exported.value.results.length,2);

  elements.get("suiteFilter").value = "passed";
  elements.get("suiteFilter").onchange();
  assert.equal(elements.get("suiteResults").children.length,1);
  assert.match(elements.get("suiteResults").children[0].children[0].textContent,/PASS \/ PassOne/);

  elements.get("suiteInput").value = JSON.stringify([
    {name:"OnlyPass",status:200,fixture:{status:200,ms:5}}
  ]);
  elements.get("runOffline").onclick();
  assert.equal(elements.get("suiteFilter").value,"all");
  assert.equal(elements.get("suiteResults").children.length,1);

  elements.get("suiteFilter").value = "failed";
  elements.get("suiteFilter").onchange();
  assert.equal(elements.get("suiteResults").children.length,0);
  assert.equal(elements.get("suiteFilterStatus").textContent,"No failed cases.");

  elements.get("suiteInput").oninput();
  assert.equal(elements.get("suiteFilter").value,"all");
  assert.equal(elements.get("suiteControls").hidden,true);
  assert.equal(elements.get("suiteFilterStatus").textContent,"");
});
