function riskSummary(entries,days,now=Date.now()) {
  const selected = entries.filter(item=>!days || item.now >= now-days*86400000)
    .sort((a,b)=>b.now-a.now);
  const counts = new Map(["Removed","Type changed","Added","Review"].map(key=>[key,0]));
  let total=0;
  for (const entry of selected) {
    for (const row of entry.rows) {
      if (!counts.has(row.status)) continue;
      counts.set(row.status, counts.get(row.status)+1);
      total++;
    }
  }
  return {selected,counts,total,risks:counts.get("Removed")+counts.get("Type changed")};
}
if (typeof module !== "undefined") module.exports = riskSummary;
else {
  let revision=0;
  async function refreshRisk() {
    const current=++revision;
    if (location.hash!=="#overview") return;
    for (const id of ["mix","recent","riskCards"]) el(id).replaceChildren();
    el("riskNote").textContent="Loading reports…";
    try {
      const entries=await profileStore();
      if (current!==revision) return;
      const {selected,counts,total,risks}=riskSummary(entries,Number(el("period").value));
      el("riskNote").textContent=selected.length ? "" : "No reports in this period. Compare responses and save a report to begin.";
      for (const [label,value] of [["Reports",selected.length],["Changes",total],["Potential breaks",risks]]) {
        const card=metricNode("article",label);
        card.append(metricNode("strong",value));
        el("riskCards").append(card);
      }
      for (const [label,value] of counts) {
        const bar=document.createElement("progress");
        bar.max=total || 1;
        bar.value=value;
        bar.setAttribute("aria-label",label);
        el("mix").append(metricNode("div",label+" · "+value),bar);
      }
      for (const entry of selected.slice(0,5)) {
        const row=metricNode("p",entry.name);
        row.append(metricNode("small",new Date(entry.now).toLocaleDateString()+" · "+entry.breaks+" potential breaks"));
        el("recent").append(row);
      }
    } catch(error) {
      if(current===revision) el("riskNote").textContent=error.message;
    }
  }
  el("period").onchange=el("reloadRisk").onclick=refreshRisk;
  window.addEventListener("hashchange",refreshRisk);
  refreshRisk();
}
