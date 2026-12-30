const registry = require("./registry");

registry.register(require("./tools/pointers"));
module.exports = registry;
