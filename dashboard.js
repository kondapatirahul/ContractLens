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
if (typeof module !== "undefined") module.exports = filterReport;
