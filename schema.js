const contracts = (() => {
  const types = ["null","object","array","boolean","string","number","integer"];
  const kind = x => x === null ? "null" : Array.isArray(x) ? "array" : typeof x;
  const pointer = (path,key) => path+"/"+String(key).replaceAll("~","~0").replaceAll("/","~1");
  const keywords = ["type","title","description"];

  function check(rule, path = "") {
    const fail = key => { throw Error("Invalid or unsupported rule at "+pointer(path,key)); };
    if (kind(rule) !== "object") throw Error("Expected a schema object at "+(path || "root"));
    for (const key of Object.keys(rule)) if (!keywords.includes(key)) fail(key);
    if ("type" in rule && !types.includes(rule.type)) fail("type");
    for (const key of ["title","description"]) {
      if (key in rule && typeof rule[key] !== "string") fail(key);
    }
  }

  function validate(schema, value) {
    check(schema);
    const issues = [];
    function visit(rule, data, path) {
      const issue = (keyword,message,at=path) => issues.push({path:at,keyword,message});
      if (rule.type && rule.type !== kind(data) && !(rule.type === "integer" && Number.isInteger(data))) {
        return issue("type","Expected "+rule.type+", received "+kind(data));
      }
    }
    visit(schema,value,"");
    return issues;
  }
  return {validate,check};
})();
if (typeof module !== "undefined") module.exports = contracts;
