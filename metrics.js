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
  return {measure};
})();
if (typeof module !== "undefined") module.exports = metrics;
