const hosted = location.protocol === "http:" && location.host === "127.0.0.1:4173";
async function accountRequest(route,data) {
  const options = data ? {
    method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(data)
  } : {};
  const response = await fetch("/api/"+route,options);
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Account request failed.");
  return result.user;
}
function showAccount(user) {
  syncPortal(user);
  el("who").textContent = user ? user.name : "Sign in";
  el("authTitle").textContent = user ? "Account settings" : "Welcome back";
  el("changePassword").hidden = !user;
  el("logout").hidden = !user;
  el("access").hidden = !!user;
  el("accountStatus").textContent = user ? "Signed in as "+user.name : "Sign in or create a local account.";
}
function accountError(error) {
  el("accountStatus").textContent = error.message;
}
let profile;
async function profileKey() {
  if (!hosted) return "entries";
  await readyAccount;
  if (profile === undefined) throw Error("Account unavailable. Reload to retry.");
  const current = await accountRequest("me");
  if (current?.id !== profile?.id) throw Error("Session changed. Reload before using history.");
  return current ? "user:"+current.id : "entries";
}
let readyAccount;
if (!hosted) {
  el("accountStatus").textContent = "For accounts, run npm start and open http://127.0.0.1:4173. Offline tools still work.";
} else {
  readyAccount = accountRequest("me").then(user=>{
    profile = user;
    showAccount(user);
  }).catch(accountError);
}
el("access").onsubmit = async event => {
  event.preventDefault();
  const route = event.submitter === el("register") ? "register" : "login";
  try {
    await accountRequest(route,{name:el("loginName").value,password:el("loginPassword").value,portal:el("portal").value});
    history.replaceState(null,"","#team");
    location.reload();
  } catch (error) { accountError(error); }
  finally { el("loginPassword").value = ""; }
};
el("logout").onclick = async () => {
  try {
    await accountRequest("logout",{});
    location.reload();
  } catch (error) { accountError(error); }
};

if (hosted) {
  async function refreshSession() {
    if (profile === undefined) return;
    try {
      const current = await accountRequest("me");
      if (current?.id !== profile?.id || current?.role !== profile?.role) location.reload();
    } catch {
      el("accountStatus").textContent = "Cannot reach the local account server.";
    }
  }
  window.addEventListener("focus",refreshSession);
  setInterval(refreshSession,60000);
}

el("changePassword").onsubmit = async event => {
  event.preventDefault();
  try {
    await accountRequest("password",{current:el("currentPass").value,next:el("nextPass").value});
    location.reload();
  } catch (error) { accountError(error); }
  finally { el("changePassword").reset(); }
};
