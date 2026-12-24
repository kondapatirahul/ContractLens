function readSuite() {
  let data;
  try { data = JSON.parse(el("suiteInput").value); }
  catch { throw Error("Enter valid suite JSON."); }
  return regression.checkSuite(data);
}
function suiteMessage(message) {
  el("suiteNote").textContent = message;
}
function reviewSuite(results) {
  const totals = regression.summary(results);
  suiteMessage(totals.passed+" passed / "+totals.failed+" failed / "+totals.elapsedMs+" ms combined");
}
el("runOffline").onclick = () => {
  try { reviewSuite(regression.offline(readSuite())); }
  catch (error) { suiteMessage(error.message); }
};
el("exampleSuite").onclick = () => {
  if (el("suiteInput").value && !confirm("Replace the current suite?")) return;
  const example = [{"name": "Orders", "status": 200, "maxMs": 500, "schema": {"type": "array", "items": {"type": "object", "required": ["id"], "properties": {"id": {"type": "integer"}}}}, "fixture": {"status": 200, "ms": 82, "body": [{"id": 1}]}}, {"name": "Missing order", "status": 404, "schema": {"required": ["error"], "type": "object"}, "fixture": {"status": 404, "ms": 38, "body": {"error": "Missing"}}}];
  el("suiteInput").value = JSON.stringify(example,null,2);
  suiteMessage("Example loaded.");
};
