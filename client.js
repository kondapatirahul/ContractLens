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
      ...options(input),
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

  function parseHeaders(raw = "") {
    const headers = new Headers();
    for (const line of raw.split("\n")) {
      if (!line.trim()) continue;
      const index = line.indexOf(":");
      const key = line.slice(0,index).trim().toLowerCase();
      if (index < 1 || !/^[a-z0-9_-]+$/.test(key) || headers.has(key)) {
        throw Error("Use a unique header name followed by a colon on each line.");
      }
      if (["cookie","host","content-length","origin","referer"].includes(key)) {
        throw Error("Browser-controlled header: "+key);
      }
      headers.set(key,line.slice(index+1).trim());
    }
    return headers;
  }

  function options(input) {
    const method = input.method || "GET";
    if (!["GET","POST","PUT","PATCH","DELETE"].includes(method)) throw Error("Unsupported method.");
    const headers = parseHeaders(input.headers);
    const body = input.body || "";
    if (method === "GET" && body.trim()) throw Error("GET cannot include a body.");
    if (!body.trim()) return {method,headers};
    try { JSON.parse(body); }
    catch { throw Error("Enter a valid JSON body."); }
    if (!headers.has("Content-Type")) headers.set("Content-Type","application/json");
    return {method,headers,body};
  }

  return {endpoint, options, parseHeaders, send};
})();
if (typeof module !== "undefined") module.exports = client;
