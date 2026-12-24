let savedReports = [];
let refreshNumber = 0;
function drawHistory() {
  const list = el("savedList");
  list.replaceChildren();
  el("historyStatus").textContent = savedReports.length ? savedReports.length+" saved" : "No saves yet. Run a dashboard comparison and choose Save report.";
  const matches = archive.search(savedReports,el("findHistory").value,el("riskHistory").value);
  if (savedReports.length) el("historyStatus").textContent = matches.length+" of "+savedReports.length+" saves";
  if (matches.length) {
    const {changes,breaks} = archive.totals(matches);
    el("historyStatus").textContent += " / "+changes+" changes / "+breaks+" potential breaks";
  }
  for (const entry of matches) {
    const card = document.createElement("article");
    const title = document.createElement("strong");
    title.textContent = entry.name;
    const info = document.createElement("div");
    info.textContent = new Date(entry.now).toLocaleString()+" / "+entry.rows.length+" changes / "+entry.breaks+" potential breaks";
    card.append(title,info);
    list.append(card);
  }
}
async function loadHistory() {
  if (location.hash !== "#history") return;
  const ticket = ++refreshNumber;
  el("historyStatus").textContent = "Loading...";
  try {
    const rows = await archive.store();
    if (ticket !== refreshNumber) return;
    savedReports = rows;
    drawHistory();
  } catch (error) {
    if (ticket !== refreshNumber) return;
    savedReports = [];
    el("savedList").replaceChildren();
    el("historyStatus").textContent = error.message;
  }
}
window.addEventListener("hashchange",loadHistory);
loadHistory();

el("keepReport").onclick = async () => {
  const current = report;
  el("keepReport").disabled = true;
  try {
    const bytes = crypto.getRandomValues(new Uint32Array(4));
    const entry = archive.snapshot(el("reportName").value,current,bytes.join("-"));
    await archive.store(rows=>archive.insert(rows,entry));
    if (report === current) el("saveNote").textContent = "Saved locally as "+entry.name;
    await loadHistory();
  } catch (error) {
    if (report === current) el("saveNote").textContent = error.message;
  } finally {
    el("keepReport").disabled = false;
  }
};

el("refreshHistory").onclick = loadHistory;
window.addEventListener("focus",loadHistory);
el("findHistory").oninput = drawHistory;
el("riskHistory").onchange = drawHistory;
