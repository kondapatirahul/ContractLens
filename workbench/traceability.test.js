const test = require("node:test");
const assert = require("node:assert/strict");
const tools = require("./tools/traceability");
const c = require("./core");
const registry = require("./registry");
registry.register(tools);

test("requirement-matrix: uncovered requirement", () => {
  const input = {
    "requirements": [
      "a",
      "b"
    ],
    "tests": [
      {
        "id": "t",
        "requirements": [
          "a"
        ]
      }
    ]
  };
  const result = registry.execute("requirement-matrix", input);
  assert.deepEqual(
    c.get(result, "/uncovered").value,
    [
      "b"
    ]
  );
  assert.deepEqual(
    c.get(result, "/rows/0/tests").value,
    [
      "t"
    ]
  );
});

test("requirement-matrix: orphan reference", () => {
  const input = {
    "requirements": [
      "a"
    ],
    "tests": [
      {
        "id": "t",
        "requirements": [
          "b"
        ]
      }
    ]
  };
  const result = registry.execute("requirement-matrix", input);
  assert.deepEqual(
    c.get(result, "/orphans/0/requirement").value,
    "b"
  );
});

test("requirement-matrix: duplicate test ID", () => {
  const input = {
    "requirements": [
      "a"
    ],
    "tests": [
      {
        "id": "t",
        "requirements": []
      },
      {
        "id": "t",
        "requirements": []
      }
    ]
  };
  assert.throws(
    () => registry.execute("requirement-matrix", input),
    new RegExp("duplicate|unique", "i")
  );
});

test("evidence-review: stale evidence", () => {
  const input = {
    "required": [
      "a"
    ],
    "minimumRevision": 2,
    "records": [
      {
        "id": "a",
        "revision": 1,
        "result": "pass"
      }
    ]
  };
  const result = registry.execute("evidence-review", input);
  assert.deepEqual(
    c.get(result, "/rows/0/state").value,
    "stale"
  );
});

test("evidence-review: latest record wins", () => {
  const input = {
    "required": [
      "a"
    ],
    "minimumRevision": 2,
    "records": [
      {
        "id": "a",
        "revision": 2,
        "result": "pass"
      },
      {
        "id": "a",
        "revision": 1,
        "result": "fail"
      }
    ]
  };
  const result = registry.execute("evidence-review", input);
  assert.deepEqual(
    c.get(result, "/verified").value,
    1
  );
  assert.deepEqual(
    c.get(result, "/blockers").value,
    []
  );
});

test("evidence-review: missing record", () => {
  const input = {
    "required": [
      "a"
    ],
    "minimumRevision": 0,
    "records": []
  };
  const result = registry.execute("evidence-review", input);
  assert.deepEqual(
    c.get(result, "/rows/0/state").value,
    "missing"
  );
});

test("risk-priority: highest risk first", () => {
  const input = {
    "risks": [
      {
        "id": "a",
        "impact": 2,
        "likelihood": 2,
        "resolved": false
      },
      {
        "id": "b",
        "impact": 5,
        "likelihood": 4,
        "resolved": false
      }
    ]
  };
  const result = registry.execute("risk-priority", input);
  assert.deepEqual(
    c.get(result, "/unresolved/0/id").value,
    "b"
  );
  assert.deepEqual(
    c.get(result, "/unresolved/0/score").value,
    20
  );
});

test("risk-priority: resolved excluded", () => {
  const input = {
    "risks": [
      {
        "id": "a",
        "impact": 5,
        "likelihood": 5,
        "resolved": true
      }
    ]
  };
  const result = registry.execute("risk-priority", input);
  assert.deepEqual(
    c.get(result, "/unresolved").value,
    []
  );
  assert.deepEqual(
    c.get(result, "/resolved").value,
    1
  );
});

test("risk-priority: invalid impact", () => {
  const input = {
    "risks": [
      {
        "id": "a",
        "impact": 6,
        "likelihood": 2,
        "resolved": false
      }
    ]
  };
  assert.throws(
    () => registry.execute("risk-priority", input),
    new RegExp("range", "i")
  );
});

test("requirement-change-impact: multiple impact reasons", () => {
  const input = {
    "changed": [
      "a",
      "b"
    ],
    "tests": [
      {
        "id": "t",
        "requirements": [
          "a",
          "b",
          "c"
        ]
      }
    ]
  };
  const result = registry.execute("requirement-change-impact", input);
  assert.deepEqual(
    c.get(result, "/impacted/0/reasons").value,
    [
      "a",
      "b"
    ]
  );
  assert.deepEqual(
    c.get(result, "/untested").value,
    []
  );
});

test("requirement-change-impact: new requirement untested", () => {
  const input = {
    "changed": [
      "a"
    ],
    "tests": [
      {
        "id": "t",
        "requirements": [
          "b"
        ]
      }
    ]
  };
  const result = registry.execute("requirement-change-impact", input);
  assert.deepEqual(
    c.get(result, "/untested").value,
    [
      "a"
    ]
  );
  assert.deepEqual(
    c.get(result, "/unaffected").value,
    [
      "t"
    ]
  );
});

test("requirement-change-impact: duplicate changed requirement", () => {
  const input = {
    "changed": [
      "a",
      "a"
    ],
    "tests": []
  };
  assert.throws(
    () => registry.execute("requirement-change-impact", input),
    new RegExp("unique", "i")
  );
});

test("requirement-change-impact: no changes", () => {
  const input = {
    "changed": [],
    "tests": [
      {
        "id": "t",
        "requirements": [
          "a"
        ]
      }
    ]
  };
  const result = registry.execute("requirement-change-impact", input);
  assert.deepEqual(
    c.get(result, "/impacted").value,
    []
  );
  assert.deepEqual(
    c.get(result, "/unaffected").value,
    [
      "t"
    ]
  );
});

test("requirement-change-impact: unknown references retained only if changed", () => {
  const input = {
    "changed": [
      "a",
      "c"
    ],
    "tests": [
      {
        "id": "t",
        "requirements": [
          "a",
          "b"
        ]
      }
    ]
  };
  const result = registry.execute("requirement-change-impact", input);
  assert.deepEqual(
    c.get(result, "/untested").value,
    [
      "c"
    ]
  );
  assert.deepEqual(
    c.get(result, "/impacted/0/reasons").value,
    [
      "a"
    ]
  );
});

test("requirement-matrix: requires requirements", () => {
  const input = {
    "tests": [
      {
        "id": "T-1",
        "requirements": [
          "REQ-1"
        ]
      }
    ]
  };
  assert.throws(
    () => registry.execute("requirement-matrix", input),
    /missing requirements/i
  );
});

test("requirement-matrix: requires tests", () => {
  const input = {
    "requirements": [
      "REQ-1",
      "REQ-2"
    ]
  };
  assert.throws(
    () => registry.execute("requirement-matrix", input),
    /missing tests/i
  );
});

test("requirement-matrix: example is deterministic and non-mutating", () => {
  const input = {
    "requirements": [
      "REQ-1",
      "REQ-2"
    ],
    "tests": [
      {
        "id": "T-1",
        "requirements": [
          "REQ-1"
        ]
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("requirement-matrix", input);
  const second = registry.execute("requirement-matrix", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("requirement-matrix: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("requirement-matrix", input),
      /must be an object/i
    );
  }
});

test("evidence-review: requires required", () => {
  const input = {
    "minimumRevision": 3,
    "records": [
      {
        "id": "T-1",
        "revision": 2,
        "result": "pass"
      }
    ]
  };
  assert.throws(
    () => registry.execute("evidence-review", input),
    /missing required/i
  );
});

test("evidence-review: requires minimumRevision", () => {
  const input = {
    "required": [
      "T-1",
      "T-2"
    ],
    "records": [
      {
        "id": "T-1",
        "revision": 2,
        "result": "pass"
      }
    ]
  };
  assert.throws(
    () => registry.execute("evidence-review", input),
    /missing minimumRevision/i
  );
});

test("evidence-review: requires records", () => {
  const input = {
    "required": [
      "T-1",
      "T-2"
    ],
    "minimumRevision": 3
  };
  assert.throws(
    () => registry.execute("evidence-review", input),
    /missing records/i
  );
});

test("evidence-review: example is deterministic and non-mutating", () => {
  const input = {
    "required": [
      "T-1",
      "T-2"
    ],
    "minimumRevision": 3,
    "records": [
      {
        "id": "T-1",
        "revision": 2,
        "result": "pass"
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("evidence-review", input);
  const second = registry.execute("evidence-review", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("evidence-review: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("evidence-review", input),
      /must be an object/i
    );
  }
});

test("risk-priority: requires risks", () => {
  const input = {};
  assert.throws(
    () => registry.execute("risk-priority", input),
    /missing risks/i
  );
});

test("risk-priority: example is deterministic and non-mutating", () => {
  const input = {
    "risks": [
      {
        "id": "R1",
        "impact": 5,
        "likelihood": 4,
        "resolved": false
      },
      {
        "id": "R2",
        "impact": 2,
        "likelihood": 3,
        "resolved": true
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("risk-priority", input);
  const second = registry.execute("risk-priority", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("risk-priority: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("risk-priority", input),
      /must be an object/i
    );
  }
});

test("requirement-change-impact: requires changed", () => {
  const input = {
    "tests": [
      {
        "id": "T1",
        "requirements": [
          "R1",
          "R3"
        ]
      },
      {
        "id": "T2",
        "requirements": [
          "R3"
        ]
      }
    ]
  };
  assert.throws(
    () => registry.execute("requirement-change-impact", input),
    /missing changed/i
  );
});

test("requirement-change-impact: requires tests", () => {
  const input = {
    "changed": [
      "R1",
      "R2"
    ]
  };
  assert.throws(
    () => registry.execute("requirement-change-impact", input),
    /missing tests/i
  );
});

test("requirement-change-impact: example is deterministic and non-mutating", () => {
  const input = {
    "changed": [
      "R1",
      "R2"
    ],
    "tests": [
      {
        "id": "T1",
        "requirements": [
          "R1",
          "R3"
        ]
      },
      {
        "id": "T2",
        "requirements": [
          "R3"
        ]
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("requirement-change-impact", input);
  const second = registry.execute("requirement-change-impact", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("requirement-change-impact: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("requirement-change-impact", input),
      /must be an object/i
    );
  }
});
