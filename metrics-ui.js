function metricNode(tag,text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
function selectedRuns() {
  return metrics.select(performanceRuns,el("metricMode").value,el("partialRuns").checked,el("caseFilter").value);
}
function latency(ms) { return ms === null ? "N/A" : ms+" ms"; }
function drawMetrics() {
  const runs = selectedRuns();
  const rows = runs.flatMap(run=>run.rows);
  const stats = metrics.measure(rows);
  const source = el("metricMode").value === "live" ? "Measured responses" : "Fixture values only";
  el("metricNote").textContent = rows.length
    ? source+" / "+runs.length+" runs / "+stats.total+" checks / "+stats.measured+" timings"
    : "No matching samples. Run a suite or change the filters.";
  const breakdown = el("caseStats");
  breakdown.replaceChildren();
  const threshold = el("metricBudget").valueAsNumber;
  const valid = Number.isFinite(threshold) && threshold>=0;
  const items = valid ? metrics.budget(rows,threshold) : metrics.cases(rows);
  el("budgetNote").textContent = valid
    ? items.filter(item=>item.verdict==="Over").length+" cases over budget. This does not change test results."
    : "Enter a nonnegative budget to compare cases.";
  for (const item of metrics.sortCases(items,el("metricSort").value)) {
    const row = breakdown.insertRow();
    if (item.verdict==="Over") row.className = "warn";
    for (const value of [item.name,item.total,item.failed,item.measured,latency(item.p95),item.verdict || "N/A"]) {
      row.insertCell().textContent = value;
    }
  }
  const trend = el("runTrend");
  trend.replaceChildren();
  const points = runs.map(run=>({...run,p95:metrics.measure(run.rows).p95})).reverse();
  const scale = Math.max(1,...points.map(point=>point.p95 || 0));
  for (const point of points) {
    const line = document.createElement("div");
    const label = (point.imported ? "Imported " : "")+new Date(point.at).toLocaleString()+(point.partial ? " (partial)" : "");
    const bar = document.createElement("progress");
    bar.max = scale;
    bar.value = point.p95 || 0;
    bar.setAttribute("aria-label",label+" P95 "+latency(point.p95));
    line.append(metricNode("span",label),bar,metricNode("strong",latency(point.p95)));
    trend.append(line);
  }
  const mix = el("statusMix");
  mix.replaceChildren();
  for (const [code,count] of metrics.statuses(rows)) mix.append(metricNode("strong",code+" ("+count+")"));
  const cards = el("metricCards");
  cards.replaceChildren();
  for (const [label,value] of [
    ["P50",latency(stats.p50)],["P95",latency(stats.p95)],["Slowest",latency(stats.maximum)],
    ["Pass rate",stats.passRate===null ? "N/A" : stats.passRate.toFixed(1)+"%"],
    ["Failed",stats.failed],["No response",stats.missing]
  ]) {
    const card = document.createElement("article");
    card.append(metricNode("small",label),metricNode("strong",value));
    cards.append(card);
  }
}
el("metricBudget").oninput = el("metricMode").onchange = el("partialRuns").onchange = el("caseFilter").oninput = el("metricSort").onchange = drawMetrics;
window.addEventListener("hashchange",drawMetrics);
drawMetrics();

el("readMetrics").onclick = () => el("metricFile").click();
el("metricFile").onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size>5000000) throw Error("Use a regression report smaller than 5 MB.");
    const report = JSON.parse(await file.text());
    const run = metrics.capture(report);
    if (!run.rows.length) throw Error("No completed checks in this report.");
    run.imported = true;
    performanceRuns = metrics.remember(performanceRuns,run);
    el("metricMode").value = run.mode;
    el("partialRuns").checked = run.partial;
    el("caseFilter").value = "";
    drawMetrics();
  } catch (error) { el("metricNote").textContent = error.message; }
  finally { event.target.value = ""; }
};

function performanceReport() {
  const runs = selectedRuns();
  const rows = runs.flatMap(run=>run.rows);
  const threshold = el("metricBudget").valueAsNumber;
  if (!rows.length) throw Error("No samples to export.");
    const data = {
      source:el("metricMode").value,
      includesPartial:el("partialRuns").checked,
      caseFilter:el("caseFilter").value,
      thresholdMs:threshold,
      summary:metrics.measure(rows),
      statuses:metrics.statuses(rows),
      cases:metrics.budget(rows,threshold),
      runs:runs.map(run=>({recordedAt:new Date(run.at).toISOString(),imported:!!run.imported,
        partial:run.partial,...metrics.measure(run.rows)}))
    };
  return data;
}
el("exportMetrics").onclick = () => {
  try {
    downloadJson("performance.json",performanceReport());
  } catch (error) { el("metricNote").textContent = error.message; }
};

el("clearMetrics").onclick = () => {
  if (!confirm("Clear all live and offline performance samples from this tab?")) return;
  performanceRuns = [];
  drawMetrics();
};
