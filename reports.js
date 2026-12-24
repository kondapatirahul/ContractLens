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

  return {comparison, regression,validation};
})();
if (typeof module !== "undefined") module.exports = reports;
