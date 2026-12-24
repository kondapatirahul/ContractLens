const el = id => document.getElementById(id);
let report;
function reset(message) {
  el("summary").textContent = message;
  el("rows").replaceChildren();
  el("save").disabled = true;
}
function run() {
  const values = [];
  for (const id of ["a","b"]) {
    try { values.push(JSON.parse(el(id).value)); }
    catch { return reset("Invalid JSON in "+(id==="a"?"baseline":"new response")); }
  }
  report = compare(...values);
  reset(report.length+" changes / "+report.filter(breaking).length+" potential breaks");
  for (const item of report) {
    const row = el("rows").insertRow();
    if (breaking(item) || item.status==="Review") row.className="warn";
    for (const value of [item.status,item.path,item.from,item.to]) row.insertCell().textContent=value;
  }
  el("save").disabled = false;
}
el("save").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));
  link.download = "changes.json";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
el("sample").onclick = () => {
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
el("sample").click();
