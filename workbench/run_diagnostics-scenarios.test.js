const test = require("node:test");
const assert = require("node:assert/strict");
const registry = require("./catalog");
const c = require("./core");
const cases = require("./scenarios/run_diagnostics.json");
for (const scenario of cases) {
  test(scenario.tool + " scenario: " + scenario.scenario, () => {
    const result = registry.execute(scenario.tool, scenario.input);
    for (const [path, value] of Object.entries(scenario.expect)) {
      assert.deepEqual(c.get(result, path).value, value, path);
    }
  });
}
