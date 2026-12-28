const test = require("node:test");
const assert = require("node:assert/strict");
const archive = require("./archive");
const sample = {status:"Removed",path:"$.id",from:"number",to:"-",secret:"private"};
test("snapshots keep only report fields",()=>{
  const row = {...sample};
  const snap = archive.snapshot("  Orders ",[row],"a",123);
  row.path = "other";
  assert.equal(snap.rows[0].path,"$.id");
  assert.equal(snap.name,"Orders");
  assert.equal(snap.breaks,1);
  assert.ok(!JSON.stringify(snap).includes("private"));
});
test("latest saves come first with a hard limit",()=>{
  let rows = [];
  for (let id=0;id<60;id++) rows = archive.insert(rows,{id});
  assert.equal(rows.length,50);
  assert.equal(rows[49].id,10);
  assert.equal(archive.insert(rows,{id:10}).length,50);
});
test("unavailable storage fails explicitly",async()=>{
  await assert.rejects(archive.store(null,null),/unavailable/);
});
test("oversize reports are rejected",()=>{
  assert.throws(()=>archive.snapshot("",[{...sample,path:"x".repeat(200001)}],"a"),/large/);
});

const reports = [archive.snapshot("Cart",[sample],"a"),archive.snapshot("Orders",[],"b"),
  archive.snapshot("Delivery",[{...sample,status:"Added"}],"c")];
test("search filters combine without modifying source",()=>{
  assert.equal(archive.search(reports," ID ","breaks")[0].name,"Cart");
  assert.equal(archive.search(reports,"ord","clean").length,1);
  assert.equal(archive.search(reports,"","changed")[0].name,"Delivery");
  assert.equal(archive.search(reports,"xyz").length,0);
  assert.equal(reports.length,3);
});
test("totals reflect visible reports",()=>{
  assert.deepEqual(archive.totals(reports),{changes:2,breaks:1});
  assert.deepEqual(archive.totals([]),{changes:0,breaks:0});
});

test("same field with a different type is a new finding",()=>{
  const first = {rows:[sample,{...sample,path:"/same"}]};
  const second = {rows:[{...sample,from:"string"},{...sample,path:"/same"}]};
  const delta = archive.difference(first,second);
  assert.equal(delta.introduced[0].from,"string");
  assert.equal(delta.absent[0].from,"number");
  assert.equal(delta.repeated[0].path,"/same");
});
test("empty reference treats each finding as new",()=>{
  assert.deepEqual(archive.difference(reports[1],reports[0]).introduced,reports[0].rows);
});

test("delete keeps identically named reports with other IDs",()=>{
  const entries = [{id:1,name:"A"},{id:2,name:"A"}];
  assert.deepEqual(archive.remove(entries,1),[entries[1]]);
  assert.equal(entries.length,2);
});
test("database updates wait for transaction completion",async()=>{
  let stored, closed = false;
  const factory = {
    open() {
      const request = {};
      queueMicrotask(()=>{
        request.result = {
          close(){ closed=true; },
          transaction(name,mode) {
            assert.equal(name,"reports");
            assert.equal(mode,"readwrite");
            const tx = {objectStore:()=>({
              get() {
                const read = {result:reports};
                queueMicrotask(()=>{ read.onsuccess(); tx.oncomplete(); });
                return read;
              },
              put(value,key) { assert.equal(key,"entries"); stored=value; }
            })};
            return tx;
          }
        };
        request.onsuccess();
      });
      return request;
    }
  };
  const rows = await archive.store(items=>archive.remove(items,"a"),factory);
  assert.deepEqual(rows,reports.slice(1));
  assert.deepEqual(stored,rows);
  assert.equal(closed,true);
});

test("snapshot accepts the 80-character label limit",()=>{
  const snap=archive.snapshot("x".repeat(80),[],"limit",456);
  assert.equal(snap.name.length,80);
  assert.equal(snap.now,456);
  assert.throws(()=>archive.snapshot("x".repeat(81),[],"too-long"),/80 characters/);
});

test("snapshot counts only removed and type-changed findings as breaks",()=>{
  const snap=archive.snapshot("Mixed",[
    {...sample,status:"Removed"},
    {...sample,status:"Type changed"},
    {...sample,status:"Added"},
    {...sample,status:"Description changed"}
  ],"mixed");
  assert.equal(snap.rows.length,4);
  assert.equal(snap.breaks,2);
});

test("replacing an existing ID moves the updated entry to the front",()=>{
  const records=[{id:"a",name:"Old"},{id:"b",name:"Second"}];
  const updated=archive.insert(records,{id:"a",name:"Updated"});
  assert.deepEqual(updated,[
    {id:"a",name:"Updated"},
    {id:"b",name:"Second"}
  ]);
  assert.equal(records[0].name,"Old");
});


test("read-only storage returns saved entries without writing",async()=>{
  let writes=0;
  const factory={
    open(){
      const request={};
      queueMicrotask(()=>{
        request.result={
          close(){},
          transaction(name,mode){
            assert.equal(name,"reports");
            assert.equal(mode,"readonly");
            const tx={
              objectStore:()=>({
                get(){
                  const read={result:reports};
                  queueMicrotask(()=>{
                    read.onsuccess();
                    tx.oncomplete();
                  });
                  return read;
                },
                put(){writes++;}
              })
            };
            return tx;
          }
        };
        request.onsuccess();
      });
      return request;
    }
  };
  const result=await archive.store(null,factory);
  assert.deepEqual(result,reports);
  assert.equal(writes,0);
});

test("date filtering includes both start and end boundary dates in local time",()=>{
  const entries=[
    archive.snapshot("Before",[],"b",new Date(2026,11,9,23,59,59,999).getTime()),
    archive.snapshot("StartEdge",[],"s",new Date(2026,11,10,0,0,0,0).getTime()),
    archive.snapshot("Middle",[],"m",new Date(2026,11,11,12,0,0,0).getTime()),
    archive.snapshot("EndEdge",[],"e",new Date(2026,11,12,23,59,59,999).getTime()),
    archive.snapshot("After",[],"a",new Date(2026,11,13,0,0,0,0).getTime())
  ];
  assert.deepEqual(
    archive.filterByDate(entries,"2026-12-10","2026-12-12").map(item=>item.name),
    ["StartEdge","Middle","EndEdge"]
  );
  assert.deepEqual(
    archive.filterByDate(entries,"2026-12-11","2026-12-11").map(item=>item.name),
    ["Middle"]
  );
  assert.equal(entries.length,5);
});

test("date filtering supports start-only, end-only, empty results, and clearing",()=>{
  const entries=[
    archive.snapshot("Day1",[],"1",new Date(2026,0,1,8,30,0,0).getTime()),
    archive.snapshot("Day2",[],"2",new Date(2026,0,5,18,0,0,0).getTime()),
    archive.snapshot("Day3",[],"3",new Date(2026,0,10,22,15,0,0).getTime())
  ];
  assert.deepEqual(
    archive.filterByDate(entries,"2026-01-05","").map(item=>item.name),
    ["Day2","Day3"]
  );
  assert.deepEqual(
    archive.filterByDate(entries,"","2026-01-05").map(item=>item.name),
    ["Day1","Day2"]
  );
  assert.deepEqual(
    archive.filterByDate(entries,"2026-02-01","2026-02-10"),
    []
  );
  assert.deepEqual(
    archive.filterByDate(entries,"","").map(item=>item.name),
    ["Day1","Day2","Day3"]
  );
});

test("date filtering rejects invalid ranges where start is later than end",()=>{
  const entries=[archive.snapshot("Only",[],"1",new Date(2026,5,10,12,0,0,0).getTime())];
  assert.throws(
    ()=>archive.filterByDate(entries,"2026-06-15","2026-06-10"),
    /Start date cannot be later than end date\./
  );
  assert.equal(entries.length,1);
});

test("date filtering combines with search and clears via Clear Dates without losing records",async()=>{
  const fs=require("node:fs");
  const vm=require("node:vm");
  const path=require("node:path");
  const saved=[
    archive.snapshot("Orders v1",[sample],"1",new Date(2026,11,10,9,0,0,0).getTime()),
    archive.snapshot("Orders v2",[sample],"2",new Date(2026,11,15,15,0,0,0).getTime()),
    archive.snapshot("Cart v1",[],"3",new Date(2026,11,15,20,0,0,0).getTime())
  ];
  const elements=new Map();
  const makeEl=(tag="div")=>({
    tag,value:"",textContent:"",hidden:false,disabled:false,className:"",open:false,children:[],
    replaceChildren(){ this.children=[]; },
    append(...nodes){ this.children.push(...nodes); },
    scrollIntoView(){}
  });
  for (const id of [
    "savedList","historyDelta","historyStatus","findHistory","riskHistory",
    "sortHistory","historyStart","historyEnd","clearHistoryDates","keepReport",
    "reportName","saveNote","refreshHistory","wipeHistory"
  ]) elements.set(id,makeEl(id));
  elements.get("sortHistory").value="newest";
  const ctx=vm.createContext({
    archive,
    el:id=>elements.get(id),
    document:{getElementById:id=>elements.get(id),createElement:tag=>makeEl(tag)},
    window:{addEventListener(){}},
    location:{hash:"#history"},
    profileKey:async()=>"entries",
    globalThis:{indexedDB:null},
    report:[],
    crypto:{getRandomValues:arr=>arr},
    confirm:()=>false
  });
  ctx.archive={...archive,store:async()=>saved};
  vm.runInContext(fs.readFileSync(path.join(__dirname,"history-ui.js"),"utf8"),ctx);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(elements.get("savedList").children.length,3);
  assert.deepEqual(
    elements.get("savedList").children.map(card=>card.children[0].textContent),
    ["Cart v1","Orders v2","Orders v1"]
  );

  elements.get("sortHistory").value="oldest";
  elements.get("sortHistory").onchange();
  assert.deepEqual(
    elements.get("savedList").children.map(card=>card.children[0].textContent),
    ["Orders v1","Orders v2","Cart v1"]
  );

  elements.get("sortHistory").value="newest";
  elements.get("historyStart").value="2026-12-15";
  elements.get("historyEnd").value="2026-12-15";
  elements.get("findHistory").value="orders";
  elements.get("historyStart").onchange();
  assert.equal(elements.get("savedList").children.length,1);
  assert.match(elements.get("historyStatus").textContent,/^1 of 3 saves/);

  elements.get("historyStart").value="2026-12-20";
  elements.get("historyEnd").value="2026-12-15";
  elements.get("historyStart").onchange();
  assert.equal(elements.get("savedList").children.length,0);
  assert.match(elements.get("historyStatus").textContent,/Start date cannot be later than end date\./);

  elements.get("findHistory").value="";
  elements.get("clearHistoryDates").onclick();
  assert.equal(elements.get("historyStart").value,"");
  assert.equal(elements.get("historyEnd").value,"");
  assert.equal(elements.get("savedList").children.length,3);
  assert.equal(saved.length,3);
});

test("history sorting supports newest first, oldest first, equal timestamps, and empty history",()=>{
  const entries=[
    archive.snapshot("Middle",[],"2",2000),
    archive.snapshot("Oldest",[],"1",1000),
    archive.snapshot("Newest",[],"3",3000)
  ];
  const before=entries.map(item=>item.id);
  assert.deepEqual(
    archive.sortByTime(entries,"newest").map(item=>item.name),
    ["Newest","Middle","Oldest"]
  );
  assert.deepEqual(
    archive.sortByTime(entries,"oldest").map(item=>item.name),
    ["Oldest","Middle","Newest"]
  );
  assert.deepEqual(
    archive.sortByTime(entries).map(item=>item.name),
    ["Newest","Middle","Oldest"]
  );
  assert.deepEqual(entries.map(item=>item.id),before);

  const tied=[
    archive.snapshot("First",[],"a",5000),
    archive.snapshot("Second",[],"b",5000),
    archive.snapshot("Third",[],"c",5000)
  ];
  assert.deepEqual(archive.sortByTime(tied,"newest").map(item=>item.name),["First","Second","Third"]);
  assert.deepEqual(archive.sortByTime(tied,"oldest").map(item=>item.name),["First","Second","Third"]);
  assert.deepEqual(archive.sortByTime([],"newest"),[]);
  assert.deepEqual(archive.sortByTime([],"oldest"),[]);
});

test("history sorting combines with date and search filters without mutating records",()=>{
  const entries=[
    archive.snapshot("Orders A",[sample],"1",new Date(2026,11,10,9,0,0,0).getTime()),
    archive.snapshot("Orders B",[sample],"2",new Date(2026,11,12,15,0,0,0).getTime()),
    archive.snapshot("Cart C",[],"3",new Date(2026,11,12,20,0,0,0).getTime()),
    archive.snapshot("Orders D",[sample],"4",new Date(2026,11,14,11,0,0,0).getTime())
  ];
  const dated=archive.filterByDate(entries,"2026-12-10","2026-12-12");
  const filtered=archive.search(dated,"orders","breaks");
  assert.deepEqual(
    archive.sortByTime(filtered,"newest").map(item=>item.name),
    ["Orders B","Orders A"]
  );
  assert.deepEqual(
    archive.sortByTime(filtered,"oldest").map(item=>item.name),
    ["Orders A","Orders B"]
  );
  assert.equal(entries.length,4);
});
