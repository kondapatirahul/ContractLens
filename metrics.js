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

  return {measure, statuses};
})();
if (typeof module !== "undefined") module.exports = metrics;
