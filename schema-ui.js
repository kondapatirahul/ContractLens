function readJson(id,name) {
  try { return JSON.parse(el(id).value); }
  catch { throw Error("Invalid JSON in "+name); }
}
let findings = [];
let shown = 0;
function showPage() {
  const end = Math.min(findings.length,shown+50);
  while (shown < end) {
    const issue = findings[shown++];
    const row = el("violations").insertRow();
    for (const text of [issue.path || "(root)",issue.keyword,issue.message]) row.insertCell().textContent = text;
  }
  el("more").hidden = shown === findings.length;
}
el("more").onclick = showPage;
function clearValidation() {
  findings = [];
  shown = 0;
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
    el("findings").hidden = !issues.length;
    showPage();
    el("outcome").textContent = issues.length ? issues.length+" violations" : "Response passed";
  } catch (error) {
    el("outcome").textContent = error.message;
  }
};
