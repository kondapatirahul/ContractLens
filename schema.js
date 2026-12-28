const contracts = (() => {
  const types = ["null","object","array","boolean","string","number","integer"];
  const kind = x => x === null ? "null" : Array.isArray(x) ? "array" : typeof x;
  const pointer = (path,key) => path+"/"+String(key).replaceAll("~","~0").replaceAll("/","~1");
  const keywords = ["enum","const","minItems","maxItems","minLength","maxLength","minimum","maximum","items","properties","required","additionalProperties","type","title","description"];

  function canonical(value) {
    if (Array.isArray(value)) return "["+value.map(canonical).join(",")+"]";
    if (kind(value) !== "object") return JSON.stringify(value);
    return "{"+Object.keys(value).sort().map(k=>JSON.stringify(k)+":"+canonical(value[k])).join(",")+"}";
  }

  function check(rule, path = "") {
    const fail = key => { throw Error("Invalid or unsupported rule at "+pointer(path,key)); };
    if (kind(rule) !== "object") throw Error("Expected a schema object at "+(path || "root"));
    for (const key of Object.keys(rule)) if (!keywords.includes(key)) fail(key);
    if ("type" in rule && !types.includes(rule.type)) fail("type");
    for (const key of ["title","description"]) {
      if (key in rule && typeof rule[key] !== "string") fail(key);
    }
    if ("properties" in rule) {
      if (kind(rule.properties) !== "object") fail("properties");
      for (const [key,child] of Object.entries(rule.properties)) check(child,pointer(path+"/properties",key));
    }
    if ("required" in rule) {
      const list = rule.required;
      if (!Array.isArray(list) || list.some(x=>typeof x !== "string") || new Set(list).size !== list.length) fail("required");
    }
    if ("additionalProperties" in rule && typeof rule.additionalProperties !== "boolean") fail("additionalProperties");
    if ("items" in rule) check(rule.items,path+"/items");
    for (const key of ["minimum","maximum"]) {
      if (key in rule && !Number.isFinite(rule[key])) fail(key);
    }
    for (const key of ["minItems","maxItems","minLength","maxLength"]) {
      if (key in rule && (!Number.isSafeInteger(rule[key]) || rule[key]<0)) fail(key);
    }
    if ("enum" in rule && (!Array.isArray(rule.enum) || !rule.enum.length ||
        new Set(rule.enum.map(canonical)).size !== rule.enum.length)) fail("enum");
  }

  function validate(schema, value) {
    check(schema);
    const issues = [];
    function visit(rule, data, path) {
      const issue = (keyword,message,at=path) => issues.push({path:at,keyword,message});
      if (rule.type && rule.type !== kind(data) && !(rule.type === "integer" && Number.isInteger(data))) {
        return issue("type","Expected "+rule.type+", received "+kind(data));
      }
      if (kind(data) === "object") {
        const props = rule.properties || {};
        for (const key of rule.required || []) {
          if (!Object.hasOwn(data,key)) issue("required","Missing required property",pointer(path,key));
        }
        for (const [key,item] of Object.entries(data)) {
          const at = pointer(path,key);
          if (Object.hasOwn(props,key)) visit(props[key],item,at);
          else if (rule.additionalProperties === false) issue("additionalProperties","Unexpected property",at);
        }
      }
      if (Array.isArray(data) && rule.items) {
        data.forEach((item,i)=>visit(rule.items,item,pointer(path,i)));
      }
      if (typeof data === "number") {
        if (data < rule.minimum) issue("minimum","Minimum is "+rule.minimum);
        if (data > rule.maximum) issue("maximum","Maximum is "+rule.maximum);
      }
      if (Array.isArray(data) || typeof data === "string") {
        const suffix = Array.isArray(data) ? "Items" : "Length";
        const n = Array.isArray(data) ? data.length : Array.from(data).length;
        const low = "min"+suffix, high = "max"+suffix;
        if (n < rule[low]) issue(low,"Minimum size is "+rule[low]);
        if (n > rule[high]) issue(high,"Maximum size is "+rule[high]);
      }
      if ("const" in rule && canonical(data) !== canonical(rule.const)) issue("const","Unexpected value");
      if (rule.enum && !rule.enum.some(x=>canonical(x) === canonical(data))) issue("enum","Value outside allowed choices");
    }
    visit(schema,value,"");
    return issues;
  }
  function draft(value) {
    const type = kind(value);
    if (type === "object") {
      const properties = Object.fromEntries(Object.entries(value).map(([key,x])=>[key,draft(x)]));
      return {type,properties,required:Object.keys(value)};
    }
    if (type === "array" && value.length) {
      const items = draft(value[0]);
      if (value.every(x=>validate(items,x).length === 0)) return {type,items};
    }
    return {type};
  }
  function searchIssues(issues, query = "") {
    const needle = query.trim().toLowerCase();
    if (!needle) return issues;
    return issues.filter(issue =>
      (issue.path || "(root)").toLowerCase().includes(needle) ||
      String(issue.message || "").toLowerCase().includes(needle)
    );
  }
  function issueKeywords(issues) {
    return [...new Set(issues.map(issue => issue.keyword).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  }
  function filterIssues(issues, query = "", keyword = "all") {
    const byKeyword = !keyword || keyword === "all"
      ? issues
      : issues.filter(issue => issue.keyword === keyword);
    return searchIssues(byKeyword, query);
  }
  return {validate,check,draft,searchIssues,issueKeywords,filterIssues};
})();
if (typeof module !== "undefined") module.exports = contracts;
