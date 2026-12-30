const test = require("node:test");
const assert = require("node:assert/strict");
const tools = require("./tools/response_policy");
const c = require("./core");
const registry = require("./registry");
registry.register(tools);

test("security-header-review: recognize nosniff", () => {
  const input = {
    "headers": {
      "X-Content-Type-Options": "nosniff"
    }
  };
  const result = registry.execute("security-header-review", input);
  assert.deepEqual(
    c.get(result, "/checks/0/status").value,
    "Present"
  );
  assert.deepEqual(
    c.get(result, "/missing").value,
    4
  );
});

test("security-header-review: invalid HSTS", () => {
  const input = {
    "headers": {
      "strict-transport-security": "max-age=0"
    }
  };
  const result = registry.execute("security-header-review", input);
  assert.deepEqual(
    c.get(result, "/review").value,
    1
  );
});

test("security-header-review: bad header type", () => {
  const input = {
    "headers": {
      "x-content-type-options": 3
    }
  };
  assert.throws(
    () => registry.execute("security-header-review", input),
    new RegExp("text", "i")
  );
});

test("cache-policy: private cache leak advisory", () => {
  const input = {
    "cacheControl": "public, max-age=600",
    "privateResponse": true
  };
  const result = registry.execute("cache-policy", input);
  assert.deepEqual(
    c.get(result, "/findings").value,
    [
      "Private response permits public caching",
      "Review whether private data requires no-store"
    ]
  );
});

test("cache-policy: duplicate and duration", () => {
  const input = {
    "cacheControl": "max-age=foo, max-age=60"
  };
  const result = registry.execute("cache-policy", input);
  assert.deepEqual(
    c.get(result, "/findings").value,
    [
      "Invalid duration: max-age",
      "Duplicate directive: max-age"
    ]
  );
});

test("cache-policy: no store", () => {
  const input = {
    "cacheControl": "private, no-store",
    "privateResponse": true
  };
  const result = registry.execute("cache-policy", input);
  assert.deepEqual(
    c.get(result, "/findings").value,
    []
  );
});

test("response-metadata: invalid JSON", () => {
  const input = {
    "status": 200,
    "contentType": "application/json",
    "body": "oops"
  };
  const result = registry.execute("response-metadata", input);
  assert.deepEqual(
    c.get(result, "/jsonValid").value,
    false
  );
  assert.deepEqual(
    c.get(result, "/issues").value,
    [
      "Body is not valid JSON"
    ]
  );
});

test("response-metadata: utf8 bytes", () => {
  const input = {
    "status": 200,
    "body": "\u00e9",
    "contentLength": 2
  };
  const result = registry.execute("response-metadata", input);
  assert.deepEqual(
    c.get(result, "/bytes").value,
    2
  );
  assert.deepEqual(
    c.get(result, "/issues").value,
    []
  );
});

test("response-metadata: bad status", () => {
  const input = {
    "status": 99
  };
  assert.throws(
    () => registry.execute("response-metadata", input),
    new RegExp("range", "i")
  );
});

test("security-header-review: example is deterministic and non-mutating", () => {
  const input = {
    "headers": {
      "content-type": "application/json",
      "x-content-type-options": "nosniff"
    }
  };
  const before = structuredClone(input);
  const first = registry.execute("security-header-review", input);
  const second = registry.execute("security-header-review", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("security-header-review: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("security-header-review", input),
      /must be an object/i
    );
  }
});

test("cache-policy: example is deterministic and non-mutating", () => {
  const input = {
    "cacheControl": "public, max-age=600",
    "privateResponse": true
  };
  const before = structuredClone(input);
  const first = registry.execute("cache-policy", input);
  const second = registry.execute("cache-policy", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("cache-policy: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("cache-policy", input),
      /must be an object/i
    );
  }
});

test("response-metadata: example is deterministic and non-mutating", () => {
  const input = {
    "status": 200,
    "contentType": "application/json",
    "body": "{\"ok\":true}",
    "contentLength": 11
  };
  const before = structuredClone(input);
  const first = registry.execute("response-metadata", input);
  const second = registry.execute("response-metadata", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("response-metadata: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("response-metadata", input),
      /must be an object/i
    );
  }
});
