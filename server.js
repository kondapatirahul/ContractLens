const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const {sessions,cookie,readCookie} = require("./sessions");

async function body(req) {
  if (req.headers["content-type"] !== "application/json") throw Error("Expected JSON.");
  let size = 0;
  const chunks = [];
  for await (const part of req) {
    size += part.length;
    if (size > 4096) throw Error("Input too large.");
    chunks.push(part);
  }
  const data = JSON.parse(Buffer.concat(chunks).toString());
  if (!data || typeof data !== "object" || Array.isArray(data)) throw Error("Invalid request.");
  return data;
}

function server(db) {
  const tokens = sessions();
  const gate = require("./limits")();
  return http.createServer({requestTimeout:15000},async (req,res)=>{
    res.setHeader("Cache-Control","no-store");
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Content-Security-Policy","default-src 'self'; connect-src http: https:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    const reply = (code,data)=>{
      res.writeHead(code,{"Content-Type":"application/json"});
      res.end(JSON.stringify(data));
    };
    const host = "127.0.0.1:"+req.socket.localPort;
    if (req.headers.host !== host || (req.method !== "GET" && req.headers.origin !== "http://"+host)) {
      return reply(403,{error:"Local requests only."});
    }
    const token = readCookie(req.headers.cookie);
    const user = tokens.get(token);
    if (req.method === "GET" && req.url === "/api/me") return reply(200,{user:user || null});
    if (req.method === "POST" && ["/api/login","/api/register","/api/logout"].includes(req.url)) {
      let data;
      try { data = await body(req); }
      catch { return reply(400,{error:"Invalid JSON request."}); }
      if (req.url === "/api/logout") {
        tokens.revoke(token);
        res.setHeader("Set-Cookie",cookie(""));
        return reply(200,{user:null});
      }
      if (!gate.acquire()) return reply(429,{error:"Busy or too many attempts. Try again later."});
      try {
        const register = req.url === "/api/register";
        const account = await db[register ? "create" : "verify"](data.name,data.password);
        if (!account) return reply(401,{error:"Incorrect username or password."});
        tokens.revoke(token);
        res.setHeader("Set-Cookie",cookie(tokens.issue(account)));
        return reply(200,{user:account});
      } catch {
        return reply(400,{error:"Check the username and password. Registration needs an unused name."});
      } finally { gate.release(); }
    }
    return reply(404,{error:"Unknown route."});
  });
}
module.exports = server;
