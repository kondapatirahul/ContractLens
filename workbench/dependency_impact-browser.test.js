const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const nodeRegistry = require("./catalog");
const fixtures = require("./scenarios/dependency_impact.json");
const context = vm.createContext({ URL, TextEncoder });
const load = file => vm.runInContext(
  fs.readFileSync(path.join(__dirname, file), "utf8"),
  context,
  { filename: file }
);
load("core.js");
load("registry.js");
load("tools/dependency_impact.js");
for (const fixture of fixtures) {
  test(fixture.tool + " browser parity: " + fixture.scenario, () => {
    const inputText = JSON.stringify(fixture.input);
    const browserResult = vm.runInContext(
      "JSON.stringify(ContractWorkbench.execute(" +
        JSON.stringify(fixture.tool) + ", JSON.parse(" +
        JSON.stringify(inputText) + ")))",
      context
    );
    assert.deepEqual(
      JSON.parse(browserResult),
      JSON.parse(JSON.stringify(nodeRegistry.execute(fixture.tool, fixture.input)))
    );
  });
}
test("browser catalog includes every fixture tool", () => {
  const browserIds = JSON.parse(vm.runInContext(
    "JSON.stringify(ContractWorkbench.catalog().map(tool => tool.id))",
    context
  ));
  for (const fixture of fixtures) {
    assert.ok(browserIds.includes(fixture.tool));
  }
});
