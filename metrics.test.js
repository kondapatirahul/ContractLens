const test = require("node:test");
const assert = require("node:assert/strict");
const metrics = require("./metrics");
const row = (ms,status=200)=>({ms,status,failed:false,name:"Orders"});
test("nearest rank ignores missing requests and preserves zero timings",()=>{
  const rows = Array.from({length:20},(_,i)=>row(19-i));
  rows.push(row(0,null));
  const stats = metrics.measure(rows);
  assert.equal(stats.p95,18);
  assert.equal(stats.p50,9);
  assert.equal(stats.failed,1);
  assert.equal(stats.measured,20);
  assert.equal(rows[0].ms,19);
});
test("empty and failed-only runs have no percentiles",()=>{
  assert.equal(metrics.measure([]).passRate,null);
  assert.equal(metrics.measure([row(0,null)]).p95,null);
  assert.equal(metrics.measure([row(0)]).maximum,0);
});
test("expected HTTP errors can pass",()=>{
  const rows=[row(5,404),row(7,404),row(0,null)];
  assert.equal(metrics.measure(rows).failed,1);
  assert.deepEqual(metrics.statuses(rows),[["404",2],["No response",1]]);
});

const report={mode:"live",results:[{...row(3),failures:["private"],body:"raw"}]};
test("capture excludes payloads and failure details",()=>{
  const run=metrics.capture(report,1);
  assert.equal(run.rows[0].failed,true);
  assert.ok(!JSON.stringify(run).includes("private"));
  assert.ok(!Object.hasOwn(run.rows[0],"body"));
});
test("selection separates modes and stopped runs",()=>{
  const a=metrics.capture(report);
  const runs=[a,{...a,partial:true},{...a,mode:"offline"}];
  assert.equal(metrics.select(runs,"live").length,1);
  assert.equal(metrics.select(runs,"live",true,"order").length,2);
  assert.equal(metrics.select(runs,"offline",true,"unknown").length,0);
});
test("retention keeps the latest hundred",()=>{
  let runs=[];
  for(let i=0;i<101;i++) runs=metrics.remember(runs,{at:i});
  assert.equal(runs.length,100);
  assert.equal(runs[0].at,1);
});

test("budget includes the exact boundary and orders unmeasured cases last",()=>{
  const rows=[row(10),{...row(0,null),name:"Missing"},{...row(11),name:"Slow"}];
  const cases=metrics.budget(rows,10);
  assert.deepEqual(cases.map(c=>c.name),["Slow","Orders","Missing"]);
  assert.deepEqual(cases.map(c=>c.verdict),["Over","Within","No timing"]);
  assert.throws(()=>metrics.budget(rows,NaN));
  assert.throws(()=>metrics.budget(rows,-1));
});
test("case names cannot collide with inherited keys",()=>{
  assert.equal(metrics.cases([{...row(1),name:"constructor"}])[0].measured,1);
});

test("rejects malformed report sources and invalid timings",()=>{
  for(const data of [null,{mode:"other",results:[]},{...report,stopped:"false"},
    {...report,results:[{...row(-1),failures:[]}]},{...report,results:[row(3)]}]) {
    assert.throws(()=>metrics.capture(data));
  }
});
test("aggregate latency uses individual responses instead of run averages",()=>{
  const runs=[metrics.capture(report),metrics.capture({...report,results:Array.from({length:20},()=>({...row(1),failures:[]}))})];
  assert.equal(metrics.measure(runs.flatMap(run=>run.rows)).p95,1);
});

test("capture enforces result count and validates individual fields",()=>{
  const valid={...row(1),failures:[]};
  assert.equal(metrics.capture({...report,results:Array(50).fill(valid)}).rows.length,50);
  assert.throws(()=>metrics.capture({...report,results:Array(51).fill(valid)}));
  for(const invalid of [
    {...valid,name:" "},
    {...valid,name:"x".repeat(61)},
    {...valid,status:99},
    {...valid,ms:Infinity},
    {...valid,failures:null}
  ]) {
    assert.throws(()=>metrics.capture({...report,results:[invalid]}));
  }
});


test("status groups are counted and sorted consistently",()=>{
  const rows=[row(1,404),row(2,200),row(3,404),row(0,null)];
  assert.deepEqual(metrics.statuses(rows),[
    ["200",1],["404",2],["No response",1]
  ]);
  assert.deepEqual(metrics.statuses([]),[]);
});

test("remember leaves the original run history unchanged",()=>{
  const original=[{at:1},{at:2}];
  const updated=metrics.remember(original,{at:3});
  assert.equal(original.length,2);
  assert.equal(updated.length,3);
  assert.equal(updated[2].at,3);
});
test("selection trims search terms and ignores letter case",()=>{
  const runs=[{
    mode:"live",
    partial:false,
    rows:[
      {name:"Orders",status:200,ms:1,failed:false},
      {name:"Customers",status:200,ms:2,failed:false}
    ]
  }];
  const selected=metrics.select(runs,"live",false,"  orderS  ");
  assert.equal(selected.length,1);
  assert.equal(selected[0].rows.length,1);
  assert.equal(selected[0].rows[0].name,"Orders");
  assert.equal(runs[0].rows.length,2);
});

test("sorts performance cases by name, P95, checks, and failures without mutating input",()=>{
  const items=[
    {name:"Beta",total:5,failed:1,p95:40},
    {name:"Alpha",total:2,failed:3,p95:120},
    {name:"Gamma",total:8,failed:0,p95:null}
  ];
  const before=structuredClone(items);
  assert.deepEqual(metrics.sortCases(items,"default").map(x=>x.name),["Beta","Alpha","Gamma"]);
  assert.deepEqual(metrics.sortCases(items,"unknown-asc").map(x=>x.name),["Beta","Alpha","Gamma"]);
  assert.deepEqual(metrics.sortCases(items,"name-asc").map(x=>x.name),["Alpha","Beta","Gamma"]);
  assert.deepEqual(metrics.sortCases(items,"name-desc").map(x=>x.name),["Gamma","Beta","Alpha"]);
  assert.deepEqual(metrics.sortCases(items,"p95-asc").map(x=>x.name),["Beta","Alpha","Gamma"]);
  assert.deepEqual(metrics.sortCases(items,"p95-desc").map(x=>x.name),["Alpha","Beta","Gamma"]);
  assert.deepEqual(metrics.sortCases(items,"total-asc").map(x=>x.name),["Alpha","Beta","Gamma"]);
  assert.deepEqual(metrics.sortCases(items,"total-desc").map(x=>x.name),["Gamma","Beta","Alpha"]);
  assert.deepEqual(metrics.sortCases(items,"failed-asc").map(x=>x.name),["Gamma","Beta","Alpha"]);
  assert.deepEqual(metrics.sortCases(items,"failed-desc").map(x=>x.name),["Alpha","Beta","Gamma"]);
  assert.deepEqual(items,before);
});

test("preserves original order on equal values and handles missing and empty results",()=>{
  const tied=[
    {name:"First",total:3,failed:1,p95:50},
    {name:"Second",total:3,failed:1,p95:50},
    {name:"MissingA",total:undefined,failed:null,p95:null},
    {name:"MissingB",total:null,failed:undefined,p95:undefined}
  ];
  assert.deepEqual(metrics.sortCases(tied,"p95-asc").map(x=>x.name),["First","Second","MissingA","MissingB"]);
  assert.deepEqual(metrics.sortCases(tied,"p95-desc").map(x=>x.name),["First","Second","MissingA","MissingB"]);
  assert.deepEqual(metrics.sortCases(tied,"total-asc").map(x=>x.name),["First","Second","MissingA","MissingB"]);
  assert.deepEqual(metrics.sortCases(tied,"failed-desc").map(x=>x.name),["First","Second","MissingA","MissingB"]);
  assert.deepEqual(metrics.sortCases([],"p95-asc"),[]);
});

test("performance UI sorts displayed rows without changing exported report data",()=>{
  const fs=require("node:fs");
  const vm=require("node:vm");
  const path=require("node:path");
  const elements=new Map();
  const makeEl=id=>({
    id,value:id==="metricSort"?"default":id==="metricMode"?"live":"",valueAsNumber:500,
    checked:false,textContent:"",rows:[],children:[],
    replaceChildren(){ this.rows=[]; this.children=[]; },
    append(...nodes){ this.children.push(...nodes); },
    setAttribute(){},
    insertRow(){
      const row={cells:[],className:"",insertCell(){ const cell={textContent:""}; this.cells.push(cell); return cell; }};
      this.rows.push(row);
      return row;
    }
  });
  for (const id of [
    "metricMode","partialRuns","caseFilter","metricNote","caseStats","metricBudget",
    "metricSort","budgetNote","runTrend","statusMix","metricCards","readMetrics",
    "metricFile","exportMetrics","clearMetrics"
  ]) elements.set(id,makeEl(id));
  let exported=null;
  const ctx=vm.createContext({
    metrics,
    el:id=>elements.get(id),
    document:{createElement:tag=>makeEl(tag)},
    window:{addEventListener(){}},
    location:{hash:"#performance"},
    performanceRuns:[{
      mode:"live",partial:false,at:1000,
      rows:[
        {name:"Zeta",status:200,ms:20,failed:false},
        {name:"Alpha",status:200,ms:100,failed:true},
        {name:"Beta",status:null,ms:null,failed:true}
      ]
    }],
    downloadJson:(name,value)=>{ exported=value; },
    confirm:()=>false
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname,"metrics-ui.js"),"utf8"),ctx);
  assert.deepEqual(elements.get("caseStats").rows.map(r=>r.cells[0].textContent),["Alpha","Zeta","Beta"]);

  elements.get("metricSort").value="name-asc";
  elements.get("metricSort").onchange();
  assert.deepEqual(elements.get("caseStats").rows.map(r=>r.cells[0].textContent),["Alpha","Beta","Zeta"]);

  elements.get("metricSort").value="p95-asc";
  elements.get("metricSort").onchange();
  assert.deepEqual(elements.get("caseStats").rows.map(r=>r.cells[0].textContent),["Zeta","Alpha","Beta"]);

  elements.get("exportMetrics").onclick();
  assert.deepEqual(exported.cases.map(c=>c.name),["Alpha","Zeta","Beta"]);
});
