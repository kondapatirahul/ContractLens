const client = (() => {
  function endpoint(value) {
    let url;
    try { url = new URL(value); }
    catch { throw Error("Enter an absolute HTTP or HTTPS URL."); }
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
      throw Error("Use HTTP or HTTPS without embedded credentials.");
    }
    url.hash = "";
    return url.href;
  }

  async function send(input, transport = fetch) {
    const url = endpoint(input.url);
    const start = performance.now();
    const response = await transport(url, {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      referrerPolicy: "no-referrer"
    });
    const text = await response.text();
    return {
      status: response.status,
      ok: response.ok,
      ms: Math.round(performance.now() - start),
      text
    };
  }

  return {endpoint, send};
})();
if (typeof module !== "undefined") module.exports = client;
