const archive = (() => {
  function snapshot(label,changes,id,now=Date.now()) {
    const name = label.trim() || "Comparison";
    if (name.length > 80) throw Error("Use a label of at most 80 characters.");
    const rows = changes.map(({status,path,from,to})=>({status,path,from,to}));
    if (JSON.stringify(rows).length > 200000) throw Error("Report too large for history. Use Export full JSON.");
    const breaks = rows.filter(row=>["Type changed","Removed"].includes(row.status)).length;
    return {id,name,now,rows,breaks};
  }

  return {snapshot};
})();
if (typeof module !== "undefined") module.exports = archive;
