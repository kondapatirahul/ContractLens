const test = require("node:test");
const assert = require("node:assert/strict");
const {spawnSync} = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
test("regression CLI returns distinct outcomes",t=>{
  const dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"contractlens-"));
  const file=path.join(dir,"suite.json");
  t.after(()=>{fs.unlinkSync(file); fs.rmdirSync(dir);});
  function run(data) {
    fs.writeFileSync(file,JSON.stringify(data));
    return spawnSync(process.execPath,[path.join(__dirname,"regress.js"),file],{encoding:"utf8"});
  }
  const sample=require("./examples/regression.json");
  assert.equal(run(sample).status,0);
  const mismatch=run([{...sample[0],status:404}]);
  assert.equal(mismatch.status,1);
  assert.equal(JSON.parse(mismatch.stdout).summary.failed,1);
  assert.equal(run([]).status,2);
});

test("regression CLI reports missing arguments with usage",()=>{
  const result=spawnSync(process.execPath,["regress.js"],{encoding:"utf8"});
  assert.equal(result.status,2);
  assert.match(result.stderr,/Usage: node regress\.js suite\.json/);
});

test("regression CLI rejects malformed JSON safely",t=>{
  const dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"contractlens-"));
  const file=path.join(dir,"invalid.json");
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.writeFileSync(file,'{"name":');
  const result=spawnSync(process.execPath,["regress.js",file],{encoding:"utf8"});
  assert.equal(result.status,2);
  assert.match(result.stderr,/Invalid suite JSON/);
  assert.equal(result.stdout,"");
});

test("regression CLI accepts a UTF-8 BOM suite",t=>{
  const dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"contractlens-"));
  const file=path.join(dir,"bom.json");
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const sample=require("./examples/regression.json");
  fs.writeFileSync(file,"\uFEFF"+JSON.stringify(sample),"utf8");
  const result=spawnSync(process.execPath,["regress.js",file],{encoding:"utf8"});
  assert.equal(result.status,0);
  assert.equal(JSON.parse(result.stdout).summary.failed,0);
});

test("regression CLI reports invalid fixture data without a stack trace",t=>{
  const dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"contractlens-"));
  const file=path.join(dir,"fixture.json");
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.writeFileSync(file,JSON.stringify([
    {name:"Orders",status:200,fixture:{status:200}}
  ]));
  const result=spawnSync(process.execPath,["regress.js",file],{encoding:"utf8"});
  assert.equal(result.status,2);
  assert.match(result.stderr,/nonnegative milliseconds|Missing fixture/);
  assert.ok(!result.stderr.includes("at "));
});

test("regression CLI rejects extra arguments",()=>{
  const result=spawnSync(process.execPath,["regress.js","suite.json","extra.json"],{encoding:"utf8"});
  assert.equal(result.status,2);
  assert.match(result.stderr,/Usage: node regress\.js suite\.json/);
});

test("regression CLI reports a missing suite file",()=>{
  const file=path.join(require("node:os").tmpdir(),"contractlens-missing-suite.json");
  const result=spawnSync(process.execPath,["regress.js",file],{encoding:"utf8"});
  assert.equal(result.status,2);
  assert.match(result.stderr,/ENOENT|no such file/i);
  assert.equal(result.stdout,"");
});

test("regression CLI rejects an empty suite",t=>{
  const dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"contractlens-"));
  const file=path.join(dir,"empty.json");
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.writeFileSync(file,"[]");
  const result=spawnSync(process.execPath,["regress.js",file],{encoding:"utf8"});
  assert.equal(result.status,2);
  assert.match(result.stderr,/1 to 50 cases/);
});

test("regression CLI rejects non-array suite JSON",t=>{
  const dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"contractlens-"));
  const file=path.join(dir,"object.json");
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.writeFileSync(file,'{"name":"Orders"}');
  const result=spawnSync(process.execPath,["regress.js",file],{encoding:"utf8"});
  assert.equal(result.status,2);
  assert.match(result.stderr,/1 to 50 cases/);
  assert.equal(result.stdout,"");
});
