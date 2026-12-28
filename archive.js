const archive = (() => {
  function snapshot(label,changes,id,now=Date.now()) {
    const name = label.trim() || "Comparison";
    if (name.length > 80) throw Error("Use a label of at most 80 characters.");
    const rows = changes.map(({status,path,from,to})=>({status,path,from,to}));
    if (JSON.stringify(rows).length > 200000) throw Error("Report too large for history. Use Export full JSON.");
    const breaks = rows.filter(row=>["Type changed","Removed"].includes(row.status)).length;
    return {id,name,now,rows,breaks};
  }

  function insert(records,entry) {
    return [entry,...records.filter(row=>row.id !== entry.id)].slice(0,50);
  }

  function store(update, factory = globalThis.indexedDB, key = "entries") {
    return new Promise((resolve,reject) => {
      if (!factory) return reject(Error("Browser storage is unavailable."));
      const open = factory.open("ContractLensHistory",1);
      let blocked = false;
      open.onblocked = () => {
        blocked = true;
        reject(Error("Close older ContractLens tabs and retry."));
      };
      open.onerror = () => reject(Error("Cannot open local history. Check browser storage settings."));
      open.onupgradeneeded = () => open.result.createObjectStore("reports");
      open.onsuccess = () => {
        const db = open.result;
        if (blocked) return db.close();
        try {
          const tx = db.transaction("reports",update ? "readwrite" : "readonly");
          const table = tx.objectStore("reports");
          const request = table.get(key);
          let rows;
          tx.onabort = () => reject(Error("History operation failed. Check available storage."));
          tx.oncomplete = () => resolve(rows);
          request.onsuccess = () => {
            rows = request.result || [];
            if (update) {
              rows = update(rows);
              table.put(rows,key);
            }
          };
        } catch (error) {
          reject(error);
        } finally {
          db.close();
        }
      };
    });
  }

  function search(records,query,risk="all") {
    const needle = query.toLowerCase().trim();
    return records.filter(entry=>{
      if (risk === "breaks") return entry.breaks > 0;
      if (risk === "clean") return entry.rows.length === 0;
      if (risk === "changed") return entry.rows.length > 0 && !entry.breaks;
      return true;
    }).filter(entry=>entry.name.toLowerCase().includes(needle) ||
      entry.rows.some(row=>row.path.toLowerCase().includes(needle)));
  }

  function totals(entries) {
    const changes = entries.reduce((n,e)=>n+e.rows.length,0);
    const breaks = entries.reduce((n,e)=>n+e.breaks,0);
    return {changes,breaks};
  }

  function difference(first,second) {
    const key = row=>JSON.stringify([row.path,row.status,row.from,row.to]);
    const before = new Set(first.rows.map(key));
    const after = new Set(second.rows.map(key));
    return {
      introduced:second.rows.filter(row=>!before.has(key(row))),
      repeated:second.rows.filter(row=>before.has(key(row))),
      absent:first.rows.filter(row=>!after.has(key(row)))
    };
  }

  function remove(records,id) {
    return records.filter(entry=>entry.id !== id);
  }

  function parseDay(value,endOfDay=false) {
    if (!value) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return null;
    const [,year,month,day] = match.map(Number);
    const date = endOfDay
      ? new Date(year,month-1,day,23,59,59,999)
      : new Date(year,month-1,day,0,0,0,0);
    if (date.getFullYear() !== year || date.getMonth() !== month-1 || date.getDate() !== day) {
      return null;
    }
    return date.getTime();
  }

  function filterByDate(records,startDate="",endDate="") {
    const start = parseDay(startDate,false);
    const end = parseDay(endDate,true);
    if (start !== null && end !== null && start > end) {
      throw Error("Start date cannot be later than end date.");
    }
    if (start === null && end === null) return records;
    return records.filter(entry=>{
      if (typeof entry.now !== "number" || !Number.isFinite(entry.now)) return false;
      if (start !== null && entry.now < start) return false;
      if (end !== null && entry.now > end) return false;
      return true;
    });
  }

  function sortByTime(records,order="newest") {
    const direction = order === "oldest" ? 1 : -1;
    return [...records].sort((a,b)=>{
      const aOk = typeof a.now === "number" && Number.isFinite(a.now);
      const bOk = typeof b.now === "number" && Number.isFinite(b.now);
      if (!aOk && !bOk) return 0;
      if (!aOk) return 1;
      if (!bOk) return -1;
      return direction * (a.now - b.now);
    });
  }

  return {snapshot, remove, difference, totals, search, filterByDate, sortByTime, store, insert};
})();
if (typeof module !== "undefined") module.exports = archive;
