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
  return {comparison,validation};
})();
if (typeof module !== "undefined") module.exports = reports;
