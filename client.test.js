const test = require("node:test");
const assert = require("node:assert/strict");
const client = require("./client");
const url = "https://example.test/orders?limit=2";

test("rejects local files, relative URLs and credentials", () => {
  for (const value of ["file:///a","/a","https://a:b@example.test"]) {
    assert.throws(() => client.endpoint(value));
  }
  assert.equal(client.endpoint(url+"#fragment"),url);
});

test("keeps HTTP errors visible and omits cookies", async () => {
  const result = await client.send({url}, (target,options) => {
    assert.equal(target,url);
    assert.equal(options.credentials,"omit");
    assert.equal(options.redirect,"error");
    return new Response("missing",{status:404});
  });
  assert.equal(result.status,404);
  assert.equal(result.ok,false);
  assert.equal(result.text,"missing");
  assert.ok(result.ms >= 0);
});

test("header values can include colons", () => {
  assert.equal(client.parseHeaders("X-Time: 11:12").get("x-time"),"11:12");
  for (const raw of ["X: a\nx: b","Cookie: a","wrong"]) assert.throws(()=>client.parseHeaders(raw));
});
test("validates methods and JSON before transport", () => {
  for (const input of [{method:"TRACE"},{method:"GET",body:"1"},{method:"POST",body:"{"}]) {
    assert.throws(()=>client.options(input));
  }
  for (const method of ["POST","PUT","PATCH","DELETE"]) {
    const opts = client.options({method,body:"false"});
    assert.equal(opts.method,method);
    assert.equal(opts.body,"false");
    assert.equal(opts.headers.get("Content-Type"),"application/json");
  }
});

test("bounds bytes and handles empty replies", async () => {
  assert.equal(await client.readBody(new Response(null,{status:204})),"");
  await assert.rejects(client.readBody(new Response("abc"),2),/limit/);
  assert.equal(await client.readBody(new Response("abc"),3),"abc");
});
function slow(target,{signal}) {
  return new Promise((resolve,reject) => signal.addEventListener("abort",()=>reject(signal.reason)));
}
test("cancel stops pending transport", async () => {
  const job = client.start({url},slow);
  job.cancel();
  await assert.rejects(job.promise,/cancelled/);
});
test("timeout stops pending transport", async () => {
  await assert.rejects(client.start({url},slow,5).promise,/timed out/);
});

test("shows only headers exposed by transport", async () => {
  const result = await client.send({url},()=>new Response("ok",{headers:{"X-Trace":"xyz"}}));
  assert.match(client.inspect(result,"headers"),/x-trace: xyz/);
  assert.equal(result.bytes,2);
});
test("formatting preserves the original response", () => {
  const text = '{"x":1}';
  assert.match(client.inspect({text},"pretty"),/\n/);
  assert.equal(client.inspect({text},"raw"),text);
  assert.match(client.inspect({text:"<html>"},"pretty"),/<html>/);
  assert.equal(client.inspect({headers:[]},"headers"),"(no visible headers)");
});

test("comparison rejects non-JSON and keeps exact input", () => {
  for (const text of [""," ","<html>","{"]) assert.throws(()=>client.comparisonText({text}));
  for (const text of ["null","false","0","  [1] "]) assert.equal(client.comparisonText({text}),text);
});
test("two captured orders reveal a changed type", async () => {
  const {compare} = require("./compare");
  const captured = [];
  for (const id of [1,"1"]) {
    const result = await client.send({url},()=>Response.json({id}));
    captured.push(JSON.parse(client.comparisonText(result)));
  }
  assert.deepEqual(compare(...captured),[
    {status:"Type changed",path:'$["id"]',from:"number",to:"string"}
  ]);
});

test("normalizes URLs and rejects unsupported protocols",()=>{
  assert.equal(client.endpoint("HTTP://Example.test/path#part"),"http://example.test/path");
  for(const value of ["ftp://example.test","javascript:alert(1)","https://user@example.test","https://:pass@example.test"]){
    assert.throws(()=>client.endpoint(value));
  }
});

test("rejects malformed and browser-controlled headers",()=>{
  for(const header of ["X-Test","X Test: value","Origin: https://example.test","Referer: https://example.test","Content-Length: 4","Host: example.test"]){
    assert.throws(()=>client.parseHeaders(header));
  }
});

test("preserves explicit content type and supports JSON scalar bodies",()=>{
  const opts=client.options({
    method:"POST",
    headers:"Content-Type: application/custom",
    body:'{"active":true}'
  });
  assert.equal(opts.headers.get("content-type"),"application/custom");
  assert.equal(opts.body,'{"active":true}');
  assert.equal(client.options({method:"POST",body:"null"}).body,"null");
});

test("counts UTF-8 response bytes instead of JavaScript characters",async()=>{
  const result=await client.send({url},()=>new Response("café"));
  assert.equal(result.text,"café");
  assert.equal(result.bytes,new TextEncoder().encode("café").length);
});
