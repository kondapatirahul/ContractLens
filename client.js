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
      signal: input.signal,
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      referrerPolicy: "no-referrer"
    });
    const text = await readBody(response);
    return {
      bytes: new TextEncoder().encode(text).length,
      headers: Array.from(response.headers.entries()),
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

  async function readBody(response, limit = 2_000_000) {
    if (!response.body) return "";
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let size = 0;
    let text = "";
    try {
      while (true) {
        const {done,value} = await reader.read();
        if (done) return text + decoder.decode();
        size += value.byteLength;
        if (size > limit) {
          await reader.cancel();
          throw Error("Response exceeds the byte limit ("+limit+").");
        }
        text += decoder.decode(value,{stream:true});
      }
    } finally {
      reader.releaseLock();
    }
  }

  function start(input, transport = fetch, timeout = 30000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(Error("Request timed out.")),timeout);
    const promise = send({...input,signal:controller.signal},transport)
      .catch(error => { throw controller.signal.reason || error; })
      .finally(() => clearTimeout(timer));
    return {
      promise,
      cancel: () => controller.abort(Error("Request cancelled."))
    };
  }

  function inspect(result, mode) {
    if (mode === "headers") {
      return result.headers.map(([name,value]) => name+": "+value).join("\n") || "(no visible headers)";
    }
    if (!result.text) return "(empty response)";
    if (mode === "pretty") {
      try { return JSON.stringify(JSON.parse(result.text),null,2); }
      catch { return "Cannot format JSON. Raw response follows.\n\n"+result.text; }
    }
    return result.text;
  }

  function comparisonText(result) {
    if (!result || !result.text.trim()) throw Error("The response is empty.");
    try { JSON.parse(result.text); }
    catch { throw Error("Only JSON responses can be compared."); }
    return result.text;
  }

  return {endpoint, comparisonText, inspect, start, readBody, options, parseHeaders, send};
})();
if (typeof module !== "undefined") module.exports = client;
