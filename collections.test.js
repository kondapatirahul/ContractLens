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

test("template enforces name, URL and body boundaries",()=>{
  assert.equal(lib.template({...sample,name:"x".repeat(60)}).name.length,60);
  assert.throws(()=>lib.template({...sample,name:"x".repeat(61)}),/60 characters/);
  assert.throws(()=>lib.template({...sample,url:" "}),/endpoint/);
  assert.throws(()=>lib.template({...sample,method:"POST",body:"x".repeat(32001)}),/32000/);
});

test("environment rejects unsafe base URL components",()=>{
  for(const base of [
    "ftp://example.test",
    "https://user:pass@example.test",
    "https://example.test/api?x=1",
    "https://example.test/api#part"
  ]){
    assert.throws(()=>lib.environment("Dev",base,""));
  }
});

test("variable resolution blocks traversal and malformed delimiters",()=>{
  for(const value of [".",".."]){
    const env=lib.environment("Dev",sample.url,"id="+value);
    assert.throws(()=>lib.resolve("{{base}}/{{id}}",env),/Invalid path variable/);
  }
  assert.throws(()=>lib.resolve("{{base}}/{{unknown",envForTest()),/Invalid variable/);
});

function envForTest(){
  return lib.environment("Dev",sample.url,"id=123");
}

test("bundle import rejects empty and oversized request lists",()=>{
  assert.throws(()=>lib.merge([],{format:"contractlens-requests-v1",requests:[]}),/Invalid request bundle/);
  const requests=Array.from({length:101},(_,i)=>({...sample,name:"Request "+i}));
  assert.throws(()=>lib.merge([],{format:"contractlens-requests-v1",requests}),/Invalid request bundle/);
});

test("duplicates saved request preserving supported fields and omitting headers",()=>{
  const original = lib.template({
    group:"Shop",name:"Create Order",method:"POST",
    url:"https://example.test/orders",body:'{"amount":42}',headers:"Authorization: secret"
  });
  const rows = [original];
  const next = lib.duplicate(rows,original);
  assert.equal(next.length,2);
  assert.deepEqual(next[0],{
    group:"Shop",name:"Create Order (Copy)",method:"POST",
    url:"https://example.test/orders",body:'{"amount":42}'
  });
  assert.deepEqual(next[1],original);
  assert.equal(rows.length,1);
  assert.ok(!Object.hasOwn(next[0],"headers"));
});

test("generates unique names across repeated duplications, case collisions, and 60-char limits",()=>{
  const first = lib.duplicate([lib.template(sample)],sample);
  assert.equal(first[0].name,"List (Copy)");
  const second = lib.duplicate(first,sample);
  assert.equal(second[0].name,"List (Copy 2)");
  const third = lib.duplicate(second,first[0]);
  assert.equal(third[0].name,"List (Copy 3)");

  const caseCollision = lib.duplicate(
    [lib.template(sample),lib.template({...sample,name:"list (copy)"})],
    sample
  );
  assert.equal(caseCollision[0].name,"List (Copy 2)");

  const otherGroup = lib.duplicate(
    [lib.template(sample),lib.template({...sample,group:"Other"})],
    {...sample,group:"Other"}
  );
  assert.equal(otherGroup[0].name,"List (Copy)");

  const longItem = lib.template({...sample,name:"x".repeat(60)});
  const longCopy = lib.duplicate([longItem],longItem);
  assert.equal(longCopy[0].name.length,60);
  assert.ok(longCopy[0].name.endsWith(" (Copy)"));
});

test("duplicated request can be edited and deleted independently and respects the 100-request limit",()=>{
  const original = lib.template({...sample,method:"POST",body:'{"v":1}'});
  const afterDup = lib.duplicate([original],original);
  const copy = afterDup[0];
  const edited = lib.put(afterDup,{...copy,body:'{"v":2}'},true);
  assert.equal(edited.find(r=>r.name===original.name).body,'{"v":1}');
  assert.equal(edited.find(r=>r.name===copy.name).body,'{"v":2}');
  const afterDelete = lib.remove(edited,copy);
  assert.equal(afterDelete.length,1);
  assert.equal(afterDelete[0].name,original.name);

  const full = Array.from({length:100},(_,i)=>lib.template({...sample,name:"Req "+i}));
  assert.throws(()=>lib.duplicate(full,full[0]),/Limit of 100 saved requests reached/);
});

test("collections UI duplicates atomically, refreshes list, and surfaces persistence errors",async()=>{
  const fs = require("node:fs");
  const vm = require("node:vm");
  const path = require("node:path");
  let stored = [lib.template({...sample,method:"POST",body:'{"ok":true}'})];
  let failWrites = false;
  const elements = new Map();
  const makeEl = (tag="div") => ({
    tag,value:"",textContent:"",hidden:false,disabled:false,className:"",type:"",children:[],
    replaceChildren(...nodes){ this.children=[...nodes]; },
    append(...nodes){ this.children.push(...nodes); },
    add(option){ this.children.push(option); },
    setAttribute(name,value){ this[name]=value; },
    addEventListener(){},
    focus(){}
  });
  for (const id of [
    "storeRequest","groupName","requestName","method","endpoint","body","headers",
    "groupFilter","requestSearch","savedRequests","shelfNotice","refreshShelf",
    "previewText","envBase","envValues","previewUrl","saveEnv","envName","envList",
    "loadEnv","envNote","deleteEnv","exportShelf","importShelf"
  ]) elements.set(id,makeEl(id));
  const ctx = vm.createContext({
    library:lib,
    archive:{
      async store(update){
        if (update) {
          if (failWrites) throw Error("Storage full.");
          stored = update(stored);
        }
        return stored;
      }
    },
    profileKey:async()=>"guest",
    globalThis:{indexedDB:{}},
    document:{getElementById:id=>elements.get(id),createElement:tag=>makeEl(tag)},
    Option:function(text,value){ this.text=text; this.value=value; },
    el:id=>elements.get(id),
    composer:{oninput(){}},
    invalidate(){},
    pending:false,
    confirm:()=>true,
    downloadJson(){},
    client:{endpoint:x=>x}
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname,"collections-ui.js"),"utf8"),ctx);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(elements.get("savedRequests").children.length,1);

  const dupButton = elements.get("savedRequests").children[0].children.find(c=>c.textContent==="Duplicate");
  assert.ok(dupButton);
  assert.equal(dupButton["aria-label"],"Duplicate Shop / List");

  await dupButton.onclick();
  assert.equal(stored.length,2);
  assert.equal(elements.get("savedRequests").children.length,2);
  assert.equal(elements.get("shelfNotice").textContent,"Duplicated as List (Copy)");

  failWrites = true;
  await dupButton.onclick();
  assert.equal(stored.length,2);
  assert.equal(elements.get("shelfNotice").textContent,"Storage full.");
});
