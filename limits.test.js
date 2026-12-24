const test = require("node:test");
const assert = require("node:assert/strict");
const limits = require("./limits");

test("allows the first request", () => {
  const gate = limits();
  assert.equal(gate.acquire(), true);
});

test("blocks another request while one is active", () => {
  const gate = limits();
  assert.equal(gate.acquire(), true);
  assert.equal(gate.acquire(), false);
});

test("allows a request after release", () => {
  const gate = limits();
  gate.acquire();
  gate.release();
  assert.equal(gate.acquire(), true);
});

test("allows up to 12 requests in one window", () => {
  const gate = limits();
  for (let i = 0; i < 12; i++) {
    assert.equal(gate.acquire(), true);
    gate.release();
  }
  assert.equal(gate.acquire(), false);
});

test("resets the request count after 60 seconds", () => {
  let now = 1000;
  const gate = limits(() => now);

  for (let i = 0; i < 12; i++) {
    assert.equal(gate.acquire(), true);
    gate.release();
  }

  assert.equal(gate.acquire(), false);
  now += 60000;
  assert.equal(gate.acquire(), true);
});

test("release clears the active request state", () => {
  const gate = limits();
  gate.acquire();
  gate.release();
  assert.equal(gate.acquire(), true);
});
