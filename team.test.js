const test=require("node:test");
const assert=require("node:assert/strict");
function setup(t){
 const db=require("./accounts")(":memory:");
 t.after(()=>db.close());
 const u=Object.fromEntries(["QA","Developer","Lead","Admin","Other"].map(name=>[name,{name,id:name}]));
 for(const role of ["Developer","Lead","Admin"])db.team.set(role,role);
 return {u,...db.team};
}
test("QA to development to review, return, resubmit and close",async t=>{
 const db=require("./accounts")(":memory:");
 t.after(()=>db.close());
 const [qa,dev,lead,admin]=await Promise.all(["tester","coder","reviewer","owner"].map(async name=>({id:name,name})));
 // Create real members so assignment also checks the directory.
 for(const [user,role] of [[qa,"QA"],[dev,"Developer"],[lead,"Lead"],[admin,"Admin"]]){
   Object.assign(user,await db.create(user.name,"local workflow test password"));
   db.team.set(user.id,role);
 }
 const {act,read}=db.team;
 act(qa,{action:"create",owner:"coder",title:"Invalid order",detail:"Missing id",priority:"High"});
 const id=read(dev).tickets[0].id;
 assert.throws(()=>act(admin,{action:"role",id:dev.id,role:"Lead"}));
 assert.throws(()=>act(qa,{action:"approve",id}));
 assert.throws(()=>act(dev,{action:"submit",id,note:"premature"}));
 act(dev,{action:"start",id});
 act(dev,{action:"submit",id,note:"first attempt"});
 act(lead,{action:"return",id,note:"Check types"});
 assert.equal(read(dev).tickets[0].note,"Check types");
 act(dev,{action:"submit",id,note:"types verified"});
 act(lead,{action:"approve",id});
 assert.equal(read(qa).tickets[0].state,"Closed");
 assert.equal(read(admin).events.length,6);
 assert.equal(read(qa).events.length,0);
 act(admin,{action:"role",id:dev.id,role:"Lead"});
 assert.equal(read(dev).role,"Lead");
});
test("role changes require admin and cannot remove own access",t=>{
 const {u,act}=setup(t);
 for(const who of Object.values(u))assert.throws(()=>act(who,{action:"role",id:who.id,role:"Admin"}));
});
test("portal mismatch and public registration privilege checks",async t=>{
 const db=require("./accounts")(":memory:");
 const app=require("./server")(db);
 await new Promise(r=>app.listen(0,"127.0.0.1",r));
 t.after(()=>{app.close();db.close()});
 const origin="http://127.0.0.1:"+app.address().port;
 const send=(route,body,cookie="")=>fetch(origin+"/api/"+route,{method:"POST",headers:{origin,cookie,"Content-Type":"application/json"},body:JSON.stringify(body)});
 const record={name:"tester",password:"test password for portals",portal:"Admin",role:"Admin"};
 const r=await send("register",record);
 assert.equal((await r.json()).user.role,"QA");
 assert.equal((await send("login",record)).status,403);
 assert.equal((await send("team",{})).status,401);
 const cookie=r.headers.get("set-cookie").split(";")[0];
 assert.equal((await send("team",{action:"role",role:"Admin"},cookie)).status,400);
});
