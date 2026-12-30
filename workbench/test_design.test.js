const test = require("node:test");
const assert = require("node:assert/strict");
const tools = require("./tools/test_design");
const c = require("./core");
const registry = require("./registry");
registry.register(tools);

test("numeric-boundaries: closed range", () => {
  const input = {
    "minimum": 1,
    "maximum": 2
  };
  const result = registry.execute("numeric-boundaries", input);
  assert.deepEqual(
    c.get(result, "/cases").value,
    [
      {
        "value": 0,
        "expected": "Reject"
      },
      {
        "value": 1,
        "expected": "Accept"
      },
      {
        "value": 2,
        "expected": "Accept"
      },
      {
        "value": 3,
        "expected": "Reject"
      }
    ]
  );
});

test("numeric-boundaries: reversed limits", () => {
  const input = {
    "minimum": 5,
    "maximum": 1
  };
  assert.throws(
    () => registry.execute("numeric-boundaries", input),
    new RegExp("exceeds", "i")
  );
});

test("numeric-boundaries: single point", () => {
  const input = {
    "minimum": 0,
    "maximum": 0
  };
  const result = registry.execute("numeric-boundaries", input);
  assert.deepEqual(
    c.get(result, "/cases/1/expected").value,
    "Accept"
  );
});

test("string-boundaries: Unicode code point", () => {
  const input = {
    "minLength": 1,
    "maxLength": 2,
    "character": "\ud83d\ude00"
  };
  const result = registry.execute("string-boundaries", input);
  assert.deepEqual(
    c.get(result, "/cases/2/value").value,
    "\ud83d\ude00\ud83d\ude00"
  );
  assert.deepEqual(
    c.get(result, "/cases/3/expected").value,
    "Reject"
  );
});

test("string-boundaries: zero allowed", () => {
  const input = {
    "minLength": 0,
    "maxLength": 0
  };
  const result = registry.execute("string-boundaries", input);
  assert.deepEqual(
    c.get(result, "/cases/0/expected").value,
    "Accept"
  );
  assert.deepEqual(
    c.get(result, "/cases/1/expected").value,
    "Reject"
  );
});

test("string-boundaries: multi character rejected", () => {
  const input = {
    "minLength": 1,
    "maxLength": 2,
    "character": "ab"
  };
  assert.throws(
    () => registry.execute("string-boundaries", input),
    new RegExp("one Unicode", "i")
  );
});

test("pairwise-cases: two binary dimensions", () => {
  const input = {
    "factors": [
      {
        "name": "a",
        "values": [
          0,
          1
        ]
      },
      {
        "name": "b",
        "values": [
          0,
          1
        ]
      }
    ]
  };
  const result = registry.execute("pairwise-cases", input);
  assert.deepEqual(
    c.get(result, "/candidateCount").value,
    4
  );
  assert.deepEqual(
    c.get(result, "/requiredPairs").value,
    4
  );
  assert.deepEqual(
    c.get(result, "/caseCount").value,
    4
  );
});

test("pairwise-cases: duplicate factor names", () => {
  const input = {
    "factors": [
      {
        "name": "a",
        "values": [
          1
        ]
      },
      {
        "name": "a",
        "values": [
          2
        ]
      }
    ]
  };
  assert.throws(
    () => registry.execute("pairwise-cases", input),
    new RegExp("unique", "i")
  );
});

test("pairwise-cases: empty factor", () => {
  const input = {
    "factors": [
      {
        "name": "a",
        "values": []
      },
      {
        "name": "b",
        "values": [
          2
        ]
      }
    ]
  };
  assert.throws(
    () => registry.execute("pairwise-cases", input),
    new RegExp("needs", "i")
  );
});

test("numeric-boundaries: example is deterministic and non-mutating", () => {
  const input = {
    "minimum": 1,
    "maximum": 5
  };
  const before = structuredClone(input);
  const first = registry.execute("numeric-boundaries", input);
  const second = registry.execute("numeric-boundaries", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("numeric-boundaries: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("numeric-boundaries", input),
      /must be an object/i
    );
  }
});

test("string-boundaries: example is deterministic and non-mutating", () => {
  const input = {
    "minLength": 2,
    "maxLength": 8,
    "character": "\u00e9"
  };
  const before = structuredClone(input);
  const first = registry.execute("string-boundaries", input);
  const second = registry.execute("string-boundaries", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("string-boundaries: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("string-boundaries", input),
      /must be an object/i
    );
  }
});

test("pairwise-cases: example is deterministic and non-mutating", () => {
  const input = {
    "factors": [
      {
        "name": "role",
        "values": [
          "guest",
          "member"
        ]
      },
      {
        "name": "mode",
        "values": [
          "read",
          "write"
        ]
      },
      {
        "name": "region",
        "values": [
          "A",
          "B"
        ]
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("pairwise-cases", input);
  const second = registry.execute("pairwise-cases", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("pairwise-cases: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("pairwise-cases", input),
      /must be an object/i
    );
  }
});
