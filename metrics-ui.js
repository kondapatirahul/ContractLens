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
  for (const item of metrics.cases(rows)) {
    const row = breakdown.insertRow();
    for (const value of [item.name,item.total,item.failed,item.measured,latency(item.p95)]) {
      row.insertCell().textContent = value;
    }
  }
  const trend = el("runTrend");
  trend.replaceChildren();
  const points = runs.map(run=>({...run,p95:metrics.measure(run.rows).p95})).reverse();
  const scale = Math.max(1,...points.map(point=>point.p95 || 0));
  for (const point of points) {
    const line = document.createElement("div");
    const label = new Date(point.at).toLocaleString()+(point.partial ? " (partial)" : "");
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
el("metricMode").onchange = el("partialRuns").onchange = el("caseFilter").oninput = drawMetrics;
window.addEventListener("hashchange",drawMetrics);
drawMetrics();
