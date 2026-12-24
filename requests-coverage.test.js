const test = require("node:test");
const assert = require("node:assert/strict");
const client = require("./client");

test("defaults to GET when no method is supplied", () => {
  const result = client.options({});
  assert.equal(result.method, "GET");
  assert.equal(result.body, undefined);
});

test("rejects browser-controlled headers", () => {
  for (const name of ["Host", "Origin", "Referer", "Content-Length"]) {
    assert.throws(
      () => client.parseHeaders(`${name}: blocked`),
      /Browser-controlled header/
    );
  }
});

test("rejects duplicate headers regardless of case", () => {
  assert.throws(
    () => client.parseHeaders("X-Trace: first\nx-trace: second"),
    /unique header/
  );
});

test("counts response bytes using UTF-8 encoding", async () => {
  const result = await client.send(
    { url: "https://example.test/data" },
    () => new Response("Hello ??")
  );
  assert.equal(result.bytes, Buffer.byteLength("Hello ??", "utf8"));
});

test("returns an empty response for empty content", () => {
  assert.equal(client.inspect({ text: "" }, "pretty"), "(empty response)");
});

test("preserves raw text when JSON formatting fails", () => {
  const result = client.inspect({ text: "not-json" }, "pretty");
  assert.match(result, /Cannot format JSON/);
  assert.match(result, /not-json/);
});
