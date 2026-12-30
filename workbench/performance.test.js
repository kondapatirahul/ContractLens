const test = require("node:test");
const assert = require("node:assert/strict");
const tools = require("./tools/performance");
const c = require("./core");
const registry = require("./registry");
registry.register(tools);

test("latency-cohorts: nearest rank", () => {
  const input = {
    "samples": [
      {
        "endpoint": "a",
        "ms": 10
      },
      {
        "endpoint": "a",
        "ms": 50
      }
    ]
  };
  const result = registry.execute("latency-cohorts", input);
  assert.deepEqual(
    c.get(result, "/rows/0/p50").value,
    10
  );
  assert.deepEqual(
    c.get(result, "/rows/0/p95").value,
    50
  );
  assert.deepEqual(
    c.get(result, "/rows/0/mean").value,
    30
  );
});

test("latency-cohorts: empty", () => {
  const input = {
    "samples": []
  };
  const result = registry.execute("latency-cohorts", input);
  assert.deepEqual(
    c.get(result, "/rows").value,
    []
  );
  assert.deepEqual(
    c.get(result, "/samples").value,
    0
  );
});

test("latency-cohorts: negative", () => {
  const input = {
    "samples": [
      {
        "endpoint": "a",
        "ms": -1
      }
    ]
  };
  assert.throws(
    () => registry.execute("latency-cohorts", input),
    new RegExp("range", "i")
  );
});

test("latency-regression: relative increase", () => {
  const input = {
    "baseline": [
      {
        "endpoint": "a",
        "ms": 100
      }
    ],
    "candidate": [
      {
        "endpoint": "a",
        "ms": 150
      }
    ],
    "tolerance": 20
  };
  const result = registry.execute("latency-regression", input);
  assert.deepEqual(
    c.get(result, "/regressions").value,
    [
      "a"
    ]
  );
  assert.deepEqual(
    c.get(result, "/rows/0/deltaPercent").value,
    50
  );
});

test("latency-regression: zero baseline", () => {
  const input = {
    "baseline": [
      {
        "endpoint": "a",
        "ms": 0
      }
    ],
    "candidate": [
      {
        "endpoint": "a",
        "ms": 1
      }
    ],
    "tolerance": 100
  };
  const result = registry.execute("latency-regression", input);
  assert.deepEqual(
    c.get(result, "/rows/0/state").value,
    "unbounded regression"
  );
});

test("latency-regression: missing and new", () => {
  const input = {
    "baseline": [
      {
        "endpoint": "a",
        "ms": 1
      }
    ],
    "candidate": [
      {
        "endpoint": "b",
        "ms": 1
      }
    ],
    "tolerance": 10
  };
  const result = registry.execute("latency-regression", input);
  assert.deepEqual(
    c.get(result, "/rows/0/state").value,
    "missing"
  );
  assert.deepEqual(
    c.get(result, "/rows/1/state").value,
    "new"
  );
});

test("endpoint-budgets: sample minimum unmet", () => {
  const input = {
    "budgets": [
      {
        "endpoint": "a",
        "maxMs": 10,
        "minSamples": 2
      }
    ],
    "samples": [
      {
        "endpoint": "a",
        "ms": 10
      }
    ]
  };
  const result = registry.execute("endpoint-budgets", input);
  assert.deepEqual(
    c.get(result, "/passed").value,
    false
  );
  assert.deepEqual(
    c.get(result, "/rows/0/breaches").value,
    0
  );
});

test("endpoint-budgets: breach", () => {
  const input = {
    "budgets": [
      {
        "endpoint": "a",
        "maxMs": 10,
        "minSamples": 1
      }
    ],
    "samples": [
      {
        "endpoint": "a",
        "ms": 11
      }
    ]
  };
  const result = registry.execute("endpoint-budgets", input);
  assert.deepEqual(
    c.get(result, "/passed").value,
    false
  );
  assert.deepEqual(
    c.get(result, "/rows/0/breaches").value,
    1
  );
});

test("endpoint-budgets: inclusive maximum", () => {
  const input = {
    "budgets": [
      {
        "endpoint": "a",
        "maxMs": 10,
        "minSamples": 1
      }
    ],
    "samples": [
      {
        "endpoint": "a",
        "ms": 10
      }
    ]
  };
  const result = registry.execute("endpoint-budgets", input);
  assert.deepEqual(
    c.get(result, "/passed").value,
    true
  );
});

test("latency-cohorts: requires samples", () => {
  const input = {};
  assert.throws(
    () => registry.execute("latency-cohorts", input),
    /missing samples/i
  );
});

test("latency-cohorts: example is deterministic and non-mutating", () => {
  const input = {
    "samples": [
      {
        "endpoint": "GET /orders",
        "ms": 120
      },
      {
        "endpoint": "GET /orders",
        "ms": 240
      },
      {
        "endpoint": "POST /orders",
        "ms": 400
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("latency-cohorts", input);
  const second = registry.execute("latency-cohorts", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("latency-cohorts: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("latency-cohorts", input),
      /must be an object/i
    );
  }
});

test("latency-regression: requires baseline", () => {
  const input = {
    "candidate": [
      {
        "endpoint": "a",
        "ms": 120
      }
    ],
    "tolerance": 10
  };
  assert.throws(
    () => registry.execute("latency-regression", input),
    /missing baseline/i
  );
});

test("latency-regression: requires candidate", () => {
  const input = {
    "baseline": [
      {
        "endpoint": "a",
        "ms": 100
      }
    ],
    "tolerance": 10
  };
  assert.throws(
    () => registry.execute("latency-regression", input),
    /missing candidate/i
  );
});

test("latency-regression: requires tolerance", () => {
  const input = {
    "baseline": [
      {
        "endpoint": "a",
        "ms": 100
      }
    ],
    "candidate": [
      {
        "endpoint": "a",
        "ms": 120
      }
    ]
  };
  assert.throws(
    () => registry.execute("latency-regression", input),
    /missing tolerance/i
  );
});

test("latency-regression: example is deterministic and non-mutating", () => {
  const input = {
    "baseline": [
      {
        "endpoint": "a",
        "ms": 100
      }
    ],
    "candidate": [
      {
        "endpoint": "a",
        "ms": 120
      }
    ],
    "tolerance": 10
  };
  const before = structuredClone(input);
  const first = registry.execute("latency-regression", input);
  const second = registry.execute("latency-regression", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("latency-regression: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("latency-regression", input),
      /must be an object/i
    );
  }
});

test("endpoint-budgets: requires budgets", () => {
  const input = {
    "samples": [
      {
        "endpoint": "a",
        "ms": 250
      }
    ]
  };
  assert.throws(
    () => registry.execute("endpoint-budgets", input),
    /missing budgets/i
  );
});

test("endpoint-budgets: requires samples", () => {
  const input = {
    "budgets": [
      {
        "endpoint": "a",
        "maxMs": 200,
        "minSamples": 2
      }
    ]
  };
  assert.throws(
    () => registry.execute("endpoint-budgets", input),
    /missing samples/i
  );
});

test("endpoint-budgets: example is deterministic and non-mutating", () => {
  const input = {
    "budgets": [
      {
        "endpoint": "a",
        "maxMs": 200,
        "minSamples": 2
      }
    ],
    "samples": [
      {
        "endpoint": "a",
        "ms": 250
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("endpoint-budgets", input);
  const second = registry.execute("endpoint-budgets", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("endpoint-budgets: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("endpoint-budgets", input),
      /must be an object/i
    );
  }
});
