const test = require("node:test");
const assert = require("node:assert/strict");
const tools = require("./tools/run_diagnostics");
const c = require("./core");
const registry = require("./registry");
registry.register(tools);

test("flakiness-review: mixed results", () => {
  const input = {
    "runs": [
      {
        "name": "a",
        "passed": true
      },
      {
        "name": "a",
        "passed": false
      },
      {
        "name": "b",
        "passed": false
      }
    ]
  };
  const result = registry.execute("flakiness-review", input);
  assert.deepEqual(
    c.get(result, "/unstable").value,
    [
      "a"
    ]
  );
  assert.deepEqual(
    c.get(result, "/cases/0/failureRate").value,
    50
  );
});

test("flakiness-review: empty observations", () => {
  const input = {
    "runs": []
  };
  const result = registry.execute("flakiness-review", input);
  assert.deepEqual(
    c.get(result, "/cases").value,
    []
  );
  assert.deepEqual(
    c.get(result, "/observations").value,
    0
  );
});

test("flakiness-review: invalid boolean", () => {
  const input = {
    "runs": [
      {
        "name": "a",
        "passed": 1
      }
    ]
  };
  assert.throws(
    () => registry.execute("flakiness-review", input),
    new RegExp("boolean", "i")
  );
});

test("status-drift: new and removed cases", () => {
  const input = {
    "baseline": [
      {
        "name": "a",
        "status": 200
      }
    ],
    "candidate": [
      {
        "name": "b",
        "status": 201
      }
    ]
  };
  const result = registry.execute("status-drift", input);
  assert.deepEqual(
    c.get(result, "/changed").value,
    2
  );
  assert.deepEqual(
    c.get(result, "/cases/0/removed").value,
    [
      200
    ]
  );
  assert.deepEqual(
    c.get(result, "/cases/1/added").value,
    [
      201
    ]
  );
});

test("status-drift: duplicate observation", () => {
  const input = {
    "baseline": [
      {
        "name": "a",
        "status": 200
      },
      {
        "name": "a",
        "status": 200
      }
    ],
    "candidate": [
      {
        "name": "a",
        "status": 200
      }
    ]
  };
  const result = registry.execute("status-drift", input);
  assert.deepEqual(
    c.get(result, "/changed").value,
    0
  );
});

test("status-drift: invalid status", () => {
  const input = {
    "baseline": [
      {
        "name": "a",
        "status": 0
      }
    ],
    "candidate": []
  };
  assert.throws(
    () => registry.execute("status-drift", input),
    new RegExp("range", "i")
  );
});

test("failure-cohorts: weighted overall rate", () => {
  const input = {
    "observations": [
      {
        "cohort": "a",
        "passed": false
      },
      {
        "cohort": "a",
        "passed": true
      },
      {
        "cohort": "b",
        "passed": true
      }
    ]
  };
  const result = registry.execute("failure-cohorts", input);
  assert.deepEqual(
    c.get(result, "/overallRate").value,
    33.33
  );
  assert.deepEqual(
    c.get(result, "/cohorts/0/rate").value,
    50
  );
});

test("failure-cohorts: empty", () => {
  const input = {
    "observations": []
  };
  const result = registry.execute("failure-cohorts", input);
  assert.deepEqual(
    c.get(result, "/overallRate").value,
    null
  );
});

test("failure-cohorts: missing cohort", () => {
  const input = {
    "observations": [
      {
        "passed": true
      }
    ]
  };
  assert.throws(
    () => registry.execute("failure-cohorts", input),
    new RegExp("text", "i")
  );
});

test("flakiness-review: example is deterministic and non-mutating", () => {
  const input = {
    "runs": [
      {
        "name": "login",
        "passed": true
      },
      {
        "name": "login",
        "passed": false
      },
      {
        "name": "search",
        "passed": true
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("flakiness-review", input);
  const second = registry.execute("flakiness-review", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("flakiness-review: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("flakiness-review", input),
      /must be an object/i
    );
  }
});

test("status-drift: example is deterministic and non-mutating", () => {
  const input = {
    "baseline": [
      {
        "name": "read",
        "status": 200
      }
    ],
    "candidate": [
      {
        "name": "read",
        "status": 404
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("status-drift", input);
  const second = registry.execute("status-drift", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("status-drift: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("status-drift", input),
      /must be an object/i
    );
  }
});

test("failure-cohorts: example is deterministic and non-mutating", () => {
  const input = {
    "observations": [
      {
        "cohort": "staging",
        "passed": true
      },
      {
        "cohort": "staging",
        "passed": false
      },
      {
        "cohort": "local",
        "passed": true
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("failure-cohorts", input);
  const second = registry.execute("failure-cohorts", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("failure-cohorts: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("failure-cohorts", input),
      /must be an object/i
    );
  }
});
