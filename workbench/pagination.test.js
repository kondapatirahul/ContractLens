const test = require("node:test");
const assert = require("node:assert/strict");
const tools = require("./tools/pagination");
const c = require("./core");
const registry = require("./registry");
registry.register(tools);

test("offset-audit: gap", () => {
  const input = {
    "pages": [
      {
        "offset": 1,
        "ids": [
          "a"
        ],
        "total": 2
      }
    ]
  };
  const result = registry.execute("offset-audit", input);
  assert.deepEqual(
    c.get(result, "/issues/0/kind").value,
    "gap"
  );
  assert.deepEqual(
    c.get(result, "/complete").value,
    false
  );
});

test("offset-audit: complete page", () => {
  const input = {
    "pages": [
      {
        "offset": 0,
        "ids": [
          "a"
        ],
        "total": 1
      }
    ]
  };
  const result = registry.execute("offset-audit", input);
  assert.deepEqual(
    c.get(result, "/complete").value,
    true
  );
});

test("offset-audit: overlap and duplicate", () => {
  const input = {
    "pages": [
      {
        "offset": 0,
        "ids": [
          "a"
        ],
        "total": 2
      },
      {
        "offset": 0,
        "ids": [
          "a"
        ],
        "total": 2
      }
    ]
  };
  const result = registry.execute("offset-audit", input);
  assert.deepEqual(
    c.get(result, "/issues/0/kind").value,
    "overlap"
  );
  assert.deepEqual(
    c.get(result, "/issues/1/kind").value,
    "duplicate ID"
  );
});

test("cursor-audit: unfinished", () => {
  const input = {
    "pages": [
      {
        "cursor": null,
        "next": "x"
      }
    ]
  };
  const result = registry.execute("cursor-audit", input);
  assert.deepEqual(
    c.get(result, "/complete").value,
    false
  );
  assert.deepEqual(
    c.get(result, "/next").value,
    "x"
  );
});

test("cursor-audit: cycle", () => {
  const input = {
    "pages": [
      {
        "cursor": null,
        "next": "x"
      },
      {
        "cursor": "x",
        "next": "x"
      }
    ]
  };
  const result = registry.execute("cursor-audit", input);
  assert.deepEqual(
    c.get(result, "/issues/0/kind").value,
    "cycle"
  );
});

test("cursor-audit: missing next", () => {
  const input = {
    "pages": [
      {
        "cursor": null
      }
    ]
  };
  assert.throws(
    () => registry.execute("cursor-audit", input),
    new RegExp("required", "i")
  );
});

test("page-order: cross page inversion", () => {
  const input = {
    "direction": "asc",
    "pages": [
      [
        1,
        3
      ],
      [
        2
      ]
    ]
  };
  const result = registry.execute("page-order", input);
  assert.deepEqual(
    c.get(result, "/sorted").value,
    false
  );
  assert.deepEqual(
    c.get(result, "/inversions/0/current/page").value,
    1
  );
});

test("page-order: descending with ties", () => {
  const input = {
    "direction": "desc",
    "pages": [
      [
        3,
        3
      ],
      [
        1
      ]
    ]
  };
  const result = registry.execute("page-order", input);
  assert.deepEqual(
    c.get(result, "/sorted").value,
    true
  );
});

test("page-order: mixed types", () => {
  const input = {
    "direction": "asc",
    "pages": [
      [
        1,
        "a"
      ]
    ]
  };
  assert.throws(
    () => registry.execute("page-order", input),
    new RegExp("mixed", "i")
  );
});

test("page-total-review: exact count", () => {
  const input = {
    "pages": [
      {
        "total": 2,
        "ids": [
          "a",
          "b"
        ]
      }
    ]
  };
  const result = registry.execute("page-total-review", input);
  assert.deepEqual(
    c.get(result, "/exact").value,
    true
  );
  assert.deepEqual(
    c.get(result, "/declared").value,
    2
  );
});

test("page-total-review: duplicate record", () => {
  const input = {
    "pages": [
      {
        "total": 1,
        "ids": [
          "a",
          "a"
        ]
      }
    ]
  };
  const result = registry.execute("page-total-review", input);
  assert.deepEqual(
    c.get(result, "/exact").value,
    false
  );
  assert.deepEqual(
    c.get(result, "/duplicates").value,
    [
      "a"
    ]
  );
});

test("page-total-review: snapshot drift", () => {
  const input = {
    "pages": [
      {
        "total": 2,
        "ids": [
          "a"
        ],
        "snapshot": "one"
      },
      {
        "total": 2,
        "ids": [
          "b"
        ],
        "snapshot": "two"
      }
    ]
  };
  const result = registry.execute("page-total-review", input);
  assert.deepEqual(
    c.get(result, "/consistentSnapshots").value,
    false
  );
  assert.deepEqual(
    c.get(result, "/exact").value,
    false
  );
});

test("page-total-review: total mismatch", () => {
  const input = {
    "pages": [
      {
        "total": 1,
        "ids": [
          "a"
        ]
      },
      {
        "total": 2,
        "ids": [
          "b"
        ]
      }
    ]
  };
  const result = registry.execute("page-total-review", input);
  assert.deepEqual(
    c.get(result, "/declared").value,
    null
  );
  assert.deepEqual(
    c.get(result, "/consistentTotals").value,
    false
  );
});

test("page-total-review: empty collection", () => {
  const input = {
    "pages": []
  };
  const result = registry.execute("page-total-review", input);
  assert.deepEqual(
    c.get(result, "/distinct").value,
    0
  );
  assert.deepEqual(
    c.get(result, "/exact").value,
    false
  );
});

test("offset-audit: requires pages", () => {
  const input = {};
  assert.throws(
    () => registry.execute("offset-audit", input),
    /missing pages/i
  );
});

test("offset-audit: example is deterministic and non-mutating", () => {
  const input = {
    "pages": [
      {
        "offset": 0,
        "ids": [
          "a",
          "b"
        ],
        "total": 3
      },
      {
        "offset": 2,
        "ids": [
          "c"
        ],
        "total": 3
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("offset-audit", input);
  const second = registry.execute("offset-audit", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("offset-audit: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("offset-audit", input),
      /must be an object/i
    );
  }
});

test("cursor-audit: requires pages", () => {
  const input = {};
  assert.throws(
    () => registry.execute("cursor-audit", input),
    /missing pages/i
  );
});

test("cursor-audit: example is deterministic and non-mutating", () => {
  const input = {
    "pages": [
      {
        "cursor": null,
        "next": "p2"
      },
      {
        "cursor": "p2",
        "next": null
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("cursor-audit", input);
  const second = registry.execute("cursor-audit", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("cursor-audit: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("cursor-audit", input),
      /must be an object/i
    );
  }
});

test("page-order: requires direction", () => {
  const input = {
    "pages": [
      [
        1,
        2
      ],
      [
        2,
        5
      ]
    ]
  };
  assert.throws(
    () => registry.execute("page-order", input),
    /missing direction/i
  );
});

test("page-order: requires pages", () => {
  const input = {
    "direction": "asc"
  };
  assert.throws(
    () => registry.execute("page-order", input),
    /missing pages/i
  );
});

test("page-order: example is deterministic and non-mutating", () => {
  const input = {
    "direction": "asc",
    "pages": [
      [
        1,
        2
      ],
      [
        2,
        5
      ]
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("page-order", input);
  const second = registry.execute("page-order", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("page-order: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("page-order", input),
      /must be an object/i
    );
  }
});

test("page-total-review: requires pages", () => {
  const input = {};
  assert.throws(
    () => registry.execute("page-total-review", input),
    /missing pages/i
  );
});

test("page-total-review: example is deterministic and non-mutating", () => {
  const input = {
    "pages": [
      {
        "total": 3,
        "ids": [
          "a",
          "b"
        ],
        "snapshot": "v1"
      },
      {
        "total": 3,
        "ids": [
          "c"
        ],
        "snapshot": "v1"
      }
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("page-total-review", input);
  const second = registry.execute("page-total-review", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("page-total-review: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("page-total-review", input),
      /must be an object/i
    );
  }
});
