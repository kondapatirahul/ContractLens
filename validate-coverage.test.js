const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

function runCli(...files) {
  return spawnSync(process.execPath, ["validate.js", ...files], {
    cwd: __dirname,
    encoding: "utf8"
  });
}

function tempFiles(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "contractlens-"));
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), content);
  }
  return {
    paths: Object.keys(files).map(name => path.join(dir, name)),
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true })
  };
}

test("accepts BOM-prefixed schema and response files", () => {
  const temp = tempFiles({
    "schema.json": '\uFEFF{"type":"object"}',
    "response.json": '\uFEFF{"name":"Contract"}'
  });
  try {
    const result = runCli(...temp.paths);
    assert.equal(result.status, 0);
    assert.deepEqual(JSON.parse(result.stdout)[0].issues, []);
  } finally {
    temp.cleanup();
  }
});

test("accepts multiple valid response files", () => {
  const temp = tempFiles({
    "schema.json": '{"type":"object","required":["name"]}',
    "first.json": '{"name":"One"}',
    "second.json": '{"name":"Two"}'
  });
  try {
    const result = runCli(...temp.paths);
    assert.equal(result.status, 0);
    assert.equal(JSON.parse(result.stdout).length, 2);
    assert.ok(JSON.parse(result.stdout).every(row => row.issues.length === 0));
  } finally {
    temp.cleanup();
  }
});

test("reports malformed response JSON as an input error", () => {
  const temp = tempFiles({
    "schema.json": '{"type":"object"}',
    "broken.json": '{"name":'
  });
  try {
    const result = runCli(...temp.paths);
    assert.equal(result.status, 2);
    assert.match(result.stderr, /Invalid JSON in/);
  } finally {
    temp.cleanup();
  }
});

test("rejects schemas containing unsupported keywords", () => {
  const temp = tempFiles({
    "schema.json": '{"type":"object","unknownRule":true}',
    "response.json": '{}'
  });
  try {
    const result = runCli(...temp.paths);
    assert.equal(result.status, 2);
    assert.match(result.stderr, /Invalid or unsupported rule/);
  } finally {
    temp.cleanup();
  }
});

test("reports malformed schema JSON as an input error",()=>{
  const temp=tempFiles({
    "schema.json":'{"type":',
    "response.json":'{}'
  });
  try{
    const result=runCli(...temp.paths);
    assert.equal(result.status,2);
    assert.match(result.stderr,/Invalid JSON in/);
  }finally{
    temp.cleanup();
  }
});

test("rejects non-object schema roots",()=>{
  const temp=tempFiles({
    "schema.json":'[]',
    "response.json":'{}'
  });
  try{
    const result=runCli(...temp.paths);
    assert.equal(result.status,2);
    assert.match(result.stderr,/Expected a schema object/);
  }finally{
    temp.cleanup();
  }
});

test("continues batch validation after a response violates the schema",()=>{
  const temp=tempFiles({
    "schema.json":'{"type":"object","required":["name"]}',
    "first.json":'{"name":"Valid"}',
    "second.json":'{"other":"Invalid"}',
    "third.json":'{"name":"Also valid"}'
  });
  try{
    const result=runCli(...temp.paths);
    const rows=JSON.parse(result.stdout);
    assert.equal(result.status,1);
    assert.equal(rows.length,3);
    assert.equal(rows[0].issues.length,0);
    assert.equal(rows[1].issues[0].keyword,"required");
    assert.equal(rows[2].issues.length,0);
  }finally{
    temp.cleanup();
  }
});

test("reports missing schema files as input errors",()=>{
  const temp=tempFiles({"response.json":'{}'});
  try{
    const result=runCli(
      path.join(os.tmpdir(),"contractlens-missing-schema.json"),
      temp.paths[0]
    );
    assert.equal(result.status,2);
    assert.match(result.stderr,/ENOENT|no such file/i);
  }finally{
    temp.cleanup();
  }
});
