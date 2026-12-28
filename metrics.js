const metrics = (() => {
  function measure(rows) {
    const times = rows.filter(row=>row.status !== null).map(row=>row.ms).sort((a,b)=>a-b);
    const rank = fraction => times.length ? times[Math.ceil(times.length*fraction)-1] : null;
    const failed = rows.filter(row=>row.failed || row.status === null).length;
    return {
      total:rows.length,failed,missing:rows.length-times.length,
      passRate:rows.length ? 100*(rows.length-failed)/rows.length : null,
      measured:times.length, p50:rank(0.5), p95:rank(0.95), maximum:rank(1)
    };
  }
  function statuses(rows) {
    const groups = new Map();
    for (const row of rows) {
      const key = row.status === null ? "No response" : String(row.status);
      groups.set(key,(groups.get(key)||0)+1);
    }
    return [...groups].sort(([a],[b])=>a.localeCompare(b));
  }

  function capture(report,at=Date.now()) {
    if (!report || !["live","offline"].includes(report.mode) || !Array.isArray(report.results) ||
        report.results.length>50 || (report.stopped !== undefined && typeof report.stopped !== "boolean")) {
      throw Error("Expected a ContractLens regression report.");
    }
    const rows = report.results.map(({name,status,ms,failures})=>{
      if (typeof name !== "string" || !name.trim() || name.length>60 ||
          (status !== null && (!Number.isInteger(status) || status<100 || status>599)) ||
          !Number.isFinite(ms) || ms<0 || !Array.isArray(failures)) throw Error("Invalid regression result.");
      return {name,status,ms:status===null ? null : ms,failed:failures.length>0 || status===null};
    });
    return {mode:report.mode,partial:!!report.stopped,at,rows};
  }

  function select(runs,mode,includePartial=false,term="") {
    const needle = term.trim().toLowerCase();
    return runs.filter(run=>run.mode===mode && (includePartial || !run.partial))
      .map(run=>({...run,rows:run.rows.filter(row=>row.name.toLowerCase().includes(needle))}))
      .filter(run=>run.rows.length);
  }
  function remember(runs,entry) {
    return [...runs,entry].slice(-100);
  }

  function cases(rows) {
    const grouped = new Map();
    for (const row of rows) {
      if (!grouped.has(row.name)) grouped.set(row.name,[]);
      grouped.get(row.name).push(row);
    }
    return [...grouped].map(([name,items])=>({name,...measure(items)}))
      .sort((a,b)=>(b.p95 ?? -1)-(a.p95 ?? -1) || a.name.localeCompare(b.name));
  }

  function budget(rows,threshold) {
    if (!Number.isFinite(threshold) || threshold<0) throw Error("Budget must be a nonnegative number.");
    return cases(rows).map(item=>({
      ...item,verdict:item.p95===null ? "No timing" : item.p95>threshold ? "Over" : "Within"
    }));
  }

  function sortCases(items,mode="default") {
    if (!mode || mode === "default") return [...items];
    const [field,direction] = mode.split("-");
    if (!["name","p95","total","failed"].includes(field) || !["asc","desc"].includes(direction)) {
      return [...items];
    }
    const factor = direction === "desc" ? -1 : 1;
    return [...items].sort((a,b)=>{
      if (field === "name") return factor * String(a.name ?? "").localeCompare(String(b.name ?? ""));
      const aOk = typeof a[field] === "number" && Number.isFinite(a[field]);
      const bOk = typeof b[field] === "number" && Number.isFinite(b[field]);
      if (!aOk && !bOk) return 0;
      if (!aOk) return 1;
      if (!bOk) return -1;
      return factor * (a[field] - b[field]);
    });
  }

  return {measure, budget, cases, sortCases, remember, select, capture, statuses};
})();
if (typeof module !== "undefined") module.exports = metrics;
