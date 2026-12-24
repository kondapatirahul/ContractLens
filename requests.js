const composer = el("composer");

let lastReply;
function display(mode) {
  for (const button of document.querySelectorAll("[data-view]")) {
    button.setAttribute("aria-pressed",String(button.dataset.view === mode));
  }
  el("payload").textContent = client.inspect(lastReply,mode);
}
for (const button of document.querySelectorAll("[data-view]")) {
  button.onclick = () => display(button.dataset.view);
}

function invalidate() {
  lastReply = null;
  el("reply").hidden = true;
  el("payload").textContent = "";
  el("notice").textContent = "";
}
el("method").onchange = () => {
  el("bodyField").hidden = el("method").value === "GET";
};
let pending;
el("cancel").onclick = () => pending?.cancel();
composer.oninput = () => {
  pending?.cancel();
  invalidate();
};
composer.onsubmit = async event => {
  event.preventDefault();
  if (el("send").disabled) return;
  invalidate();
  el("send").disabled = true;
  try {
    const method = el("method").value;
    const input = {
      method, url: resolvedEndpoint(),
      headers: el("headers").value,
      body: method === "GET" ? "" : el("body").value
    };
    client.options(input);
    if (method === "GET" && el("endpoint").value.includes("{{") &&
        !confirm("Send GET to "+input.url+"?")) return;
    if (method !== "GET" && !confirm(method+" "+input.url+"? This may change server data.")) return;
    el("notice").textContent = "Sending...";
    pending = client.start(input);
    el("cancel").disabled = false;
    const result = await pending.promise;
    el("notice").textContent = "";
    el("status").textContent = "HTTP "+result.status+" / "+result.ms+" ms / "+result.bytes+" UTF-8 bytes";
    el("status").className = result.ok ? "success" : "failure";
    lastReply = result;
    display("pretty");
    el("reply").hidden = false;
  } catch (error) {
    el("notice").textContent = error instanceof TypeError
      ? "Request failed. Check network access, CORS and redirects."
      : error.message;
  } finally {
    pending = null;
    el("cancel").disabled = true;
    el("send").disabled = false;
  }
};

function transfer(id) {
  try {
    const text = client.comparisonText(lastReply);
    const target = el(id);
    if (target.value && target.value !== text && !confirm("Replace the existing "+(id === "a" ? "baseline" : "new response")+"?")) return;
    target.value = text;
    reset("Paste the other response or open Requests to fetch it.");
    location.hash = "dashboard";
    route();
    if (el("a").value.trim() && el("b").value.trim()) run();
  } catch (error) {
    el("notice").textContent = error.message;
  }
}
el("baseline").onclick = () => transfer("a");
el("candidate").onclick = () => transfer("b");
