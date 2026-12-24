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

test("password change invalidates both sessions",async t=>{
  const {get,post}=await setup(t);
  const data={name:"owner",password:"original sample passphrase"};
  const next="replacement sample passphrase";
  const login=async route=>(await post(route,data)).headers.get("set-cookie").split(";")[0];
  const first=await login("register");
  const other=await login("login");
  const change={current:data.password,next};
  assert.equal((await post("password",change)).status,401);
  assert.equal((await post("password",{current:next,next},first)).status,400);
  assert.equal((await post("password",change,first)).status,200);
  for (const key of [first,other]) assert.equal((await (await get("/api/me",key)).json()).user,null);
  assert.equal((await post("login",data)).status,401);
  assert.equal((await post("login",{...data,password:next})).status,200);
});

test("sets security headers on API responses",async t=>{
  const {get}=await setup(t);
  const response=await get("/api/me");
  assert.equal(response.headers.get("cache-control"),"no-store");
  assert.equal(response.headers.get("x-content-type-options"),"nosniff");
  assert.match(response.headers.get("content-security-policy"),/default-src 'self'/);
});

test("returns an empty session for anonymous visitors",async t=>{
  const {get}=await setup(t);
  const response=await get("/api/me");
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{user:null});
});

test("returns JSON 404 for unknown routes",async t=>{
  const {get}=await setup(t);
  const response=await get("/api/not-a-route");
  assert.equal(response.status,404);
  assert.deepEqual(await response.json(),{error:"Unknown route."});
});

test("rejects non-JSON and non-object request bodies",async t=>{
  const {get,post}=await setup(t);
  const origin="http://127.0.0.1:"+ (await get("/")).url.split(":").pop().split("/")[0];
  const wrongType=await fetch(origin+"/api/login",{
    method:"POST",
    headers:{origin,"Content-Type":"text/plain"},
    body:"hello"
  });
  assert.equal(wrongType.status,400);
  const array=await post("login",[]);
  assert.equal(array.status,400);
});

test("serves allowed CSS and JavaScript assets with correct content types",async t=>{
  const {get}=await setup(t);
  const css=await get("/style.css");
  const js=await get("/reports.js");
  assert.equal(css.status,200);
  assert.match(css.headers.get("content-type"),/text\/css/);
  assert.equal(js.status,200);
  assert.match(js.headers.get("content-type"),/javascript/);
});

test("rejects POST requests without an origin header",async t=>{
  const {get}=await setup(t);
  const origin=(await get("/")).url.replace(/\/$/,"");
  const response=await fetch(origin+"/api/login",{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({name:"tester",password:"valid test password"})
  });
  assert.equal(response.status,403);
  assert.deepEqual(await response.json(),{error:"Local requests only."});
});

test("rejects duplicate account registration",async t=>{
  const {post}=await setup(t);
  const data={name:"duplicate-user",password:"valid test password"};
  assert.equal((await post("register",data)).status,200);
  const response=await post("register",data);
  assert.equal(response.status,400);
  assert.match((await response.json()).error,/unused name/);
});

test("rejects registration with invalid account details",async t=>{
  const {post}=await setup(t);
  const response=await post("register",{name:"",password:"short"});
  assert.equal(response.status,400);
  assert.match((await response.json()).error,/username and password/);
});

test("returns JSON 404 for unsupported HTTP methods",async t=>{
  const {get}=await setup(t);
  const origin=(await get("/")).url.replace(/\/$/,"");
  const response=await fetch(origin+"/api/me",{
    method:"PUT",
    headers:{origin,"Content-Type":"application/json"}
  });
  assert.equal(response.status,404);
  assert.deepEqual(await response.json(),{error:"Unknown route."});
});

