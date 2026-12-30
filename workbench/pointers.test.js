const test = require("node:test");
const assert = require("node:assert/strict");
const tools = require("./tools/pointers");
const c = require("./core");
const registry = require("./registry");
registry.register(tools);

test("pointer-lookup: null is found", () => {
  const input = {
    "document": {
      "a": null
    },
    "paths": [
      "/a",
      "/b"
    ]
  };
  const result = registry.execute("pointer-lookup", input);
  assert.deepEqual(
    c.get(result, "/found").value,
    1
  );
  assert.deepEqual(
    c.get(result, "/results/0/value").value,
    null
  );
  assert.deepEqual(
    c.get(result, "/missing").value,
    1
  );
});

test("pointer-lookup: escaped keys", () => {
  const input = {
    "document": {
      "a/b": {
        "~x": 1
      }
    },
    "paths": [
      "/a~1b/~0x"
    ]
  };
  const result = registry.execute("pointer-lookup", input);
  assert.deepEqual(
    c.get(result, "/results/0/value").value,
    1
  );
});

test("pointer-lookup: invalid escape", () => {
  const input = {
    "document": {},
    "paths": [
      "/a~2"
    ]
  };
  assert.throws(
    () => registry.execute("pointer-lookup", input),
    new RegExp("escape", "i")
  );
});

test("json-patch: inserts arrays and removes fields", () => {
  const input = {
    "document": {
      "a": [
        1,
        3
      ],
      "x": true
    },
    "operations": [
      {
        "op": "add",
        "path": "/a/1",
        "value": 2
      },
      {
        "op": "remove",
        "path": "/x"
      }
    ]
  };
  const result = registry.execute("json-patch", input);
  assert.deepEqual(
    c.get(result, "/document").value,
    {
      "a": [
        1,
        2,
        3
      ]
    }
  );
  assert.deepEqual(
    c.get(result, "/operations").value,
    2
  );
});

test("json-patch: failed test rejects", () => {
  const input = {
    "document": {
      "x": 1
    },
    "operations": [
      {
        "op": "test",
        "path": "/x",
        "value": 2
      }
    ]
  };
  assert.throws(
    () => registry.execute("json-patch", input),
    new RegExp("test failed", "i")
  );
});

test("json-patch: missing parent", () => {
  const input = {
    "document": {},
    "operations": [
      {
        "op": "add",
        "path": "/x/y",
        "value": 1
      }
    ]
  };
  assert.throws(
    () => registry.execute("json-patch", input),
    new RegExp("parent", "i")
  );
});

test("json-patch: prototype key becomes own data", () => {
  const input = {
    "document": {},
    "operations": [
      {
        "op": "add",
        "path": "/__proto__",
        "value": {
          "safe": true
        }
      }
    ]
  };
  const result = registry.execute("json-patch", input);
  assert.deepEqual(
    c.get(result, "/document/__proto__/safe").value,
    true
  );
});

test("json-inventory: array nodes and depth", () => {
  const input = {
    "document": {
      "x": [
        1,
        2
      ]
    }
  };
  const result = registry.execute("json-inventory", input);
  assert.deepEqual(
    c.get(result, "/nodes").value,
    4
  );
  assert.deepEqual(
    c.get(result, "/maxDepth").value,
    2
  );
  assert.deepEqual(
    c.get(result, "/paths/1/type").value,
    "array"
  );
  assert.deepEqual(
    c.get(result, "/paths/1/length").value,
    2
  );
});

test("json-inventory: scalar root", () => {
  const input = {
    "document": null
  };
  const result = registry.execute("json-inventory", input);
  assert.deepEqual(
    c.get(result, "/nodes").value,
    1
  );
  assert.deepEqual(
    c.get(result, "/paths/0/type").value,
    "null"
  );
});

test("json-inventory: required document", () => {
  const input = {};
  assert.throws(
    () => registry.execute("json-inventory", input),
    new RegExp("missing", "i")
  );
});

test("pointer-lookup: requires document", () => {
  const input = {
    "paths": [
      "/items/0/id",
      "/missing"
    ]
  };
  assert.throws(
    () => registry.execute("pointer-lookup", input),
    /missing document/i
  );
});

test("pointer-lookup: requires paths", () => {
  const input = {
    "document": {
      "items": [
        {
          "id": 42
        }
      ]
    }
  };
  assert.throws(
    () => registry.execute("pointer-lookup", input),
    /missing paths/i
  );
});

test("pointer-lookup: example is deterministic and non-mutating", () => {
  const input = {
    "document": {
      "items": [
        {
          "id": 42
        }
      ]
    },
    "paths": [
      "/items/0/id",
      "/missing"
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("pointer-lookup", input);
  const second = registry.execute("pointer-lookup", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("pointer-lookup: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("pointer-lookup", input),
      /must be an object/i
    );
  }
});

test("json-patch: requires document", () => {
  const input = {
    "operations": [
      {
        "op": "replace",
        "path": "/name",
        "value": "New"
      },
      {
        "op": "add",
        "path": "/items/-",
        "value": 2
      }
    ]
  };
  assert.throws(
    () => registry.execute("json-patch", input),
    /missing document/i
  );
});

test("json-patch: requires operations", () => {
  const input = {
    "document": {
      "name": "Old",
      "items": [
        1
      ]
    }
  };
  assert.throws(
    () => registry.execute("json-patch", input),
    /missing operations/i
  );
});

test("json-patch: example is deterministic and non-mutating", () => {
  const input = {
    "document": {
      "name": "Old",
      "items": [
        1
      ]
    },
    "operations": [
      {
        "op": "replace",
        "path": "/name",
        "value": "New"
      },
      {
        "op": "add",
        "path": "/items/-",
        "value": 2
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("json-patch", input);
  const second = registry.execute("json-patch", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("json-patch: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("json-patch", input),
      /must be an object/i
    );
  }
});

test("json-inventory: requires document", () => {
  const input = {};
  assert.throws(
    () => registry.execute("json-inventory", input),
    /missing document/i
  );
});

test("json-inventory: example is deterministic and non-mutating", () => {
  const input = {
    "document": {
      "id": 1,
      "items": [
        {
          "name": "A"
        },
        {
          "name": "B"
        }
      ]
    }
  };
  const before = structuredClone(input);
  const first = registry.execute("json-inventory", input);
  const second = registry.execute("json-inventory", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("json-inventory: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("json-inventory", input),
      /must be an object/i
    );
  }
});
