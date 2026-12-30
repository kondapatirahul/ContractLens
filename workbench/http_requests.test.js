const test = require("node:test");
const assert = require("node:assert/strict");
const tools = require("./tools/http_requests");
const c = require("./core");
const registry = require("./registry");
registry.register(tools);

test("request-lint: missing type and invalid GET body", () => {
  const input = {
    "method": "GET",
    "url": "https://example.test/a#x",
    "body": {}
  };
  const result = registry.execute("request-lint", input);
  assert.deepEqual(
    c.get(result, "/valid").value,
    false
  );
  assert.deepEqual(
    c.get(result, "/issues").value,
    [
      "URL fragment is not sent to the server",
      "GET or HEAD body requires review",
      "JSON body is missing Content-Type"
    ]
  );
});

test("request-lint: valid post", () => {
  const input = {
    "method": "POST",
    "url": "https://example.test/a",
    "headers": {
      "Content-Type": "application/json"
    },
    "body": {
      "n": 1
    }
  };
  const result = registry.execute("request-lint", input);
  assert.deepEqual(
    c.get(result, "/valid").value,
    true
  );
});

test("request-lint: invalid URL", () => {
  const input = {
    "method": "GET",
    "url": "relative"
  };
  assert.throws(
    () => registry.execute("request-lint", input),
    new RegExp("invalid absolute", "i")
  );
});

test("header-audit: case insensitive duplicate", () => {
  const input = {
    "headers": [
      {
        "name": "X-Test",
        "value": "a"
      },
      {
        "name": "x-test",
        "value": "b"
      }
    ]
  };
  const result = registry.execute("header-audit", input);
  assert.deepEqual(
    c.get(result, "/findings/0/issue").value,
    "Duplicate name"
  );
  assert.deepEqual(
    c.get(result, "/valid").value,
    false
  );
});

test("header-audit: injection characters", () => {
  const input = {
    "headers": [
      {
        "name": "X-Header",
        "value": "a\r\nb"
      }
    ]
  };
  const result = registry.execute("header-audit", input);
  assert.deepEqual(
    c.get(result, "/findings/0/issue").value,
    "Control character in value"
  );
});

test("header-audit: valid accept", () => {
  const input = {
    "headers": [
      {
        "name": "Accept",
        "value": "application/json"
      }
    ]
  };
  const result = registry.execute("header-audit", input);
  assert.deepEqual(
    c.get(result, "/valid").value,
    true
  );
});

test("query-shape: decode repeated name", () => {
  const input = {
    "url": "https://example.test/a?%69d=1&id=2&empty="
  };
  const result = registry.execute("query-shape", input);
  assert.deepEqual(
    c.get(result, "/total").value,
    3
  );
  assert.deepEqual(
    c.get(result, "/repeated").value,
    [
      "id"
    ]
  );
  assert.deepEqual(
    c.get(result, "/empty").value,
    [
      "empty"
    ]
  );
});

test("query-shape: no query", () => {
  const input = {
    "url": "https://example.test/a"
  };
  const result = registry.execute("query-shape", input);
  assert.deepEqual(
    c.get(result, "/parameters").value,
    []
  );
  assert.deepEqual(
    c.get(result, "/total").value,
    0
  );
});

test("query-shape: credentials rejected", () => {
  const input = {
    "url": "https://user:pass@example.test/a"
  };
  assert.throws(
    () => registry.execute("query-shape", input),
    new RegExp("credentials", "i")
  );
});

test("request-lint: example is deterministic and non-mutating", () => {
  const input = {
    "method": "POST",
    "url": "https://example.test/orders",
    "headers": {
      "content-type": "application/json"
    },
    "body": {
      "id": 1
    }
  };
  const before = structuredClone(input);
  const first = registry.execute("request-lint", input);
  const second = registry.execute("request-lint", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("request-lint: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("request-lint", input),
      /must be an object/i
    );
  }
});

test("header-audit: example is deterministic and non-mutating", () => {
  const input = {
    "headers": [
      {
        "name": "Accept",
        "value": "application/json"
      },
      {
        "name": "accept",
        "value": "*/*"
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("header-audit", input);
  const second = registry.execute("header-audit", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("header-audit: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("header-audit", input),
      /must be an object/i
    );
  }
});

test("query-shape: example is deterministic and non-mutating", () => {
  const input = {
    "url": "https://example.test/items?id=1&id=2&search="
  };
  const before = structuredClone(input);
  const first = registry.execute("query-shape", input);
  const second = registry.execute("query-shape", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("query-shape: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("query-shape", input),
      /must be an object/i
    );
  }
});
