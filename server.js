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
    res.setHeader("Content-Security-Policy","default-src 'self'; img-src 'self' data:; connect-src http: https:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    const reply = (code,data)=>{
      res.writeHead(code,{"Content-Type":"application/json"});
      res.end(JSON.stringify(data));
    };
    const host = "127.0.0.1:"+req.socket.localPort;
    if (req.headers.host !== host || (req.method !== "GET" && req.headers.origin !== "http://"+host)) {
      return reply(403,{error:"Local requests only."});
    }
    const token = readCookie(req.headers.cookie);
    const session = tokens.get(token);
    const user = session ? {...session,role:db.team.role(session.id)} : null;
    if(req.url==="/api/team" && ["GET","POST"].includes(req.method)){
      if(!user) return reply(401,{error:"Please sign in again."});
      try {
        if(req.method==="POST"){
          const input=await body(req);
          if(!tokens.get(token)) return reply(401,{error:"Session expired."});
          db.team.act(user,input);
        }
        return reply(200,db.team.read(user));
      } catch(error){return reply(400,{error:error.message});}
    }
    if (req.method === "GET" && req.url === "/api/me") return reply(200,{user:user || null});
    if (req.method === "POST" && ["/api/password","/api/login","/api/register","/api/logout"].includes(req.url)) {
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
        if (req.url === "/api/password") {
          if (!user || !tokens.get(token)) return reply(401,{error:"Sign in again."});
          try {
            await db.change(user.id,data.current,data.next);
          } catch {
            return reply(400,{error:"Check the current password and choose a different password of 15-256 characters."});
          }
          tokens.revokeUser(user.id);
          res.setHeader("Set-Cookie",cookie(""));
          return reply(200,{user:null});
        }
        const register = req.url === "/api/register";
        const account = await db[register ? "create" : "verify"](data.name,data.password);
        if (!account) return reply(401,{error:"Incorrect username or password."});
        account.role=db.team.role(account.id);
        if(!register && data.portal && data.portal!==account.role) return reply(403,{error:"Select the portal assigned to your account."});
        tokens.revoke(token);
        res.setHeader("Set-Cookie",cookie(tokens.issue(account)));
        return reply(200,{user:account});
      } catch {
        return reply(400,{error:"Check the username and password. Registration needs an unused name."});
      } finally { gate.release(); }
    }
    const files = ["workbench/tools/traceability.js","workbench/tools/dependency_impact.js","workbench/tools/redaction.js","workbench/tools/performance.js","workbench/tools/pagination.js","workbench/tools/mock_fixtures.js","workbench/tools/release_gate.js","workbench/tools/run_diagnostics.js","workbench/tools/test_design.js","workbench/tools/api_inventory.js","workbench/tools/response_policy.js","workbench/tools/http_requests.js","workbench/tools/schemas.js","workbench/tools/semantic.js","workbench/tools/pointers.js","workbench/core.js","workbench/registry.js","workbench-ui.js","portals.js","overview.js","style.css","reports.js","pdf.js","report-zip.js","workbook.js","report-ui.js","metrics.js","metrics-ui.js","regression.js","regression-ui.js","collections.js","collections-ui.js","account-ui.js","archive.js","schema.js","client.js","compare.js","dashboard.js","ui.js",
      "requests.js","schema-ui.js","history-ui.js"];
    if (req.method === "GET" && (req.url === "/" || files.includes(req.url.slice(1)))) {
      const file = req.url === "/" ? "index.html" : req.url.slice(1);
      const type = {".js":"text/javascript",".css":"text/css",".html":"text/html"}[path.extname(file)];
      return fs.readFile(path.join(__dirname,file),(error,bytes)=>{
        if (error) return reply(404,{error:"Missing file."});
        res.writeHead(200,{"Content-Type":type+"; charset=utf-8"});
        res.end(bytes);
      });
    }
    return reply(404,{error:"Unknown route."});
  });
}
module.exports = server;

if (require.main === module) {
  const folder = path.join(__dirname,".contractlens");
  fs.mkdirSync(folder,{recursive:true,mode:0o700});
  const db = require("./accounts")(path.join(folder,"users.sqlite"));
  require("./provision")(db).then(()=>server(db).listen(4173,"127.0.0.1",()=>console.log("Open http://127.0.0.1:4173"))).catch(error=>{console.error(error);process.exitCode=1;});
}
