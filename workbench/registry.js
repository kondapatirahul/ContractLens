(function (root, factory) {
  const core = typeof module !== "undefined" && module.exports ? require("./core") : root.ContractCore;
  const api = factory(core);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ContractWorkbench = api;
})(globalThis, function (core) {
  const tools = new Map();
  function register(items) {
    for (const item of items) {
      if (!/^[a-z][a-z0-9-]{2,60}$/.test(item.id) || tools.has(item.id) || typeof item.run !== "function") {
        throw new Error("Invalid or duplicate tool: " + item.id);
      }
      tools.set(item.id, item);
    }
  }
  function catalog() {
    return [...tools.values()].map(({id, title, description, group, example}) => ({
      id, title, description, group, example: core.clone(example)
    }));
  }
  function execute(id, input) {
    const tool = tools.get(id);
    if (!tool) throw new Error("Unknown tool.");
    core.jsonGuard(input);
    core.object(input);
    const output = tool.run(core.clone(input));
    // Bound the response before rendering or saving it.
    core.jsonGuard(output);
    if (JSON.stringify(output).length > core.LIMIT) throw new Error("Result exceeds the export limit.");
    return output;
  }
  return { register, catalog, execute };
});
