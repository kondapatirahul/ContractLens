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
  function nextCopyName(rows,item) {
    const used = new Set(
      rows
        .filter(row=>row.group.toLowerCase()===item.group.toLowerCase())
        .map(row=>row.name.toLowerCase())
    );
    const base = item.name.replace(/ \(Copy(?: \d+)?\)$/i,"").trim() || item.name.trim();
    for (let n=1;n<=101;n++) {
      const suffix = n===1 ? " (Copy)" : " (Copy "+n+")";
      const candidate = (base.slice(0,60-suffix.length).trim() || "Request")+suffix;
      if (!used.has(candidate.toLowerCase())) return candidate;
    }
    throw Error("Could not generate a unique request name.");
  }
  function duplicate(rows,item) {
    const source = template(item);
    const name = nextCopyName(rows,source);
    return put(rows,{...source,name},false);
  }

  function search(rows,group,term) {
    const needle = term.trim().toLowerCase();
    return rows.filter(row=>(!group || row.group.toLowerCase()===group.toLowerCase()) &&
      [row.name,row.method,row.url].some(value=>value.toLowerCase().includes(needle)));
  }

  function environment(name,base,raw) {
    let url;
    try { url = new URL(base); } catch { throw Error("Enter an absolute base URL."); }
    if (!["http:","https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
      throw Error("Use an HTTP base URL without credentials, query or fragment.");
    }
    if (raw.length>8000) throw Error("Variable list is too long.");
    const values = Object.create(null);
    for (const line of raw.split("\n")) {
      if (!line.trim()) continue;
      const index = line.indexOf("=");
      const key = line.slice(0,index).trim();
      if (index<1 || !/^[A-Za-z][A-Za-z0-9_]*$/.test(key) || key==="base" || Object.hasOwn(values,key)) {
        throw Error("Provide unique variable names. base is reserved.");
      }
      values[key] = line.slice(index+1).trim();
    }
    return {name:label(name),base:url.href.replace(/\/$/,""),values};
  }

  function resolve(raw,env) {
    if (!raw.includes("{{") && !raw.includes("}}")) return raw;
    if (!env) throw Error("Select an environment first.");
    if (!raw.startsWith("{{base}}/")) throw Error("Start variable URLs with {{base}}/.");
    const suffix = raw.slice(8).replace(/\{\{([A-Za-z][A-Za-z0-9_]*)\}\}/g,(_,name)=>{
      if (!Object.hasOwn(env.values,name)) throw Error("Missing variable: "+name);
      const value = env.values[name];
      if (value==="." || value==="..") throw Error("Invalid path variable.");
      return encodeURIComponent(value);
    });
    if (suffix.includes("{{") || suffix.includes("}}")) throw Error("Invalid variable syntax.");
    const target = new URL(env.base+suffix);
    if (target.origin !== new URL(env.base).origin) throw Error("Unexpected request origin.");
    return target.href;
  }

  function preset(name,base,raw) {
    const env = environment(name,base,raw);
    if (env.base.length>2048) throw Error("Base URL exceeds 2048 characters.");
    return {name:env.name,base:env.base,raw};
  }
  function savePreset(rows,item) {
    const other = rows.filter(x=>x.name.toLowerCase()!==item.name.toLowerCase());
    if (other.length>=20) throw Error("Limit of 20 environments reached.");
    return [item,...other];
  }

  function bundle(rows) {
    return {format:"contractlens-requests-v1",requests:rows.map(template)};
  }

  function merge(rows,data) {
    if (data?.format !== "contractlens-requests-v1" || !Array.isArray(data.requests) ||
        !data.requests.length || data.requests.length>100) throw Error("Invalid request bundle.");
    return data.requests.reduceRight((list,row)=>put(list,row),rows);
  }

  return {template, merge, bundle, savePreset, preset, resolve, environment, search, remove, key, put, duplicate, nextCopyName};
})();
if (typeof module !== "undefined") module.exports = library;
