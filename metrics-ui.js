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
el("metricMode").onchange = el("partialRuns").onchange = el("caseFilter").oninput = drawMetrics;
window.addEventListener("hashchange",drawMetrics);
drawMetrics();
