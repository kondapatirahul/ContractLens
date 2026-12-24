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
