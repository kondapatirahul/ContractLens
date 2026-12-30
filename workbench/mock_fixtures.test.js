const test = require("node:test");
const assert = require("node:assert/strict");
const tools = require("./tools/mock_fixtures");
const c = require("./core");
const registry = require("./registry");
registry.register(tools);

test("fixture-match: case insensitive method", () => {
  const input = {
    "request": {
      "method": "get",
      "path": "/a"
    },
    "fixtures": [
      {
        "id": "a",
        "method": "GET",
        "path": "/a",
        "status": 200
      }
    ]
  };
  const result = registry.execute("fixture-match", input);
  assert.deepEqual(
    c.get(result, "/state").value,
    "matched"
  );
});

test("fixture-match: ambiguous routes", () => {
  const input = {
    "request": {
      "method": "GET",
      "path": "/a"
    },
    "fixtures": [
      {
        "id": "a",
        "method": "GET",
        "path": "/a",
        "status": 200
      },
      {
        "id": "b",
        "method": "GET",
        "path": "/a",
        "status": 500
      }
    ]
  };
  const result = registry.execute("fixture-match", input);
  assert.deepEqual(
    c.get(result, "/state").value,
    "ambiguous"
  );
});

test("fixture-match: absolute URI rejected", () => {
  const input = {
    "request": {
      "method": "GET",
      "path": "https://example.com"
    },
    "fixtures": []
  };
  assert.throws(
    () => registry.execute("fixture-match", input),
    new RegExp("relative", "i")
  );
});

test("fixture-body-review: HEAD cannot carry body", () => {
  const input = {
    "fixtures": [
      {
        "id": "a",
        "method": "HEAD",
        "status": 200,
        "body": false
      }
    ]
  };
  const result = registry.execute("fixture-body-review", input);
  assert.deepEqual(
    c.get(result, "/violations").value,
    [
      "a"
    ]
  );
});

test("fixture-body-review: null empty body", () => {
  const input = {
    "fixtures": [
      {
        "id": "a",
        "status": 204,
        "body": null
      }
    ]
  };
  const result = registry.execute("fixture-body-review", input);
  assert.deepEqual(
    c.get(result, "/violations").value,
    []
  );
});

test("fixture-body-review: invalid status", () => {
  const input = {
    "fixtures": [
      {
        "id": "a",
        "status": 600
      }
    ]
  };
  assert.throws(
    () => registry.execute("fixture-body-review", input),
    new RegExp("range", "i")
  );
});

test("fixture-coverage: missing variant", () => {
  const input = {
    "required": [
      {
        "route": "a",
        "statuses": [
          200,
          404
        ]
      }
    ],
    "fixtures": [
      {
        "route": "a",
        "status": 200
      }
    ]
  };
  const result = registry.execute("fixture-coverage", input);
  assert.deepEqual(
    c.get(result, "/missing").value,
    1
  );
  assert.deepEqual(
    c.get(result, "/rows/0/missing").value,
    [
      404
    ]
  );
});

test("fixture-coverage: extra variant", () => {
  const input = {
    "required": [
      {
        "route": "a",
        "statuses": [
          200
        ]
      }
    ],
    "fixtures": [
      {
        "route": "a",
        "status": 201
      },
      {
        "route": "b",
        "status": 200
      }
    ]
  };
  const result = registry.execute("fixture-coverage", input);
  assert.deepEqual(
    c.get(result, "/rows/0/extra").value,
    [
      201
    ]
  );
  assert.deepEqual(
    c.get(result, "/unrequested").value,
    [
      "b"
    ]
  );
});

test("fixture-coverage: empty matrix", () => {
  const input = {
    "required": [],
    "fixtures": []
  };
  const result = registry.execute("fixture-coverage", input);
  assert.deepEqual(
    c.get(result, "/missing").value,
    0
  );
  assert.deepEqual(
    c.get(result, "/rows").value,
    []
  );
});

test("fixture-match: requires request", () => {
  const input = {
    "fixtures": [
      {
        "id": "orders",
        "method": "GET",
        "path": "/orders",
        "status": 200
      }
    ]
  };
  assert.throws(
    () => registry.execute("fixture-match", input),
    /missing request/i
  );
});

test("fixture-match: requires fixtures", () => {
  const input = {
    "request": {
      "method": "GET",
      "path": "/orders"
    }
  };
  assert.throws(
    () => registry.execute("fixture-match", input),
    /missing fixtures/i
  );
});

test("fixture-match: example is deterministic and non-mutating", () => {
  const input = {
    "request": {
      "method": "GET",
      "path": "/orders"
    },
    "fixtures": [
      {
        "id": "orders",
        "method": "GET",
        "path": "/orders",
        "status": 200
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("fixture-match", input);
  const second = registry.execute("fixture-match", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("fixture-match: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("fixture-match", input),
      /must be an object/i
    );
  }
});

test("fixture-body-review: requires fixtures", () => {
  const input = {};
  assert.throws(
    () => registry.execute("fixture-body-review", input),
    /missing fixtures/i
  );
});

test("fixture-body-review: example is deterministic and non-mutating", () => {
  const input = {
    "fixtures": [
      {
        "id": "delete",
        "status": 204,
        "body": {
          "ok": true
        }
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("fixture-body-review", input);
  const second = registry.execute("fixture-body-review", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("fixture-body-review: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("fixture-body-review", input),
      /must be an object/i
    );
  }
});

test("fixture-coverage: requires required", () => {
  const input = {
    "fixtures": [
      {
        "route": "GET /orders",
        "status": 200
      }
    ]
  };
  assert.throws(
    () => registry.execute("fixture-coverage", input),
    /missing required/i
  );
});

test("fixture-coverage: requires fixtures", () => {
  const input = {
    "required": [
      {
        "route": "GET /orders",
        "statuses": [
          200,
          401
        ]
      }
    ]
  };
  assert.throws(
    () => registry.execute("fixture-coverage", input),
    /missing fixtures/i
  );
});

test("fixture-coverage: example is deterministic and non-mutating", () => {
  const input = {
    "required": [
      {
        "route": "GET /orders",
        "statuses": [
          200,
          401
        ]
      }
    ],
    "fixtures": [
      {
        "route": "GET /orders",
        "status": 200
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("fixture-coverage", input);
  const second = registry.execute("fixture-coverage", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("fixture-coverage: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("fixture-coverage", input),
      /must be an object/i
    );
  }
});
