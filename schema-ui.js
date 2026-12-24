function readJson(id,name) {
  try { return JSON.parse(el(id).value); }
  catch { throw Error("Invalid JSON in "+name); }
}
function clearValidation() {
  el("outcome").textContent = "";
}
el("rules").oninput = el("subject").oninput = clearValidation;
el("validate").onclick = () => {
  clearValidation();
  try {
    const issues = contracts.validate(readJson("rules","schema"),readJson("subject","response"));
    el("outcome").textContent = issues.length ? issues.length+" violations" : "Response passed";
  } catch (error) {
    el("outcome").textContent = error.message;
  }
};
