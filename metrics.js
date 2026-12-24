const metrics = (() => {
  function measure(rows) {
    const times = rows.filter(row=>row.status !== null).map(row=>row.ms).sort((a,b)=>a-b);
    const rank = fraction => times.length ? times[Math.ceil(times.length*fraction)-1] : null;
    return {
      measured:times.length, p50:rank(0.5), p95:rank(0.95), maximum:rank(1)
    };
  }
  return {measure};
})();
if (typeof module !== "undefined") module.exports = metrics;
