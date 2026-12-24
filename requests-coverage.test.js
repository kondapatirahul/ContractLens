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

test("reads response bodies split across UTF-8 character boundaries",async()=>{
  const bytes=new TextEncoder().encode("A??B");
  const stream=new ReadableStream({
    start(controller){
      controller.enqueue(bytes.slice(0,3));
      controller.enqueue(bytes.slice(3));
      controller.close();
    }
  });
  assert.equal(await client.readBody(new Response(stream)),"A??B");
});

test("cancels response streams that exceed the byte limit",async()=>{
  let cancelled=false;
  const stream=new ReadableStream({
    pull(controller){
      controller.enqueue(new Uint8Array(4));
    },
    cancel(){
      cancelled=true;
    }
  });
  await assert.rejects(client.readBody(new Response(stream),3),/byte limit/);
  assert.equal(cancelled,true);
});

test("preserves HTTP request options when sending a JSON body",async()=>{
  await client.send({
    url:"https://example.test/data",
    method:"POST",
    headers:"X-Trace: request-1",
    body:'{"active":true}'
  },(target,options)=>{
    assert.equal(options.method,"POST");
    assert.equal(options.headers.get("x-trace"),"request-1");
    assert.equal(options.headers.get("content-type"),"application/json");
    assert.equal(options.body,'{"active":true}');
    assert.equal(options.cache,"no-store");
    assert.equal(options.referrerPolicy,"no-referrer");
    return Response.json({saved:true});
  });
});

test("rejects empty and whitespace-only comparison responses",()=>{
  for(const text of [""," ","  \n  "]){
    assert.throws(
      ()=>client.comparisonText({text}),
      /The response is empty/
    );
  }
});

