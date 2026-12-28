let referenceId = null;
let savedReports = [];
let refreshNumber = 0;
function drawHistory() {
  const list = el("savedList");
  list.replaceChildren();
  el("historyDelta").hidden = true;
  const reference = savedReports.find(item=>item.id === referenceId);
  if (!reference) referenceId = null;
  let dated;
  try {
    dated = archive.filterByDate(savedReports,el("historyStart").value,el("historyEnd").value);
  } catch (error) {
    el("historyStatus").textContent = error.message;
    return;
  }
  el("historyStatus").textContent = savedReports.length ? savedReports.length+" saved" : "No saves yet. Run a dashboard comparison and choose Save report.";
  const matches = archive.sortByTime(
    archive.search(dated,el("findHistory").value,el("riskHistory").value),
    el("sortHistory").value
  );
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
    const detail = document.createElement("details");
    const heading = document.createElement("summary");
    heading.textContent = "Inspect changes";
    detail.append(heading);
    detail.ontoggle = () => {
      if (detail.open && detail.children.length === 1) detail.append(historyTable(entry.rows));
    };
    card.append(detail);
    const buttons = document.createElement("div");
    buttons.className = "actions";
    const ref = document.createElement("button");
    ref.textContent = entry === reference ? "Remove reference" : "Use as reference";
    ref.onclick = () => {
      referenceId = entry === reference ? null : entry.id;
      drawHistory();
    };
    buttons.append(ref);
    if (reference && reference !== entry) {
      const compareButton = document.createElement("button");
      compareButton.textContent = "Compare with "+reference.name;
      compareButton.onclick = () => showDifference(reference,entry);
      buttons.append(compareButton);
    }
    const download = document.createElement("button");
    download.textContent = "Export JSON";
    download.onclick = () => downloadJson("comparison-"+entry.now+".json",entry);
    buttons.append(download);
    const erase = document.createElement("button");
    erase.textContent = "Delete";
    erase.onclick = () => {
      if (confirm("Delete "+entry.name+" from local history?")) changeHistory(rows=>archive.remove(rows,entry.id));
    };
    buttons.append(erase);
    card.append(buttons);
    list.append(card);
  }
}
async function loadHistory() {
  if (location.hash !== "#history") return;
  const ticket = ++refreshNumber;
  el("historyStatus").textContent = "Loading...";
  try {
    const rows = await profileStore();
    if (ticket !== refreshNumber) return;
    savedReports = rows;
    drawHistory();
  } catch (error) {
    if (ticket !== refreshNumber) return;
    savedReports = [];
    el("historyDelta").hidden = true;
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
    await profileStore(rows=>archive.insert(rows,entry));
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
el("sortHistory").onchange = drawHistory;
el("historyStart").onchange = drawHistory;
el("historyEnd").onchange = drawHistory;
el("clearHistoryDates").onclick = () => {
  el("historyStart").value = "";
  el("historyEnd").value = "";
  drawHistory();
};

function historyTable(rows) {
  if (!rows.length) return document.createTextNode("No structural changes.");
  const table = document.createElement("table");
  const header = table.createTHead().insertRow();
  for (const name of ["Change","Field","Before","After"]) {
    const cell = document.createElement("th");
    cell.textContent = name;
    header.append(cell);
  }
  const body = table.createTBody();
  for (const item of rows) {
    const row = body.insertRow();
    for (const key of ["status","path","from","to"]) row.insertCell().textContent = item[key];
  }
  return table;
}

function showDifference(first,second) {
  const panel = el("historyDelta");
  panel.replaceChildren();
  const title = document.createElement("strong");
  title.textContent = first.name+" to "+second.name+" (matching by field, change and types)";
  panel.append(title);
  const groups = archive.difference(first,second);
  for (const [key,label] of [["introduced","New"],["repeated","Repeated"],["absent","Only in reference"]]) {
    const heading = document.createElement("h3");
    heading.textContent = label+" ("+groups[key].length+")";
    panel.append(heading);
    if (groups[key].length) panel.append(historyTable(groups[key]));
  }
  panel.hidden = false;
  panel.scrollIntoView({block:"start"});
}

async function changeHistory(update) {
  try {
    await profileStore(update);
    await loadHistory();
  } catch (error) {
    el("historyStatus").textContent = error.message;
  }
}

el("wipeHistory").onclick = () => {
  if (confirm("Permanently delete all saved comparisons in this browser, including hidden results?")) {
    changeHistory(()=>[]);
  }
};

async function profileStore(update) {
  const key = await profileKey();
  return archive.store(update,globalThis.indexedDB,key);
}
