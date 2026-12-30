const test = require("node:test");
const assert = require("node:assert/strict");
const tools = require("./tools/release_gate");
const c = require("./core");
const registry = require("./registry");
registry.register(tools);

test("release-readiness: missing evidence", () => {
  const input = {
    "required": [
      "one",
      "two"
    ],
    "checks": [
      {
        "id": "one",
        "state": "pass"
      }
    ]
  };
  const result = registry.execute("release-readiness", input);
  assert.deepEqual(
    c.get(result, "/ready").value,
    false
  );
  assert.deepEqual(
    c.get(result, "/blockers/0/state").value,
    "missing"
  );
});

test("release-readiness: all checks pass", () => {
  const input = {
    "required": [
      "one"
    ],
    "checks": [
      {
        "id": "one",
        "state": "pass"
      }
    ]
  };
  const result = registry.execute("release-readiness", input);
  assert.deepEqual(
    c.get(result, "/ready").value,
    true
  );
  assert.deepEqual(
    c.get(result, "/blockers").value,
    []
  );
});

test("release-readiness: no evidence", () => {
  const input = {
    "required": [],
    "checks": []
  };
  const result = registry.execute("release-readiness", input);
  assert.deepEqual(
    c.get(result, "/ready").value,
    false
  );
});

test("severity-budget: over threshold", () => {
  const input = {
    "findings": [
      "high",
      "high"
    ],
    "limits": {
      "high": 1
    }
  };
  const result = registry.execute("severity-budget", input);
  assert.deepEqual(
    c.get(result, "/ready").value,
    false
  );
  assert.deepEqual(
    c.get(result, "/rows/0/count").value,
    2
  );
});

test("severity-budget: inclusive threshold", () => {
  const input = {
    "findings": [
      "low"
    ],
    "limits": {
      "low": 1
    }
  };
  const result = registry.execute("severity-budget", input);
  assert.deepEqual(
    c.get(result, "/ready").value,
    true
  );
});

test("severity-budget: unknown severity", () => {
  const input = {
    "findings": [
      "urgent"
    ],
    "limits": {}
  };
  assert.throws(
    () => registry.execute("severity-budget", input),
    new RegExp("Severity", "i")
  );
});

test("waiver-expiry: same day", () => {
  const input = {
    "asOf": "2026-12-30",
    "waivers": [
      {
        "id": "a",
        "expires": "2026-12-30"
      }
    ]
  };
  const result = registry.execute("waiver-expiry", input);
  assert.deepEqual(
    c.get(result, "/rows/0/state").value,
    "expires today"
  );
});

test("waiver-expiry: invalid leap day", () => {
  const input = {
    "asOf": "2026-02-29",
    "waivers": []
  };
  assert.throws(
    () => registry.execute("waiver-expiry", input),
    new RegExp("date", "i")
  );
});

test("waiver-expiry: expired yesterday", () => {
  const input = {
    "asOf": "2026-12-30",
    "waivers": [
      {
        "id": "a",
        "expires": "2026-12-29"
      }
    ]
  };
  const result = registry.execute("waiver-expiry", input);
  assert.deepEqual(
    c.get(result, "/expired").value,
    [
      "a"
    ]
  );
  assert.deepEqual(
    c.get(result, "/rows/0/days").value,
    -1
  );
});

test("release-readiness: requires required", () => {
  const input = {
    "checks": [
      {
        "id": "unit",
        "state": "pass"
      }
    ]
  };
  assert.throws(
    () => registry.execute("release-readiness", input),
    /missing required/i
  );
});

test("release-readiness: requires checks", () => {
  const input = {
    "required": [
      "unit",
      "security"
    ]
  };
  assert.throws(
    () => registry.execute("release-readiness", input),
    /missing checks/i
  );
});

test("release-readiness: example is deterministic and non-mutating", () => {
  const input = {
    "required": [
      "unit",
      "security"
    ],
    "checks": [
      {
        "id": "unit",
        "state": "pass"
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("release-readiness", input);
  const second = registry.execute("release-readiness", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("release-readiness: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("release-readiness", input),
      /must be an object/i
    );
  }
});

test("severity-budget: requires findings", () => {
  const input = {
    "limits": {
      "high": 1,
      "critical": 0
    }
  };
  assert.throws(
    () => registry.execute("severity-budget", input),
    /missing findings/i
  );
});

test("severity-budget: requires limits", () => {
  const input = {
    "findings": [
      "high",
      "low",
      "high"
    ]
  };
  assert.throws(
    () => registry.execute("severity-budget", input),
    /missing limits/i
  );
});

test("severity-budget: example is deterministic and non-mutating", () => {
  const input = {
    "findings": [
      "high",
      "low",
      "high"
    ],
    "limits": {
      "high": 1,
      "critical": 0
    }
  };
  const before = structuredClone(input);
  const first = registry.execute("severity-budget", input);
  const second = registry.execute("severity-budget", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("severity-budget: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("severity-budget", input),
      /must be an object/i
    );
  }
});

test("waiver-expiry: requires asOf", () => {
  const input = {
    "waivers": [
      {
        "id": "W1",
        "expires": "2026-12-29"
      },
      {
        "id": "W2",
        "expires": "2027-01-01"
      }
    ]
  };
  assert.throws(
    () => registry.execute("waiver-expiry", input),
    /missing asOf/i
  );
});

test("waiver-expiry: requires waivers", () => {
  const input = {
    "asOf": "2026-12-30"
  };
  assert.throws(
    () => registry.execute("waiver-expiry", input),
    /missing waivers/i
  );
});

test("waiver-expiry: example is deterministic and non-mutating", () => {
  const input = {
    "asOf": "2026-12-30",
    "waivers": [
      {
        "id": "W1",
        "expires": "2026-12-29"
      },
      {
        "id": "W2",
        "expires": "2027-01-01"
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("waiver-expiry", input);
  const second = registry.execute("waiver-expiry", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("waiver-expiry: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("waiver-expiry", input),
      /must be an object/i
    );
  }
});
