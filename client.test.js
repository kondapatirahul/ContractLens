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
