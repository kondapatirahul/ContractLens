(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ContractCore = api;
})(globalThis, function () {
  "use strict";
  const LIMIT = 1_000_000;
  const MAX_NODES = 25000;
  const MAX_DEPTH = 48;
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

  function fail(message) {
    throw new Error(message);
  }

  function kind(value) {
    if (value === null) return "null";
    if (Array.isArray(value)) return "array";
    return typeof value;
  }

  function object(value, label = "Input") {
    if (kind(value) !== "object") fail(label + " must be an object.");
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) fail(label + " must be JSON.");
    return value;
  }

  function list(value, label = "Value", max = 500) {
    if (!Array.isArray(value) || value.length > max) fail(label + " must be an array of at most " + max + " items.");
    return value;
  }

  function text(value, label = "Value", max = 500, allowEmpty = false) {
    if (typeof value !== "string" || value.length > max || (!allowEmpty && !value.trim())) {
      fail(label + " must be text of at most " + max + " characters.");
    }
    return value;
  }

  function number(value, label = "Value", min = 0, max = 1e9) {
    if (!Number.isFinite(value) || value < min || value > max) fail(label + " is outside the allowed numeric range.");
    return value;
  }

  function integer(value, label = "Value", min = 0, max = 1e9) {
    number(value, label, min, max);
    if (!Number.isSafeInteger(value)) fail(label + " must be a whole number.");
    return value;
  }

  function choice(value, choices, label = "Value") {
    if (!choices.includes(value)) fail(label + " must be one of " + choices.join(", ") + ".");
    return value;
  }

  function jsonGuard(value) {
    // Iterative traversal avoids exhausting the call stack on nested input.
    const stack = [[value, 0]];
    let nodes = 0;
    while (stack.length) {
      const [current, depth] = stack.pop();
      if (++nodes > MAX_NODES || depth > MAX_DEPTH) fail("JSON structure exceeds the supported size or depth.");
      if (Array.isArray(current)) {
        for (const item of current) stack.push([item, depth + 1]);
      } else if (kind(current) === "object") {
        object(current);
        for (const item of Object.values(current)) stack.push([item, depth + 1]);
      } else if (!["string", "number", "boolean", "null"].includes(kind(current)) ||
        (typeof current === "number" && !Number.isFinite(current))) {
        fail("Expected finite JSON values.");
      }
    }
    return value;
  }

  function parse(raw) {
    text(raw, "Input", LIMIT);
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      fail("Input is not valid JSON.");
    }
    return jsonGuard(data);
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function canonical(value) {
    if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
    if (kind(value) !== "object") return JSON.stringify(value);
    return "{" + Object.keys(value).sort().map(key => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
  }

  function equal(a, b) {
    return canonical(a) === canonical(b);
  }

  function pointer(path, key) {
    return path + "/" + String(key).replaceAll("~", "~0").replaceAll("/", "~1");
  }

  function tokens(path) {
    text(path, "JSON Pointer", 4000, true);
    if (!path) return [];
    if (!path.startsWith("/")) fail("JSON Pointer must begin with '/'.");
    return path.slice(1).split("/").map(token => {
      if (/~(?:[^01]|$)/.test(token)) fail("Invalid JSON Pointer escape.");
      return token.replaceAll("~1", "/").replaceAll("~0", "~");
    });
  }

  function get(document, path) {
    let current = document;
    for (const token of tokens(path)) {
      if (Array.isArray(current) && !/^(0|[1-9]\d*)$/.test(token)) return { found: false };
      if (current === null || typeof current !== "object" || !own(current, token)) return { found: false };
      current = current[token];
    }
    return { found: true, value: current };
  }

  function walk(value, callback, path = "") {
    callback(value, path);
    if (Array.isArray(value) || kind(value) === "object") {
      for (const [key, child] of Object.entries(value)) walk(child, callback, pointer(path, key));
    }
  }

  function percentile(values, rank) {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.max(0, Math.ceil(rank * sorted.length) - 1)];
  }

  function round(value, digits = 2) {
    const factor = 10 ** digits;
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }

  function ratio(numerator, denominator) {
    return denominator ? round(100 * numerator / denominator) : null;
  }

  function countBy(rows, key) {
    const counts = new Map();
    for (const row of rows) {
      const name = key(row);
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))
      .map(([label, count]) => ({ label, count }));
  }

  function unique(values, label = "Values") {
    if (new Set(values).size !== values.length) fail(label + " must be unique.");
    return values;
  }

  function fields(value, names, label = "Input") {
    object(value, label);
    for (const name of names) if (!own(value, name)) fail(label + " is missing " + name + ".");
    return value;
  }

  return { LIMIT, MAX_NODES, MAX_DEPTH, fail, kind, own, object, list, text, number, integer,
    choice, jsonGuard, parse, clone, canonical, equal, pointer, tokens, get, walk, percentile,
    round, ratio, countBy, unique, fields };
});
