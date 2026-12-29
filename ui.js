const el = id => document.getElementById(id);
let report = [];
let category = "All";

function route() {
  const pages = Array.from(document.querySelectorAll("main"));
  const active = pages.find(page=>page.id === (/^#login-(QA|Lead|Admin|Developer)$/.test(location.hash) ? "account" : location.hash.slice(1))) || el("home");
  for (const page of pages) page.hidden = page !== active;
  for (const link of document.querySelectorAll("header a")) {
    if (link.hash === "#"+active.id) link.setAttribute("aria-current","page");
    else link.removeAttribute("aria-current");
  }
  document.title = active.id === "home" ? "ContractLens | API testing" : active.id+" | ContractLens";
  window.scrollTo(0,0);
}
window.addEventListener("hashchange", route);
route();

function reset(message) {
  report = [];
  el("saveNote").textContent = "";
  category = "All";
  el("results").hidden = true;
  el("query").value = "";
  el("sort").value = "default";
  el("summary").textContent = message;
  el("changeSummary").replaceChildren();
  el("rows").replaceChildren();
  el("save").disabled = true;
}

function renderSummary(items) {
  const counts = summarizeReport(items);
  const container = el("changeSummary");
  container.replaceChildren();
  for (const [label, value, warn] of [
    ["Total changes", counts.total, false],
    ["Added", counts.added, false],
    ["Removed", counts.removed, counts.removed > 0],
    ["Type changed", counts.typeChanged, counts.typeChanged > 0]
  ]) {
    const card = document.createElement("article");
    if (warn) card.className = "warn";
    const heading = document.createElement("small");
    heading.textContent = label;
    const count = document.createElement("strong");
    count.textContent = String(value);
    card.append(heading, count);
    container.append(card);
  }
}

function render() {
  for (const button of el("filters").children) {
    button.setAttribute("aria-pressed", String(button.dataset.category === category));
  }
  const visible = filterReport(report, category, el("query").value, el("sort").value);
  el("count").textContent = report.length
    ? "Showing "+visible.length+" of "+report.length+" changes"
    : "No structural changes detected in the sampled fields.";
  el("rows").replaceChildren();
  for (const item of visible) {
    const row = el("rows").insertRow();
    if (breaking(item) || item.status === "Review") row.className = "warn";
    row.insertCell().textContent = item.status;
    const pathCell = row.insertCell();
    const pathText = document.createElement("span");
    pathText.textContent = item.path;
    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.className = "copyPointer";
    copyButton.textContent = "Copy";
    copyButton.title = "Copy JSON Pointer";
    const defaultLabel = "Copy JSON Pointer for " + item.path;
    copyButton.setAttribute("aria-label", defaultLabel);
    let resetTimer;
    copyButton.onclick = async () => {
      clearTimeout(resetTimer);
      try {
        await copyJsonPointer(item.path);
        copyButton.textContent = "Copied!";
        copyButton.title = "Copied JSON Pointer";
        copyButton.setAttribute("aria-label", "Copied JSON Pointer for " + item.path);
      } catch {
        copyButton.textContent = "Copy failed";
        copyButton.title = "Could not copy to clipboard";
        copyButton.setAttribute("aria-label", "Failed to copy JSON Pointer for " + item.path);
      }
      resetTimer = setTimeout(() => {
        if (copyButton.isConnected) {
          copyButton.textContent = "Copy";
          copyButton.title = "Copy JSON Pointer";
          copyButton.setAttribute("aria-label", defaultLabel);
        }
      }, 1500);
    };
    pathCell.append(pathText, copyButton);
    row.insertCell().textContent = item.from;
    row.insertCell().textContent = item.to;
  }
}

function run() {
  reset("");
  const values = [];
  for (const id of ["a","b"]) {
    try { values.push(JSON.parse(el(id).value)); }
    catch {
      el(id).focus();
      return reset("Invalid JSON in "+(id === "a" ? "baseline" : "new response"));
    }
  }
  try { report = compare(...values); }
  catch { return reset("Unable to compare this JSON. Reduce nesting or input size."); }
  el("summary").textContent = report.length+" changes / "+report.filter(breaking).length+" potential breaks";
  renderSummary(report);
  el("filters").replaceChildren();
  for (const name of ["All","Breaks","Removed","Type changed","Added","Review"]) {
    const button = document.createElement("button");
    button.dataset.category = name;
    button.textContent = name+" ("+filterReport(report,name,"").length+")";
    button.onclick = () => {
      category = name;
      render();
    };
    el("filters").append(button);
  }
  el("results").hidden = false;
  el("save").disabled = false;
  render();
}

el("query").oninput = render;
el("sort").onchange = render;
el("save").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));
  link.download = "changes.json";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
el("sample").onclick = el("demo").onclick = () => {
  if ((el("a").value || el("b").value) && !confirm("Replace both responses with the example?")) return;
  location.hash = "dashboard";
  el("a").value = JSON.stringify({order:42,customer:{name:"Ravi",phone:"555"},paid:true},null,2);
  el("b").value = JSON.stringify({order:"42",customer:{name:"Ravi"},paid:true,currency:"INR"},null,2);
  run();
};
el("clear").onclick = () => {
  el("a").value = el("b").value = "";
  reset("Paste two responses to begin");
};
el("a").oninput = el("b").oninput = () => reset("Ready to compare");
el("run").onclick = run;
reset("Paste two responses to begin");

el("promote").onclick = () => {
  const next = el("b").value;
  try { JSON.parse(next); }
  catch { return reset("A valid new response is required."); }
  if (el("a").value && !confirm("Replace the baseline and clear the new response?")) return;
  el("a").value = next;
  el("b").value = "";
  reset("Baseline updated. Load another response.");
};

el("swap").onclick = () => {
  const [nextBaseline, nextCandidate] = swapValues(el("a").value, el("b").value);
  el("a").value = nextBaseline;
  el("b").value = nextCandidate;
  reset(nextBaseline || nextCandidate ? "Responses swapped. Ready to compare." : "Paste two responses to begin");
};

function bindUpload(inputId, targetId, label) {
  el(inputId).onchange = async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await readJsonFile(file, label);
      if (text === null) return;
      el(targetId).value = text;
      reset("Loaded " + label + " from " + file.name + ". Ready to compare.");
    } catch (error) {
      el("summary").textContent = error.message;
    } finally {
      event.target.value = "";
    }
  };
}
bindUpload("uploadBase", "a", "baseline");
bindUpload("uploadNew", "b", "new response");

function bindFormat(buttonId, targetId, label) {
  el(buttonId).onclick = () => {
    try {
      const target = el(targetId);
      target.value = formatJsonText(target.value, label);
      el("summary").textContent = "Formatted " + label + " JSON.";
    } catch (error) {
      el("summary").textContent = error.message;
    }
  };
}
bindFormat("formatBase", "a", "baseline");
bindFormat("formatNew", "b", "new response");
