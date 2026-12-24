const test = require("node:test");
const assert = require("node:assert/strict");
async function setup(t) {
  const db = require("./accounts")(":memory:");
  const app = require("./server")(db);
  await new Promise(resolve=>app.listen(0,"127.0.0.1",resolve));
  t.after(()=>{app.close();db.close();});
  const origin = "http://127.0.0.1:"+app.address().port;
  const post = (route,data,cookie="",source=origin)=>fetch(origin+"/api/"+route,{
    method:"POST",headers:{origin:source,cookie,"Content-Type":"application/json"},body:JSON.stringify(data)
  });
  const get = (route,cookie="")=>fetch(origin+route,{headers:{cookie}});
  return {get,post};
}
test("private files and foreign writes are blocked",async t=>{
  const {get,post} = await setup(t);
  assert.equal((await get("/")).status,200);
  for (const file of ["/.contractlens/users.sqlite","/server.js","/package.json"]) {
    assert.equal((await get(file)).status,404);
  }
  assert.equal((await post("register",{},"","https://example.org")).status,403);
  assert.equal((await post("login",{x:"a".repeat(4100)})).status,400);
});
test("register, sign out and sign back in",async t=>{
  const {get,post} = await setup(t);
  const data={name:"tester",password:"example password for tests"};
  const response=await post("register",data);
  const cookie=response.headers.get("set-cookie").split(";")[0];
  assert.equal((await (await get("/api/me",cookie)).json()).user.name,"tester");
  await post("logout",{},cookie);
  assert.equal((await (await get("/api/me",cookie)).json()).user,null);
  assert.equal((await post("login",data)).status,200);
});

test("all referenced browser scripts are served",async t=>{
  const {get}=await setup(t);
  const page=await (await get("/")).text();
  const scripts=[...page.matchAll(/<script src="([^"]+)"/g)].map(match=>match[1]);
  assert.ok(scripts.includes("account-ui.js"));
  for (const script of scripts) {
    const response=await get("/"+script);
    assert.equal(response.status,200);
    assert.match(response.headers.get("content-type"),/javascript/);
    new (require("node:vm").Script)(await response.text());
  }
});
