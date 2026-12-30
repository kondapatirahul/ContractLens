const test = require("node:test");
const assert = require("node:assert/strict");
const tools = require("./tools/api_inventory");
const c = require("./core");
const registry = require("./registry");
registry.register(tools);

test("openapi-inventory: method and status inventory", () => {
  const input = {
    "document": {
      "paths": {
        "/a": {
          "get": {
            "responses": {
              "400": {},
              "200": {}
            }
          },
          "parameters": []
        },
        "/b": {
          "post": {
            "operationId": "create"
          }
        }
      }
    }
  };
  const result = registry.execute("openapi-inventory", input);
  assert.deepEqual(
    c.get(result, "/total").value,
    2
  );
  assert.deepEqual(
    c.get(result, "/operations/0/statuses").value,
    [
      "200",
      "400"
    ]
  );
  assert.deepEqual(
    c.get(result, "/missingOperationId").value,
    1
  );
});

test("openapi-inventory: missing paths", () => {
  const input = {
    "document": {}
  };
  assert.throws(
    () => registry.execute("openapi-inventory", input),
    new RegExp("paths", "i")
  );
});

test("openapi-inventory: invalid path", () => {
  const input = {
    "document": {
      "paths": {
        "bad": {}
      }
    }
  };
  assert.throws(
    () => registry.execute("openapi-inventory", input),
    new RegExp("slash", "i")
  );
});

test("endpoint-duplicates: parameter normalization", () => {
  const input = {
    "endpoints": [
      {
        "method": "GET",
        "path": "/a/{id}"
      },
      {
        "method": "get",
        "path": "/a/{name}"
      },
      {
        "method": "POST",
        "path": "/a/{id}"
      }
    ]
  };
  const result = registry.execute("endpoint-duplicates", input);
  assert.deepEqual(
    c.get(result, "/unique").value,
    2
  );
  assert.deepEqual(
    c.get(result, "/duplicates/0/indices").value,
    [
      0,
      1
    ]
  );
});

test("endpoint-duplicates: path query rejected", () => {
  const input = {
    "endpoints": [
      {
        "method": "GET",
        "path": "/a?q=x"
      }
    ]
  };
  assert.throws(
    () => registry.execute("endpoint-duplicates", input),
    new RegExp("path template", "i")
  );
});

test("endpoint-duplicates: empty catalog", () => {
  const input = {
    "endpoints": []
  };
  const result = registry.execute("endpoint-duplicates", input);
  assert.deepEqual(
    c.get(result, "/unique").value,
    0
  );
  assert.deepEqual(
    c.get(result, "/duplicates").value,
    []
  );
});

test("operation-coverage: missing scenarios", () => {
  const input = {
    "endpoints": [
      "a",
      "b"
    ],
    "tests": [
      {
        "endpoint": "a",
        "status": 200
      },
      {
        "endpoint": "a",
        "status": 400
      },
      {
        "endpoint": "c",
        "status": 200
      }
    ]
  };
  const result = registry.execute("operation-coverage", input);
  assert.deepEqual(
    c.get(result, "/covered").value,
    1
  );
  assert.deepEqual(
    c.get(result, "/complete").value,
    1
  );
  assert.deepEqual(
    c.get(result, "/coverage").value,
    50
  );
  assert.deepEqual(
    c.get(result, "/unknownTests").value,
    1
  );
});

test("operation-coverage: duplicate endpoint", () => {
  const input = {
    "endpoints": [
      "a",
      "a"
    ],
    "tests": []
  };
  assert.throws(
    () => registry.execute("operation-coverage", input),
    new RegExp("unique", "i")
  );
});

test("operation-coverage: missing status", () => {
  const input = {
    "endpoints": [
      "a"
    ],
    "tests": [
      {
        "endpoint": "a"
      }
    ]
  };
  assert.throws(
    () => registry.execute("operation-coverage", input),
    new RegExp("range", "i")
  );
});

test("openapi-inventory: example is deterministic and non-mutating", () => {
  const input = {
    "document": {
      "openapi": "3.0.3",
      "paths": {
        "/orders": {
          "get": {
            "operationId": "listOrders",
            "responses": {
              "200": {}
            }
          }
        }
      }
    }
  };
  const before = structuredClone(input);
  const first = registry.execute("openapi-inventory", input);
  const second = registry.execute("openapi-inventory", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("openapi-inventory: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("openapi-inventory", input),
      /must be an object/i
    );
  }
});

test("endpoint-duplicates: example is deterministic and non-mutating", () => {
  const input = {
    "endpoints": [
      {
        "method": "GET",
        "path": "/users/{id}"
      },
      {
        "method": "get",
        "path": "/users/{userId}"
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("endpoint-duplicates", input);
  const second = registry.execute("endpoint-duplicates", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("endpoint-duplicates: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("endpoint-duplicates", input),
      /must be an object/i
    );
  }
});

test("operation-coverage: example is deterministic and non-mutating", () => {
  const input = {
    "endpoints": [
      "listOrders",
      "createOrder"
    ],
    "tests": [
      {
        "endpoint": "listOrders",
        "status": 200
      },
      {
        "endpoint": "listOrders",
        "status": 404
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("operation-coverage", input);
  const second = registry.execute("operation-coverage", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("operation-coverage: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("operation-coverage", input),
      /must be an object/i
    );
  }
});
