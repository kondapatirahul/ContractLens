const library = (() => {
  function label(value) {
    if (typeof value !== "string" || !value.trim() || value.trim().length>60) {
      throw Error("Names must contain 1 to 60 characters.");
    }
    return value.trim();
  }
  function template(input) {
    const {method,url,body=""} = input;
    if (!["GET","POST","PUT","PATCH","DELETE"].includes(method)) throw Error("Invalid method.");
    if (typeof url !== "string" || !url.trim() || url.length>4096) throw Error("Enter an endpoint up to 4096 characters.");
    if (typeof body !== "string" || body.length>32000) throw Error("Body exceeds 32000 characters.");
    if (method !== "GET" && body.trim()) {
      try { JSON.parse(body); } catch { throw Error("Invalid JSON body."); }
    }
    return {group:label(input.group),name:label(input.name),method,url:url.trim(),body:method==="GET" ? "" : body};
  }
  function key(item) {
    return JSON.stringify([item.group,item.name]).toLowerCase();
  }
  function put(rows,input,replace=false) {
    const item = template(input);
    const other = rows.filter(row=>key(row)!==key(item));
    if (!replace && other.length!==rows.length) throw Error("Name already used in this collection.");
    if (other.length>=100) throw Error("Limit of 100 saved requests reached.");
    return [item,...other];
  }
  function remove(rows,item) {
    return rows.filter(row=>key(row)!==key(item));
  }

  function search(rows,group,term) {
    const needle = term.trim().toLowerCase();
    return rows.filter(row=>(!group || row.group.toLowerCase()===group.toLowerCase()) &&
      [row.name,row.method,row.url].some(value=>value.toLowerCase().includes(needle)));
  }

  return {template, search, remove, key, put};
})();
if (typeof module !== "undefined") module.exports = library;
