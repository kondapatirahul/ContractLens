const test = require("node:test");
const assert = require("node:assert/strict");
const tools = require("./tools/redaction");
const c = require("./core");
const registry = require("./registry");
registry.register(tools);

test("redact-fields: nested case-insensitive match", () => {
  const input = {
    "document": {
      "Token": "x",
      "items": [
        {
          "token": "y",
          "id": 1
        }
      ]
    },
    "keys": [
      "token"
    ]
  };
  const result = registry.execute("redact-fields", input);
  assert.deepEqual(
    c.get(result, "/document/Token").value,
    "[REDACTED]"
  );
  assert.deepEqual(
    c.get(result, "/document/items/0/token").value,
    "[REDACTED]"
  );
  assert.deepEqual(
    c.get(result, "/count").value,
    2
  );
});

test("redact-fields: parent redact only", () => {
  const input = {
    "document": {
      "private": {
        "secret": "x"
      }
    },
    "keys": [
      "private",
      "secret"
    ]
  };
  const result = registry.execute("redact-fields", input);
  assert.deepEqual(
    c.get(result, "/count").value,
    1
  );
  assert.deepEqual(
    c.get(result, "/paths").value,
    [
      "/private"
    ]
  );
});

test("redact-fields: empty keys", () => {
  const input = {
    "document": {
      "id": 1
    },
    "keys": []
  };
  const result = registry.execute("redact-fields", input);
  assert.deepEqual(
    c.get(result, "/document/id").value,
    1
  );
  assert.deepEqual(
    c.get(result, "/count").value,
    0
  );
});

test("credential-key-review: matches without values", () => {
  const input = {
    "document": {
      "password": "synthetic",
      "token": null
    }
  };
  const result = registry.execute("credential-key-review", input);
  assert.deepEqual(
    c.get(result, "/findings/0/path").value,
    "/password"
  );
  assert.deepEqual(
    c.get(result, "/findings/1/empty").value,
    true
  );
  assert.deepEqual(
    c.get(result, "/count").value,
    2
  );
});

test("credential-key-review: nested array", () => {
  const input = {
    "document": [
      {
        "api_key": "x"
      }
    ]
  };
  const result = registry.execute("credential-key-review", input);
  assert.deepEqual(
    c.get(result, "/findings/0/path").value,
    "/0/api_key"
  );
});

test("credential-key-review: ordinary fields", () => {
  const input = {
    "document": {
      "tokenCount": 2
    }
  };
  const result = registry.execute("credential-key-review", input);
  assert.deepEqual(
    c.get(result, "/count").value,
    0
  );
});

test("field-projection: null versus missing", () => {
  const input = {
    "document": {
      "a": null
    },
    "paths": [
      "/a",
      "/b"
    ]
  };
  const result = registry.execute("field-projection", input);
  assert.deepEqual(
    c.get(result, "/included/0/value").value,
    null
  );
  assert.deepEqual(
    c.get(result, "/missing").value,
    [
      "/b"
    ]
  );
});

test("field-projection: reject parent object", () => {
  const input = {
    "document": {
      "a": {
        "b": 1
      }
    },
    "paths": [
      "/a"
    ]
  };
  assert.throws(
    () => registry.execute("field-projection", input),
    new RegExp("scalar", "i")
  );
});

test("field-projection: duplicate path", () => {
  const input = {
    "document": {
      "a": 1
    },
    "paths": [
      "/a",
      "/a"
    ]
  };
  assert.throws(
    () => registry.execute("field-projection", input),
    new RegExp("duplicate|unique", "i")
  );
});

test("header-redaction: multiple cookie headers", () => {
  const input = {
    "headers": [
      {
        "name": "Set-Cookie",
        "value": "one=x"
      },
      {
        "name": "set-cookie",
        "value": "two=y"
      }
    ],
    "additional": []
  };
  const result = registry.execute("header-redaction", input);
  assert.deepEqual(
    c.get(result, "/count").value,
    2
  );
  assert.deepEqual(
    c.get(result, "/headers/0/value").value,
    "[REDACTED]"
  );
  assert.deepEqual(
    c.get(result, "/headers/1/value").value,
    "[REDACTED]"
  );
});

test("header-redaction: configured names are case insensitive", () => {
  const input = {
    "headers": [
      {
        "name": "X-Internal",
        "value": "example"
      },
      {
        "name": "Content-Type",
        "value": "application/json"
      }
    ],
    "additional": [
      "x-internal"
    ]
  };
  const result = registry.execute("header-redaction", input);
  assert.deepEqual(
    c.get(result, "/headers/0/value").value,
    "[REDACTED]"
  );
  assert.deepEqual(
    c.get(result, "/headers/1/value").value,
    "application/json"
  );
});

test("header-redaction: invalid name", () => {
  const input = {
    "headers": [
      {
        "name": "x header",
        "value": "invalid"
      }
    ],
    "additional": []
  };
  assert.throws(
    () => registry.execute("header-redaction", input),
    new RegExp("header name", "i")
  );
});

test("header-redaction: reject header newline", () => {
  const input = {
    "headers": [
      {
        "name": "x",
        "value": "a\nb"
      }
    ],
    "additional": []
  };
  assert.throws(
    () => registry.execute("header-redaction", input),
    new RegExp("line break", "i")
  );
});

test("header-redaction: no headers", () => {
  const input = {
    "headers": [],
    "additional": []
  };
  const result = registry.execute("header-redaction", input);
  assert.deepEqual(
    c.get(result, "/headers").value,
    []
  );
  assert.deepEqual(
    c.get(result, "/count").value,
    0
  );
});

test("redact-fields: requires document", () => {
  const input = {
    "keys": [
      "token"
    ]
  };
  assert.throws(
    () => registry.execute("redact-fields", input),
    /missing document/i
  );
});

test("redact-fields: requires keys", () => {
  const input = {
    "document": {
      "token": "example",
      "nested": {
        "Token": "sample",
        "id": 1
      }
    }
  };
  assert.throws(
    () => registry.execute("redact-fields", input),
    /missing keys/i
  );
});

test("redact-fields: example is deterministic and non-mutating", () => {
  const input = {
    "document": {
      "token": "example",
      "nested": {
        "Token": "sample",
        "id": 1
      }
    },
    "keys": [
      "token"
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("redact-fields", input);
  const second = registry.execute("redact-fields", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("redact-fields: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("redact-fields", input),
      /must be an object/i
    );
  }
});

test("credential-key-review: requires document", () => {
  const input = {};
  assert.throws(
    () => registry.execute("credential-key-review", input),
    /missing document/i
  );
});

test("credential-key-review: example is deterministic and non-mutating", () => {
  const input = {
    "document": {
      "access_token": "synthetic",
      "profile": {
        "email": "demo@example.test"
      }
    }
  };
  const before = structuredClone(input);
  const first = registry.execute("credential-key-review", input);
  const second = registry.execute("credential-key-review", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("credential-key-review: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("credential-key-review", input),
      /must be an object/i
    );
  }
});

test("field-projection: requires document", () => {
  const input = {
    "paths": [
      "/id",
      "/user/name"
    ]
  };
  assert.throws(
    () => registry.execute("field-projection", input),
    /missing document/i
  );
});

test("field-projection: requires paths", () => {
  const input = {
    "document": {
      "id": 1,
      "user": {
        "name": "sample",
        "token": "synthetic"
      }
    }
  };
  assert.throws(
    () => registry.execute("field-projection", input),
    /missing paths/i
  );
});

test("field-projection: example is deterministic and non-mutating", () => {
  const input = {
    "document": {
      "id": 1,
      "user": {
        "name": "sample",
        "token": "synthetic"
      }
    },
    "paths": [
      "/id",
      "/user/name"
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("field-projection", input);
  const second = registry.execute("field-projection", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("field-projection: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("field-projection", input),
      /must be an object/i
    );
  }
});

test("header-redaction: requires headers", () => {
  const input = {
    "additional": [
      "x-internal-key"
    ]
  };
  assert.throws(
    () => registry.execute("header-redaction", input),
    /missing headers/i
  );
});

test("header-redaction: requires additional", () => {
  const input = {
    "headers": [
      {
        "name": "Authorization",
        "value": "synthetic"
      },
      {
        "name": "Accept",
        "value": "application/json"
      },
      {
        "name": "Set-Cookie",
        "value": "session=example"
      }
    ]
  };
  assert.throws(
    () => registry.execute("header-redaction", input),
    /missing additional/i
  );
});

test("header-redaction: example is deterministic and non-mutating", () => {
  const input = {
    "headers": [
      {
        "name": "Authorization",
        "value": "synthetic"
      },
      {
        "name": "Accept",
        "value": "application/json"
      },
      {
        "name": "Set-Cookie",
        "value": "session=example"
      }
    ],
    "additional": [
      "x-internal-key"
    ]
  };
  const before = structuredClone(input);
  const first = registry.execute("header-redaction", input);
  const second = registry.execute("header-redaction", input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.doesNotThrow(() => c.jsonGuard(first));
});

test("header-redaction: rejects invalid root values", () => {
  for (const input of [null, [], 7, false, "invalid"]) {
    assert.throws(
      () => registry.execute("header-redaction", input),
      /must be an object/i
    );
  }
});
