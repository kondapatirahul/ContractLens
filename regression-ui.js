function readSuite() {
  let data;
  try { data = JSON.parse(el("suiteInput").value); }
  catch { throw Error("Enter valid suite JSON."); }
  return regression.checkSuite(data);
}
function suiteMessage(message) {
  el("suiteNote").textContent = message;
}
let performanceRuns = [];
function recordRun(report) {
  performanceRuns = metrics.remember(performanceRuns,metrics.capture(report));
  el("metricMode").value = report.mode;
  if (location.hash === "#performance") drawMetrics();
}
let lastRun;
el("exportRun").onclick = () => downloadJson("regression-results.json",lastRun);
function clearRun() {
  el("runTargets").hidden = true;
  lastRun = null;
  el("exportRun").disabled = true;
  el("suiteFilter").value = "all";
  el("suiteControls").hidden = true;
  el("suiteFilterStatus").textContent = "";
  el("suiteResults").replaceChildren();
  suiteMessage("");
}
el("suiteInput").oninput = clearRun;
function renderSuiteResults() {
  const container = el("suiteResults");
  container.replaceChildren();
  const status = el("suiteFilterStatus");
  if (!lastRun) {
    status.textContent = "";
    return;
  }
  const mode = el("suiteFilter").value || "all";
  const visible = regression.filterResults(lastRun.results,mode);
  for (const row of visible) {
    const item = document.createElement("article");
    const title = document.createElement("strong");
    title.className = row.failures.length ? "failure" : "success";
    title.textContent = (row.failures.length ? "FAIL" : "PASS")+" / "+row.name+" / "+(row.status ?? "No response")+" / "+row.ms+" ms";
    item.append(title);
    for (const reason of row.failures.slice(0,50)) {
      const line = document.createElement("div");
      line.textContent = reason;
      item.append(line);
    }
    if (row.failures.length>50) item.append("Showing the first 50 failures.");
    container.append(item);
  }
  if (!visible.length) {
    status.textContent = mode === "failed"
      ? "No failed cases."
      : mode === "passed"
        ? "No passed cases."
        : "No regression cases.";
  } else if (mode !== "all") {
    status.textContent = "Showing "+visible.length+" of "+lastRun.results.length+" cases";
  } else {
    status.textContent = "";
  }
}
el("suiteFilter").onchange = renderSuiteResults;
function reviewSuite(results) {
  clearRun();
  const totals = regression.summary(results);
  lastRun = {mode:"offline",summary:totals,results};
  el("exportRun").disabled = false;
  el("suiteControls").hidden = false;
  renderSuiteResults();
  suiteMessage(totals.passed+" passed / "+totals.failed+" failed / "+totals.elapsedMs+" ms combined");
}
el("runOffline").onclick = () => {
  clearRun();
  try { reviewSuite(regression.offline(readSuite())); recordRun(lastRun); }
  catch (error) { suiteMessage(error.message); }
};
el("exampleSuite").onclick = () => {
  if (el("suiteInput").value && !confirm("Replace the current suite?")) return;
  clearRun();
  const example = [{"name": "Orders", "status": 200, "maxMs": 500, "schema": {"type": "array", "items": {"type": "object", "required": ["id"], "properties": {"id": {"type": "integer"}}}}, "fixture": {"status": 200, "ms": 82, "body": [{"id": 1}]}}, {"name": "Missing order", "status": 404, "schema": {"required": ["error"], "type": "object"}, "fixture": {"status": 404, "ms": 38, "body": {"error": "Missing"}}}];
  el("suiteInput").value = JSON.stringify(example,null,2);
  suiteMessage("Example loaded.");
};

el("writeSuite").onclick = () => {
  try {
    const suite = readSuite();
    if (confirm("Save suite including all fixture data? Check for sensitive values first.")) downloadJson("suite.json",suite);
  } catch (error) { suiteMessage(error.message); }
};
el("readSuiteFile").onclick = () => el("suiteFile").click();
el("suiteFile").onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size>2000000) throw Error("Limit suite imports to 2 MB.");
    const data = regression.checkSuite(JSON.parse(await file.text()));
    if (el("suiteInput").value && !confirm("Replace the current suite?")) return;
    clearRun();
    el("suiteInput").value = JSON.stringify(data,null,2);
    suiteMessage("Imported "+data.length+" cases.");
  } catch (error) { suiteMessage(error.message); }
  finally { event.target.value = ""; }
};

async function livePlan() {
  const group = el("groupFilter").value;
  const rows = await workspace("templates");
  return regression.plan(readSuite(),rows,group,raw=>{
    const env = raw.includes("{{") ? library.environment("Current",el("envBase").value,el("envValues").value) : null;
    return client.endpoint(library.resolve(raw,env));
  });
}
function showTargets(plan) {
  el("runTargets").textContent = plan.map(({rule,url})=>rule.name+" / GET "+url).join("\n");
  el("runTargets").hidden = false;
}
el("previewRun").onclick = async () => {
  clearRun();
  try { showTargets(await livePlan()); }
  catch (error) { suiteMessage(error.message); }
};

let activeRun;
el("stopRun").onclick = () => activeRun?.stop();
el("startRun").onclick = async () => {
  clearRun();
  const controls = Array.from(el("regressionPanel").querySelectorAll("button,textarea,input"))
    .filter(control=>control.id!=="stopRun" && control.id!=="exportRun");
  controls.forEach(control=>control.disabled=true);
  try {
    const plan = await livePlan();
    showTargets(plan);
    if (!confirm("Send "+plan.length+" GET requests to these destinations?\n"+el("runTargets").textContent)) return;
    el("stopRun").disabled = false;
    activeRun = regression.batch(plan,input=>client.start(input),(done,total,name)=>{
      suiteMessage("Running "+(done+1)+" of "+total+" / "+name);
    });
    const outcome = await activeRun.promise;
    reviewSuite(outcome.results);
    lastRun.mode = "live";
    lastRun.stopped = outcome.stopped;
    lastRun.planned = outcome.planned;
    recordRun(lastRun);
    if (outcome.stopped) suiteMessage("Stopped after "+outcome.results.length+" of "+outcome.planned+" cases. Results are partial.");
  } catch (error) { suiteMessage(error.message); }
  finally {
    activeRun = null;
    el("stopRun").disabled = true;
    controls.forEach(control=>control.disabled=false);
  }
};
