function readJson(id,name) {
  try { return JSON.parse(el(id).value); }
  catch { throw Error("Invalid JSON in "+name); }
}
let findings = [];
let visibleFindings = [];
let shown = 0;
function showPage() {
  const end = Math.min(visibleFindings.length,shown+50);
  while (shown < end) {
    const issue = visibleFindings[shown++];
    const row = el("violations").insertRow();
    for (const text of [issue.path || "(root)",issue.keyword,issue.message]) row.insertCell().textContent = text;
  }
  el("more").hidden = shown === visibleFindings.length;
}
function populateKeywords(issues) {
  const select = el("filterKeyword");
  select.replaceChildren();
  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = "All Keywords";
  select.append(allOption);
  for (const keyword of contracts.issueKeywords(issues)) {
    const option = document.createElement("option");
    option.value = keyword;
    option.textContent = keyword;
    select.append(option);
  }
  select.value = "all";
}
function renderViolations() {
  const query = el("findViolation").value;
  const keyword = el("filterKeyword").value || "all";
  visibleFindings = contracts.filterIssues(findings,query,keyword);
  shown = 0;
  el("violations").replaceChildren();
  showPage();
  if (findings.length && !visibleFindings.length) {
    el("violationStatus").textContent = "No matching violations found.";
  } else if (query.trim() || keyword !== "all") {
    el("violationStatus").textContent = "Showing "+visibleFindings.length+" of "+findings.length+" violations";
  } else {
    el("violationStatus").textContent = "";
  }
}
el("more").onclick = showPage;
el("findViolation").oninput = renderViolations;
el("filterKeyword").onchange = renderViolations;
function clearValidation() {
  findings = [];
  visibleFindings = [];
  shown = 0;
  el("findViolation").value = "";
  populateKeywords([]);
  el("violationStatus").textContent = "";
  el("reportFile").disabled = true;
  el("violations").replaceChildren();
  el("findings").hidden = true;
  el("outcome").textContent = "";
}
el("rules").oninput = el("subject").oninput = clearValidation;
el("validate").onclick = () => {
  clearValidation();
  try {
    const issues = contracts.validate(readJson("rules","schema"),readJson("subject","response"));
    findings = issues;
    populateKeywords(findings);
    el("reportFile").disabled = false;
    el("findings").hidden = !issues.length;
    renderViolations();
    el("outcome").textContent = issues.length ? issues.length+" violations" : "Response passed";
  } catch (error) {
    el("outcome").textContent = error.message;
  }
};

el("sampleRule").onclick = () => {
  if ((el("rules").value || el("subject").value) && !confirm("Replace both editors with the example?")) return;
  clearValidation();
  const order = {
    type:"object", required:["id","total"],
    properties:{id:{type:"integer"},total:{type:"number",minimum:0}}
  };
  el("rules").value = JSON.stringify({type:"array",items:order},null,2);
  el("subject").value = JSON.stringify([{id:1,total:5},{id:"2",total:-1}],null,2);
  el("validate").click();
};

function downloadJson(name,value) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:"application/json"}));
  link.download = name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
el("reportFile").onclick = () => downloadJson("findings.json",findings);

el("draftRule").onclick = () => {
  clearValidation();
  try {
    const draft = contracts.draft(readJson("subject","response"));
    if (el("rules").value && !confirm("Replace the schema with a draft?")) return;
    el("rules").value = JSON.stringify(draft,null,2);
    el("outcome").textContent = "Draft created. Review required fields.";
  } catch (error) { el("outcome").textContent = error.message; }
};
el("saveRule").onclick = () => {
  try {
    const rule = readJson("rules","schema");
    contracts.check(rule);
    downloadJson("schema.json",rule);
  } catch (error) { el("outcome").textContent = error.message; }
};

function importSubject(text) {
  if (el("subject").value && text !== el("subject").value && !confirm("Replace the response in Schema?")) return;
  clearValidation();
  el("subject").value = text;
  location.hash = "schema";
  route();
  if (el("rules").value.trim()) el("validate").click();
  else el("outcome").textContent = "Paste a schema or draft one from this response.";
}
for (const [button,id] of [["fromBase","a"],["fromNew","b"]]) {
  el(button).onclick = () => {
    try { readJson(id,"dashboard response"); }
    catch (error) { el("summary").textContent = error.message; return; }
    importSubject(el(id).value);
  };
}

el("checkLive").onclick = () => {
  try { importSubject(client.comparisonText(lastReply)); }
  catch (error) { el("notice").textContent = error.message; }
};
