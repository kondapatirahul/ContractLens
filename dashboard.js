function filterReport(items, category, query) {
  const needle = query.trim().toLowerCase();
  return items.filter(item => {
    const matches = category === "All" || (category === "Breaks"
      ? ["Removed", "Type changed"].includes(item.status)
      : item.status === category);
    return matches && item.path.toLowerCase().includes(needle);
  });
}
if (typeof module !== "undefined") module.exports = filterReport;
