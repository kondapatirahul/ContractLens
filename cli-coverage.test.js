const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

function runCli(...args) {
  return spawnSync(process.execPath, ["cli.js", ...args], {
    cwd: __dirname,
    encoding: "utf8"
  });
}

function fixtures(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "contractlens-cli-"));
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), content);
  }
  return {
    paths: Object.keys(files).map(name => path.join(dir, name)),
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true })
  };
}

test("shows usage error when arguments are missing", () => {
  const result = runCli();
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Usage: node cli.js/);
});

test("returns success for compatible additions", () => {
  const temp = fixtures({
    "before.json": '{"name":"A"}',
    "after.json": '{"name":"A","age":20}'
  });
  try {
    const result = runCli(...temp.paths);
    assert.equal(result.status, 0);
    assert.equal(JSON.parse(result.stdout)[0].status, "Added");
  } finally {
    temp.cleanup();
  }
});

test("returns exit code 1 for breaking changes", () => {
  const temp = fixtures({
    "before.json": '{"name":"A","age":20}',
    "after.json": '{"name":"A"}'
  });
  try {
    const result = runCli(...temp.paths);
    assert.equal(result.status, 1);
    assert.equal(JSON.parse(result.stdout)[0].status, "Removed");
  } finally {
    temp.cleanup();
  }
});

test("reports malformed JSON as an input error", () => {
  const temp = fixtures({
    "before.json": '{"name":',
    "after.json": '{}'
  });
  try {
    const result = runCli(...temp.paths);
    assert.equal(result.status, 2);
    assert.ok(result.stderr.length > 0);
  } finally {
    temp.cleanup();
  }
});

test("accepts BOM-prefixed JSON files", () => {
  const temp = fixtures({
    "before.json": '\uFEFF{"name":"A"}',
    "after.json": '\uFEFF{"name":"A","age":20}'
  });
  try {
    const result = runCli(...temp.paths);
    assert.equal(result.status, 0);
    assert.equal(JSON.parse(result.stdout)[0].status, "Added");
  } finally {
    temp.cleanup();
  }
});
