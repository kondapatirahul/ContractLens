const composer = el("composer");

function invalidate() {
  el("reply").hidden = true;
  el("payload").textContent = "";
  el("notice").textContent = "";
}
el("method").onchange = () => {
  el("bodyField").hidden = el("method").value === "GET";
};
composer.oninput = invalidate;
composer.onsubmit = async event => {
  event.preventDefault();
  if (el("send").disabled) return;
  invalidate();
  el("send").disabled = true;
  try {
    const method = el("method").value;
    const input = {
      method, url: client.endpoint(el("endpoint").value),
      headers: el("headers").value,
      body: method === "GET" ? "" : el("body").value
    };
    client.options(input);
    if (method !== "GET" && !confirm(method+" "+input.url+"? This may change server data.")) return;
    el("notice").textContent = "Sending...";
    const result = await client.send(input);
    el("notice").textContent = "";
    el("status").textContent = "HTTP "+result.status+" / "+result.ms+" ms";
    el("status").className = result.ok ? "success" : "failure";
    el("payload").textContent = result.text || "(empty response)";
    el("reply").hidden = false;
  } catch (error) {
    el("notice").textContent = error instanceof TypeError
      ? "Request failed. Check network access, CORS and redirects."
      : error.message;
  } finally {
    el("send").disabled = false;
  }
};
