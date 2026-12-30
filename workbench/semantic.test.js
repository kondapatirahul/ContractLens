const test = require("node:test");
const assert = require("node:assert/strict");
const tools = require("./tools/semantic");
const c = require("./core");
const registry = require("./registry");
registry.register(tools);

test("value-diff: value type and removal", () => {
  const input = {
    "baseline": {
      "a": 1,
      "b": true,
      "c": 3
    },
    "candidate": {
      "a": "1",
      "b": false
    }
  };
  const result = registry.execute("value-diff", input);
  assert.deepEqual(
    c.get(result, "/total").value,
    3
  );
  assert.deepEqual(
    c.get(result, "/changes/0/kind").value,
    "typeChanged"
  );
  assert.deepEqual(
    c.get(result, "/changes/2/kind").value,
    "removed"
  );
});

test("value-diff: ignore exact path and tolerance", () => {
  const input = {
    "baseline": {
      "a": 1,
      "b": 2
    },
    "candidate": {
      "a": 1.05,
      "b": 99
    },
    "tolerance": 0.1,
    "ignore": [
      "/b"
    ]
  };
  const result = registry.execute("value-diff", input);
  assert.deepEqual(
    c.get(result, "/total").value,
    0
  );
});

test("value-diff: negative tolerance", () => {
  const input = {
    "baseline": 1,
    "candidate": 2,
    "tolerance": -1
  };
  assert.throws(
    () => registry.execute("value-diff", input),
    new RegExp("range", "i")
  );
});

test("keyed-compare: order independent", () => {
  const input = {
    "baseline": [
      {
        "id": 1
      },
      {
        "id": 2
      }
    ],
    "candidate": [
      {
        "id": 2
      },
      {
        "id": 1
      }
    ],
    "key": "id"
  };
  const result = registry.execute("keyed-compare", input);
  assert.deepEqual(
    c.get(result, "/counts/unchanged").value,
    2
  );
  assert.deepEqual(
    c.get(result, "/counts/changed").value,
    0
  );
});

test("keyed-compare: duplicate key", () => {
  const input = {
    "baseline": [
      {
        "id": 1
      },
      {
        "id": 1
      }
    ],
    "candidate": [],
    "key": "id"
  };
  assert.throws(
    () => registry.execute("keyed-compare", input),
    new RegExp("duplicate|unique", "i")
  );
});

test("keyed-compare: missing identity", () => {
  const input = {
    "baseline": [
      {}
    ],
    "candidate": [],
    "key": "id"
  };
  assert.throws(
    () => registry.execute("keyed-compare", input),
    new RegExp("identity", "i")
  );
});

test("array-multiset: duplicate differences", () => {
  const input = {
    "baseline": [
      1,
      1,
      2
    ],
    "candidate": [
      2,
      1,
      3
    ]
  };
  const result = registry.execute("array-multiset", input);
  assert.deepEqual(
    c.get(result, "/equal").value,
    false
  );
  assert.deepEqual(
    c.get(result, "/changes/0/delta").value,
    -1
  );
  assert.deepEqual(
    c.get(result, "/changes/1/delta").value,
    1
  );
});

test("array-multiset: object key and item order ignored", () => {
  const input = {
    "baseline": [
      {
        "a": 1,
        "b": 2
      },
      3
    ],
    "candidate": [
      3,
      {
        "b": 2,
        "a": 1
      }
    ]
  };
  const result = registry.execute("array-multiset", input);
  assert.deepEqual(
    c.get(result, "/equal").value,
    true
  );
});

test("array-multiset: reject nonarray", () => {
  const input = {
    "baseline": {},
    "candidate": []
  };
  assert.throws(
    () => registry.execute("array-multiset", input),
    new RegExp("array", "i")
  );
});

test("value-diff: requires baseline", () => {
  const input = {
    "candidate": {
      "total": 10.02,
      "name": "B"
    },
    "tolerance": 0.05
  };
  assert.throws(
    () => registry.execute("value-diff", input),
    /missing baseline/i
  );
});

test("value-diff: requires candidate", () => {
  const input = {
    "baseline": {
      "total": 10,
      "name": "A"
    },
    "tolerance": 0.05
  };
  assert.throws(
    () => registry.execute("value-diff", input),
    /missing candidate/i
  );
});

test("value-diff: example is deterministic and non-mutating", () => {
  const input = {
    "baseline": {
      "total": 10,
      "name": "A"
    },
    "candidate": {
      "total": 10.02,
      "name": "B"
    },
    "tolerance": 0.05
  };
  const before = structuredClone(input);
  const first = registry.execute("value-diff", input);
  const second = registry.execute("value-diff", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("value-diff: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("value-diff", input),
      /must be an object/i
    );
  }
});

test("keyed-compare: requires baseline", () => {
  const input = {
    "candidate": [
      {
        "id": 2,
        "price": 25
      },
      {
        "id": 3,
        "price": 30
      }
    ],
    "key": "id"
  };
  assert.throws(
    () => registry.execute("keyed-compare", input),
    /missing baseline/i
  );
});

test("keyed-compare: requires candidate", () => {
  const input = {
    "baseline": [
      {
        "id": 1,
        "price": 10
      },
      {
        "id": 2,
        "price": 20
      }
    ],
    "key": "id"
  };
  assert.throws(
    () => registry.execute("keyed-compare", input),
    /missing candidate/i
  );
});

test("keyed-compare: requires key", () => {
  const input = {
    "baseline": [
      {
        "id": 1,
        "price": 10
      },
      {
        "id": 2,
        "price": 20
      }
    ],
    "candidate": [
      {
        "id": 2,
        "price": 25
      },
      {
        "id": 3,
        "price": 30
      }
    ]
  };
  assert.throws(
    () => registry.execute("keyed-compare", input),
    /missing key/i
  );
});

test("keyed-compare: example is deterministic and non-mutating", () => {
  const input = {
    "baseline": [
      {
        "id": 1,
        "price": 10
      },
      {
        "id": 2,
        "price": 20
      }
    ],
    "candidate": [
      {
        "id": 2,
        "price": 25
      },
      {
        "id": 3,
        "price": 30
      }
    ],
    "key": "id"
  };
  const before = structuredClone(input);
  const first = registry.execute("keyed-compare", input);
  const second = registry.execute("keyed-compare", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("keyed-compare: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("keyed-compare", input),
      /must be an object/i
    );
  }
});

test("array-multiset: requires baseline", () => {
  const input = {
    "candidate": [
      "b",
      "a",
      "c"
    ]
  };
  assert.throws(
    () => registry.execute("array-multiset", input),
    /missing baseline/i
  );
});

test("array-multiset: requires candidate", () => {
  const input = {
    "baseline": [
      "a",
      "a",
      "b"
    ]
  };
  assert.throws(
    () => registry.execute("array-multiset", input),
    /missing candidate/i
  );
});

test("array-multiset: example is deterministic and non-mutating", () => {
  const input = {
    "baseline": [
      "a",
      "a",
      "b"
    ],
    "candidate": [
      "b",
      "a",
      "c"
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("array-multiset", input);
  const second = registry.execute("array-multiset", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("array-multiset: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("array-multiset", input),
      /must be an object/i
    );
  }
});
