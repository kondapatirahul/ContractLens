const regression = (() => {
  const schema = typeof module === "undefined" ? contracts : require("./schema");
  function status(value) {
    if (!Number.isInteger(value) || value < 100 || value > 599) throw Error("Expected an HTTP status from 100 to 599.");
  }
  function duration(value) {
    if (!Number.isFinite(value) || value < 0) throw Error("Use nonnegative milliseconds.");
  }
  function checkCase(rule) {
    if (!rule || typeof rule.name !== "string" || !rule.name.trim() ||
        rule.name !== rule.name.trim() || rule.name.length > 60) throw Error("Use a case name of 1-60 characters without outer spaces.");
    for (const key of Object.keys(rule)) {
      if (!["name","status","maxMs","schema","fixture"].includes(key)) throw Error("Unknown case field: "+key);
    }
    status(rule.status);
    if (Object.hasOwn(rule,"maxMs")) duration(rule.maxMs);
    if (Object.hasOwn(rule,"schema")) schema.check(rule.schema);
  }
  return {checkCase};
})();
if (typeof module !== "undefined") module.exports = regression;
