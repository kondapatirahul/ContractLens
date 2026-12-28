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
  function evaluate(rule,response) {
    checkCase(rule);
    status(response.status);
    duration(response.ms);
    const failures = [];
    if (response.status !== rule.status) failures.push("Expected HTTP "+rule.status);
    if (response.ms > rule.maxMs) failures.push("Exceeded "+rule.maxMs+" ms");
    if (rule.schema) {
      if (!Object.hasOwn(response,"body")) failures.push("Expected a JSON response");
      else {
        for (const issue of schema.validate(rule.schema,response.body)) {
          failures.push((issue.path || "(root)")+" / "+issue.keyword+" / "+issue.message);
        }
      }
    }
    return {name:rule.name,status:response.status,ms:response.ms,failures};
  }

  function checkSuite(suite) {
    if (!Array.isArray(suite) || suite.length < 1 || suite.length > 50) throw Error("Use an array of 1 to 50 cases.");
    const names = new Set();
    suite.forEach((rule,i)=>{
      try {
        checkCase(rule);
        const key = rule.name.toLowerCase();
        if (names.has(key)) throw Error("Duplicate name: "+rule.name);
        names.add(key);
      } catch (error) { throw Error("Case "+(i+1)+": "+error.message); }
    });
    return suite;
  }

  function offline(suite) {
    return checkSuite(suite).map(rule=>{
      const sample = rule.fixture;
      if (!sample || typeof sample !== "object") throw Error("Missing fixture for "+rule.name);
      for (const key of Object.keys(sample)) {
        if (!["status","ms","body"].includes(key)) throw Error("Unknown fixture field: "+key);
      }
      return evaluate(rule,sample);
    });
  }

  function summary(results) {
    const failed = results.filter(row=>row.failures.length).length;
    return {
      total:results.length,passed:results.length-failed,failed,
      elapsedMs:results.reduce((sum,row)=>sum+row.ms,0)
    };
  }

  function plan(suite,rows,group,resolve) {
    if (!group) throw Error("Choose one collection under Request collections.");
    return checkSuite(suite).map(rule=>{
      const found = rows.filter(row=>row.group.toLowerCase()===group.toLowerCase() &&
        row.name.toLowerCase()===rule.name.toLowerCase());
      if (found.length!==1) throw Error("Expected one saved request named "+rule.name);
      if (found[0].method!=="GET") throw Error("Live tests only support GET: "+rule.name);
      const url = resolve(found[0].url);
      return {rule,url};
    });
  }

  function assess(rule,result) {
    const sample = {status:result.status,ms:result.ms};
    if (rule.schema) {
      try { sample.body = JSON.parse(result.text); }
      catch { /* evaluate reports a missing JSON response */ }
    }
    return evaluate(rule,sample);
  }

  function batch(plan,start,progress=()=>{}) {
    let stopped = false;
    let current;
    async function execute() {
      const results = [];
      for (const {rule,url} of plan) {
        if (stopped) break;
        progress(results.length,plan.length,rule.name);
        try {
          current = start({url,method:"GET"});
          const response = await current.promise;
          if (stopped) break;
          results.push(assess(rule,response));
        } catch (error) {
          if (stopped) break;
          const reason = error.message==="Request timed out." ? error.message : "Request or validation failed.";
          results.push({name:rule.name,status:null,ms:0,failures:[reason]});
        } finally { current = null; }
      }
      return {results,stopped,planned:plan.length};
    }
    return {
      promise:execute(),
      stop() {
        stopped = true;
        current?.cancel();
      }
    };
  }

  function filterResults(results,mode="all") {
    if (mode === "failed") return results.filter(row=>row.failures.length>0);
    if (mode === "passed") return results.filter(row=>row.failures.length===0);
    return results;
  }

  return {checkCase, batch, assess, plan, summary, filterResults, offline, checkSuite, evaluate};
})();
if (typeof module !== "undefined") module.exports = regression;
