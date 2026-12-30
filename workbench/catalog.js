const registry = require("./registry");

registry.register(require("./tools/pointers"));
registry.register(require("./tools/semantic"));
module.exports = registry;
