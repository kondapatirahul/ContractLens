const registry = require("./registry");

registry.register(require("./tools/pointers"));
registry.register(require("./tools/semantic"));
registry.register(require("./tools/schemas"));
module.exports = registry;
