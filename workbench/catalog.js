const registry = require("./registry");

registry.register(require("./tools/pointers"));
registry.register(require("./tools/semantic"));
registry.register(require("./tools/schemas"));
registry.register(require("./tools/http_requests"));
registry.register(require("./tools/response_policy"));
registry.register(require("./tools/api_inventory"));
registry.register(require("./tools/test_design"));
registry.register(require("./tools/run_diagnostics"));
registry.register(require("./tools/release_gate"));
registry.register(require("./tools/mock_fixtures"));
registry.register(require("./tools/pagination"));
registry.register(require("./tools/performance"));
registry.register(require("./tools/redaction"));
registry.register(require("./tools/dependency_impact"));
registry.register(require("./tools/traceability"));
module.exports = registry;
