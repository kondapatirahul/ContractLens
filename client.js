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

  return {endpoint};
})();
if (typeof module !== "undefined") module.exports = client;
