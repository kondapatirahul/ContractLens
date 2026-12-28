function filterReport(items, category, query, sort = "default") {
  const needle = query.trim().toLowerCase();
  const filtered = items.filter(item => {
    const matches = category === "All" || (category === "Breaks"
      ? ["Removed", "Type changed"].includes(item.status)
      : item.status === category);
    return matches && item.path.toLowerCase().includes(needle);
  });
  if (sort === "asc") return filtered.sort((a, b) => a.path.localeCompare(b.path));
  if (sort === "desc") return filtered.sort((a, b) => b.path.localeCompare(a.path));
  return filtered;
}
function summarizeReport(items) {
  let added = 0, removed = 0, typeChanged = 0;
  for (const item of items) {
    if (item.status === "Added") added++;
    else if (item.status === "Removed") removed++;
    else if (item.status === "Type changed") typeChanged++;
  }
  return { total: items.length, added, removed, typeChanged };
}
filterReport.summarize = summarizeReport;
function toJsonPointer(path) {
  if (typeof path !== "string" || !path.startsWith("$")) {
    throw Error("Invalid field path.");
  }
  const tokens = [];
  let i = 1;
  while (i < path.length) {
    if (path[i] !== "[") throw Error("Invalid field path.");
    i++;
    if (path[i] === '"') {
      let end = i + 1;
      while (end < path.length) {
        if (path[end] === "\\") end += 2;
        else if (path[end] === '"') break;
        else end++;
      }
      if (end >= path.length || path[end + 1] !== "]") throw Error("Invalid field path.");
      tokens.push(JSON.parse(path.slice(i, end + 1)));
      i = end + 2;
    } else {
      const end = path.indexOf("]", i);
      if (end === -1) throw Error("Invalid field path.");
      const index = path.slice(i, end);
      if (!/^\d+$/.test(index)) throw Error("Invalid field path.");
      tokens.push(index);
      i = end + 1;
    }
  }
  if (!tokens.length) return "";
  return "/" + tokens.map(token => String(token).replaceAll("~", "~0").replaceAll("/", "~1")).join("/");
}
async function copyJsonPointer(path, clipboard = globalThis.navigator?.clipboard) {
  const pointer = toJsonPointer(path);
  if (!clipboard || typeof clipboard.writeText !== "function") {
    throw Error("Clipboard is unavailable.");
  }
  await clipboard.writeText(pointer);
  return pointer;
}
filterReport.toJsonPointer = toJsonPointer;
filterReport.copyJsonPointer = copyJsonPointer;
function swapValues(baseline, candidate) {
  return [candidate, baseline];
}
filterReport.swapValues = swapValues;
async function readJsonFile(file, label) {
  if (!file) return null;
  if (typeof file.name === "string" && file.name && !file.name.toLowerCase().endsWith(".json")) {
    throw Error("Please select a .json file for " + label + ".");
  }
  let text;
  try {
    if (typeof file.text !== "function") throw Error("File reading is unavailable.");
    text = await file.text();
  } catch {
    throw Error("Could not read the " + label + " file.");
  }
  if (!text.trim()) {
    throw Error("The selected " + label + " file is empty.");
  }
  try {
    JSON.parse(text);
  } catch {
    throw Error("Invalid JSON in the selected " + label + " file.");
  }
  return text;
}
filterReport.readJsonFile = readJsonFile;
function formatJsonText(text, label) {
  if (!text.trim()) {
    throw Error("Enter " + label + " JSON before formatting.");
  }
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    throw Error("Invalid JSON in " + label + ".");
  }
}
filterReport.formatJsonText = formatJsonText;
if (typeof module !== "undefined") module.exports = filterReport;
