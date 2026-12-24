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
