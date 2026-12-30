const test = require("node:test");
const assert = require("node:assert/strict");
const tools = require("./tools/schemas");
const c = require("./core");
const registry = require("./registry");
registry.register(tools);

test("schema-infer: union optional property", () => {
  const input = {
    "samples": [
      {
        "x": 1,
        "y": true
      },
      {
        "x": 2
      }
    ]
  };
  const result = registry.execute("schema-infer", input);
  assert.deepEqual(
    c.get(result, "/schema/required").value,
    [
      "x"
    ]
  );
  assert.deepEqual(
    c.get(result, "/schema/properties/y/type").value,
    "boolean"
  );
});

test("schema-infer: mixed type unrestricted", () => {
  const input = {
    "samples": [
      1,
      "a"
    ]
  };
  const result = registry.execute("schema-infer", input);
  assert.deepEqual(
    c.get(result, "/schema").value,
    {}
  );
  assert.deepEqual(
    c.get(result, "/mixedPaths").value,
    1
  );
});

test("schema-infer: no samples", () => {
  const input = {
    "samples": []
  };
  assert.throws(
    () => registry.execute("schema-infer", input),
    new RegExp("at least", "i")
  );
});

test("field-coverage: missing and null distinguished", () => {
  const input = {
    "samples": [
      {
        "x": null
      },
      {}
    ],
    "paths": [
      "/x"
    ]
  };
  const result = registry.execute("field-coverage", input);
  assert.deepEqual(
    c.get(result, "/fields/0/present").value,
    1
  );
  assert.deepEqual(
    c.get(result, "/fields/0/coverage").value,
    50
  );
  assert.deepEqual(
    c.get(result, "/fields/0/types/0/label").value,
    "null"
  );
});

test("field-coverage: empty cohort unknown", () => {
  const input = {
    "samples": [],
    "paths": [
      "/id"
    ]
  };
  const result = registry.execute("field-coverage", input);
  assert.deepEqual(
    c.get(result, "/fields/0/coverage").value,
    null
  );
  assert.deepEqual(
    c.get(result, "/fullyCovered").value,
    0
  );
});

test("field-coverage: duplicate path", () => {
  const input = {
    "samples": [
      {}
    ],
    "paths": [
      "/x",
      "/x"
    ]
  };
  assert.throws(
    () => registry.execute("field-coverage", input),
    new RegExp("unique", "i")
  );
});

test("schema-change-review: tightened bounds", () => {
  const input = {
    "baseline": {
      "type": "number",
      "minimum": 0
    },
    "candidate": {
      "type": "number",
      "minimum": 1,
      "maximum": 10
    }
  };
  const result = registry.execute("schema-change-review", input);
  assert.deepEqual(
    c.get(result, "/potentialBreaks").value,
    2
  );
});

test("schema-change-review: new required and added property", () => {
  const input = {
    "baseline": {
      "properties": {
        "id": {}
      }
    },
    "candidate": {
      "properties": {
        "id": {},
        "name": {}
      },
      "required": [
        "name"
      ]
    }
  };
  const result = registry.execute("schema-change-review", input);
  assert.deepEqual(
    c.get(result, "/potentialBreaks").value,
    1
  );
  assert.deepEqual(
    c.get(result, "/findings/1/kind").value,
    "addition"
  );
});

test("schema-change-review: identical schema", () => {
  const input = {
    "baseline": {
      "type": "string"
    },
    "candidate": {
      "type": "string"
    }
  };
  const result = registry.execute("schema-change-review", input);
  assert.deepEqual(
    c.get(result, "/findings").value,
    []
  );
});

test("schema-infer: example is deterministic and non-mutating", () => {
  const input = {
    "samples": [
      {
        "id": 1,
        "name": "A"
      },
      {
        "id": 2
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("schema-infer", input);
  const second = registry.execute("schema-infer", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("schema-infer: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("schema-infer", input),
      /must be an object/i
    );
  }
});

test("field-coverage: example is deterministic and non-mutating", () => {
  const input = {
    "samples": [
      {
        "id": 1,
        "name": "A"
      },
      {
        "id": 2
      }
    ],
    "paths": [
      "/id",
      "/name"
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("field-coverage", input);
  const second = registry.execute("field-coverage", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("field-coverage: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("field-coverage", input),
      /must be an object/i
    );
  }
});

test("schema-change-review: requires baseline", () => {
  const input = {
    "candidate": {
      "type": "object",
      "properties": {
        "id": {
          "type": "integer"
        },
        "name": {
          "type": "string"
        }
      },
      "required": [
        "id",
        "name"
      ]
    }
  };
  assert.throws(
    () => registry.execute("schema-change-review", input),
    /missing baseline/i
  );
});

test("schema-change-review: requires candidate", () => {
  const input = {
    "baseline": {
      "type": "object",
      "properties": {
        "id": {
          "type": "number"
        }
      },
      "required": [
        "id"
      ]
    }
  };
  assert.throws(
    () => registry.execute("schema-change-review", input),
    /missing candidate/i
  );
});

test("schema-change-review: example is deterministic and non-mutating", () => {
  const input = {
    "baseline": {
      "type": "object",
      "properties": {
        "id": {
          "type": "number"
        }
      },
      "required": [
        "id"
      ]
    },
    "candidate": {
      "type": "object",
      "properties": {
        "id": {
          "type": "integer"
        },
        "name": {
          "type": "string"
        }
      },
      "required": [
        "id",
        "name"
      ]
    }
  };
  const before = structuredClone(input);
  const first = registry.execute("schema-change-review", input);
  const second = registry.execute("schema-change-review", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("schema-change-review: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("schema-change-review", input),
      /must be an object/i
    );
  }
});
