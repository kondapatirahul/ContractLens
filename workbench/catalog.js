const registry = require("./registry");

registry.register(require("./tools/pointers"));
registry.register(require("./tools/semantic"));
registry.register(require("./tools/schemas"));
registry.register(require("./tools/http_requests"));
registry.register(require("./tools/response_policy"));
module.exports = registry;
