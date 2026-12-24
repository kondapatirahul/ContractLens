function kind(value) {
  return value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
}

function compare(before, after) {
  const changes = [];
  function visit(a, b, path) {
    const from = kind(a), to = kind(b);
    if (from !== to) {
      changes.push({status:"Type changed", path, from, to});
    } else if (from === "array") {
      if (!a.length || !b.length) {
        if (a.length !== b.length) changes.push({status:"Review", path, from:a.length+" items", to:b.length+" items"});
      } else {
        visit(a[0], b[0], path+"[0]");
      }
    } else if (from === "object") {
      for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
        const field = path+"["+JSON.stringify(key)+"]";
        if (!Object.hasOwn(b,key)) changes.push({status:"Removed",path:field,from:kind(a[key]),to:"-"});
        else if (!Object.hasOwn(a,key)) changes.push({status:"Added",path:field,from:"-",to:kind(b[key])});
        else visit(a[key],b[key],field);
      }
    }
  }
  visit(before,after,"$");
  return changes;
}
function breaking(change) {
  return ["Removed","Type changed"].includes(change.status);
}
if (typeof module !== "undefined") module.exports = {compare, breaking};
