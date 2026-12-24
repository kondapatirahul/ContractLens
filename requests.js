const composer = el("composer");

function invalidate() {
  el("reply").hidden = true;
  el("payload").textContent = "";
  el("notice").textContent = "";
}
composer.oninput = invalidate;
composer.onsubmit = async event => {
  event.preventDefault();
  if (el("send").disabled) return;
  invalidate();
  el("send").disabled = true;
  try {
    const input = {url: el("endpoint").value};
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
