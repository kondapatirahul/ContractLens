const test = require("node:test");
const assert = require("node:assert/strict");
const tools = require("./tools/dependency_impact");
const c = require("./core");
const registry = require("./registry");
registry.register(tools);

test("dependency-impact: transitive dependency", () => {
  const input = {
    "changed": [
      "a"
    ],
    "edges": [
      {
        "consumer": "b",
        "provider": "a"
      },
      {
        "consumer": "c",
        "provider": "b"
      }
    ]
  };
  const result = registry.execute("dependency-impact", input);
  assert.deepEqual(
    c.get(result, "/impacted/1/distance").value,
    2
  );
  assert.deepEqual(
    c.get(result, "/impacted/1/via").value,
    "b"
  );
});

test("dependency-impact: cyclic graph terminates", () => {
  const input = {
    "changed": [
      "a"
    ],
    "edges": [
      {
        "consumer": "b",
        "provider": "a"
      },
      {
        "consumer": "a",
        "provider": "b"
      }
    ]
  };
  const result = registry.execute("dependency-impact", input);
  assert.deepEqual(
    c.get(result, "/impacted/0/node").value,
    "b"
  );
});

test("dependency-impact: no affected nodes", () => {
  const input = {
    "changed": [
      "a"
    ],
    "edges": []
  };
  const result = registry.execute("dependency-impact", input);
  assert.deepEqual(
    c.get(result, "/impacted").value,
    []
  );
});

test("consumer-coverage: half verified", () => {
  const input = {
    "expected": [
      {
        "consumer": "a",
        "contract": "x"
      },
      {
        "consumer": "b",
        "contract": "x"
      }
    ],
    "verified": [
      {
        "consumer": "a",
        "contract": "x"
      }
    ]
  };
  const result = registry.execute("consumer-coverage", input);
  assert.deepEqual(
    c.get(result, "/coverage").value,
    50
  );
  assert.deepEqual(
    c.get(result, "/missing/0/consumer").value,
    "b"
  );
});

test("consumer-coverage: empty expectations", () => {
  const input = {
    "expected": [],
    "verified": []
  };
  const result = registry.execute("consumer-coverage", input);
  assert.deepEqual(
    c.get(result, "/coverage").value,
    null
  );
});

test("consumer-coverage: duplicate pair", () => {
  const input = {
    "expected": [
      {
        "consumer": "a",
        "contract": "x"
      },
      {
        "consumer": "a",
        "contract": "x"
      }
    ],
    "verified": []
  };
  assert.throws(
    () => registry.execute("consumer-coverage", input),
    new RegExp("duplicate|unique", "i")
  );
});

test("dependency-cycle: self loop", () => {
  const input = {
    "edges": [
      {
        "consumer": "a",
        "provider": "a"
      }
    ]
  };
  const result = registry.execute("dependency-cycle", input);
  assert.deepEqual(
    c.get(result, "/cycle").value,
    [
      "a",
      "a"
    ]
  );
  assert.deepEqual(
    c.get(result, "/cyclic").value,
    true
  );
});

test("dependency-cycle: acyclic chain", () => {
  const input = {
    "edges": [
      {
        "consumer": "a",
        "provider": "b"
      },
      {
        "consumer": "b",
        "provider": "c"
      }
    ]
  };
  const result = registry.execute("dependency-cycle", input);
  assert.deepEqual(
    c.get(result, "/cyclic").value,
    false
  );
  assert.deepEqual(
    c.get(result, "/nodes").value,
    3
  );
});

test("dependency-cycle: empty graph", () => {
  const input = {
    "edges": []
  };
  const result = registry.execute("dependency-cycle", input);
  assert.deepEqual(
    c.get(result, "/cyclic").value,
    false
  );
  assert.deepEqual(
    c.get(result, "/nodes").value,
    0
  );
});

test("version-sunset: retired with clients", () => {
  const input = {
    "asOf": "2026-12-30",
    "versions": [
      {
        "version": "v1",
        "sunset": "2026-12-29",
        "consumers": [
          "web",
          "mobile"
        ]
      }
    ]
  };
  const result = registry.execute("version-sunset", input);
  assert.deepEqual(
    c.get(result, "/blocked").value,
    [
      "v1"
    ]
  );
  assert.deepEqual(
    c.get(result, "/rows/0/days").value,
    -1
  );
  assert.deepEqual(
    c.get(result, "/rows/0/state").value,
    "retired"
  );
});

test("version-sunset: retired without clients", () => {
  const input = {
    "asOf": "2026-12-30",
    "versions": [
      {
        "version": "v1",
        "sunset": "2026-12-29",
        "consumers": []
      }
    ]
  };
  const result = registry.execute("version-sunset", input);
  assert.deepEqual(
    c.get(result, "/blocked").value,
    []
  );
  assert.deepEqual(
    c.get(result, "/rows/0/blocked").value,
    false
  );
});

test("version-sunset: invalid date", () => {
  const input = {
    "asOf": "2026-04-31",
    "versions": []
  };
  assert.throws(
    () => registry.execute("version-sunset", input),
    new RegExp("date", "i")
  );
});

test("version-sunset: distinct consumer count", () => {
  const input = {
    "asOf": "2026-12-30",
    "versions": [
      {
        "version": "v1",
        "sunset": null,
        "consumers": [
          "web",
          "web"
        ]
      }
    ]
  };
  assert.throws(
    () => registry.execute("version-sunset", input),
    new RegExp("unique", "i")
  );
});

test("version-sunset: sunset today", () => {
  const input = {
    "asOf": "2026-12-30",
    "versions": [
      {
        "version": "v1",
        "sunset": "2026-12-30",
        "consumers": [
          "web"
        ]
      }
    ]
  };
  const result = registry.execute("version-sunset", input);
  assert.deepEqual(
    c.get(result, "/blocked").value,
    [
      "v1"
    ]
  );
  assert.deepEqual(
    c.get(result, "/rows/0/days").value,
    0
  );
});

test("dependency-impact: requires changed", () => {
  const input = {
    "edges": [
      {
        "consumer": "web",
        "provider": "api"
      },
      {
        "consumer": "mobile",
        "provider": "api"
      },
      {
        "consumer": "portal",
        "provider": "web"
      }
    ]
  };
  assert.throws(
    () => registry.execute("dependency-impact", input),
    /missing changed/i
  );
});

test("dependency-impact: requires edges", () => {
  const input = {
    "changed": [
      "api"
    ]
  };
  assert.throws(
    () => registry.execute("dependency-impact", input),
    /missing edges/i
  );
});

test("dependency-impact: example is deterministic and non-mutating", () => {
  const input = {
    "changed": [
      "api"
    ],
    "edges": [
      {
        "consumer": "web",
        "provider": "api"
      },
      {
        "consumer": "mobile",
        "provider": "api"
      },
      {
        "consumer": "portal",
        "provider": "web"
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("dependency-impact", input);
  const second = registry.execute("dependency-impact", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("dependency-impact: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("dependency-impact", input),
      /must be an object/i
    );
  }
});

test("consumer-coverage: requires expected", () => {
  const input = {
    "verified": [
      {
        "consumer": "web",
        "contract": "orders"
      }
    ]
  };
  assert.throws(
    () => registry.execute("consumer-coverage", input),
    /missing expected/i
  );
});

test("consumer-coverage: requires verified", () => {
  const input = {
    "expected": [
      {
        "consumer": "web",
        "contract": "orders"
      },
      {
        "consumer": "mobile",
        "contract": "orders"
      }
    ]
  };
  assert.throws(
    () => registry.execute("consumer-coverage", input),
    /missing verified/i
  );
});

test("consumer-coverage: example is deterministic and non-mutating", () => {
  const input = {
    "expected": [
      {
        "consumer": "web",
        "contract": "orders"
      },
      {
        "consumer": "mobile",
        "contract": "orders"
      }
    ],
    "verified": [
      {
        "consumer": "web",
        "contract": "orders"
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("consumer-coverage", input);
  const second = registry.execute("consumer-coverage", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("consumer-coverage: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("consumer-coverage", input),
      /must be an object/i
    );
  }
});

test("dependency-cycle: requires edges", () => {
  const input = {};
  assert.throws(
    () => registry.execute("dependency-cycle", input),
    /missing edges/i
  );
});

test("dependency-cycle: example is deterministic and non-mutating", () => {
  const input = {
    "edges": [
      {
        "consumer": "a",
        "provider": "b"
      },
      {
        "consumer": "b",
        "provider": "a"
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("dependency-cycle", input);
  const second = registry.execute("dependency-cycle", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("dependency-cycle: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("dependency-cycle", input),
      /must be an object/i
    );
  }
});

test("version-sunset: requires asOf", () => {
  const input = {
    "versions": [
      {
        "version": "v1",
        "sunset": "2026-12-31",
        "consumers": [
          "web"
        ]
      },
      {
        "version": "v2",
        "sunset": null,
        "consumers": [
          "mobile"
        ]
      }
    ]
  };
  assert.throws(
    () => registry.execute("version-sunset", input),
    /missing asOf/i
  );
});

test("version-sunset: requires versions", () => {
  const input = {
    "asOf": "2026-12-30"
  };
  assert.throws(
    () => registry.execute("version-sunset", input),
    /missing versions/i
  );
});

test("version-sunset: example is deterministic and non-mutating", () => {
  const input = {
    "asOf": "2026-12-30",
    "versions": [
      {
        "version": "v1",
        "sunset": "2026-12-31",
        "consumers": [
          "web"
        ]
      },
      {
        "version": "v2",
        "sunset": null,
        "consumers": [
          "mobile"
        ]
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("version-sunset", input);
  const second = registry.execute("version-sunset", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("version-sunset: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("version-sunset", input),
      /must be an object/i
    );
  }
});
