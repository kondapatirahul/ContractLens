const reports = (() => {
  function create(title,summary,sections) {
    return {title,sections:[{name:"Overview",columns:["Metric","Value"],rows:summary},...sections]};
  }
  function comparison(rows) {
    const breaks = rows.filter(row=>["Removed","Type changed"].includes(row.status)).length;
    return create("Response comparison",[["Changes",rows.length],["Potential breaks",breaks]],[
      {name:"Changes",columns:["Change","Field path","Before","After"],
       rows:rows.map(row=>[row.status,row.path,row.from,row.to])}
    ]);
  }
  function csvCell(value) {
    if (value === null || value === undefined) return "N/A";
    const text = String(value);
    return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
  }
  function comparisonCsv(rows) {
    const lines = [["Change Type","JSON Path","Before Value","After Value"].map(csvCell).join(",")];
    for (const row of rows) {
      lines.push([row.status,row.path,row.from,row.to].map(csvCell).join(","));
    }
    return lines.join("\r\n") + "\r\n";
  }
  function validation(rows) {
    return create("Schema validation",[["Result",rows.length ? "Failed" : "Passed"],["Violations",rows.length]],[
      {name:"Violations",columns:["JSON pointer","Rule","Message"],
       rows:rows.map(row=>[row.path || "(root)",row.keyword,row.message])}
    ]);
  }
  function regression(data) {
    const rows = data.results;
    const failed = rows.filter(row=>row.failures.length).length;
    return create("Regression results",[
      ["Mode",data.mode],["Run",data.stopped ? "Partial" : "Complete"],
      ["Planned",data.planned ?? rows.length],["Completed",rows.length],
      ["Passed",rows.length-failed],["Failed",failed]
    ],[
      {name:"Cases",columns:["Name","Result","HTTP","Time (ms)"],
       rows:rows.map(r=>[r.name,r.failures.length ? "Failed" : "Passed",r.status ?? "No response",r.status===null ? null : r.ms])},
      {name:"Failures",columns:["Name","Reason"],
       rows:rows.flatMap(r=>r.failures.map(f=>[r.name,f]))}
    ]);
  }

  function performance(data) {
    const a = data.summary;
    return create("Performance analysis",[
      ["Source",data.source],["Case filter",data.caseFilter || "All"],
      ["Include partial runs",data.includesPartial ? "Yes" : "No"],["Budget (ms)",data.thresholdMs],
      ["Checks",a.total],["Failed",a.failed],["No response",a.missing],
      ["Pass rate (%)",a.passRate===null ? null : Number(a.passRate.toFixed(2))],
      ["P50 (ms)",a.p50],["P95 (ms)",a.p95],["Maximum (ms)",a.maximum]
    ],[
      {name:"Cases",columns:["Case","Checks","Failed","P95 (ms)","Budget"],
       rows:data.cases.map(r=>[r.name,r.total,r.failed,r.p95,r.verdict])},
      {name:"Statuses",columns:["HTTP","Count"],rows:data.statuses},
      {name:"Runs",columns:["Recorded UTC","Origin","Partial","Checks","P95 (ms)"],
       rows:data.runs.map(r=>[r.recordedAt,r.imported ? "Import" : "Tab",r.partial ? "Yes" : "No",r.total,r.p95])}
    ]);
  }
  function performanceCsv(data) {
    const cases = Array.isArray(data?.cases) ? data.cases : [];
    const lines = [
      ["Case Name","Total Checks","Failed Checks","Measured Samples","P95 Latency","Verdict","Budget (ms)"].map(csvCell).join(",")
    ];
    for (const item of cases) {
      lines.push([
        item.name,
        item.total,
        item.failed,
        item.measured,
        item.p95,
        item.verdict,
        data?.thresholdMs
      ].map(csvCell).join(","));
    }
    return lines.join("\r\n") + "\r\n";
  }

  return {comparison, comparisonCsv, performance, performanceCsv, regression,validation};
})();
if (typeof module !== "undefined") module.exports = reports;
