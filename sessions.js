const {randomBytes} = require("node:crypto");
const lifetime = 8*60*60*1000;
function sessions(clock=Date.now) {
  const active = new Map();
  function prune() {
    for (const [key,row] of active) if (clock()>=row.expires) active.delete(key);
  }
  return {
    issue(user) {
      prune();
      const token = randomBytes(32).toString("hex");
      active.set(token,{user,expires:clock()+lifetime});
      return token;
    },
    get(token) {
      prune();
      return active.get(token)?.user;
    },
    revokeUser(id) {
      for (const [key,row] of active) if (row.user.id === id) active.delete(key);
    },
    revoke(token) { active.delete(token); }
  };
}
function readCookie(raw="") {
  return raw.split(";").map(x=>x.trim()).find(x=>x.startsWith("cl_session="))?.slice(11);
}
function cookie(token) {
  return "cl_session="+token+"; Path=/; HttpOnly; SameSite=Strict; Max-Age="+(token ? lifetime/1000 : 0);
}
module.exports = {sessions,lifetime,readCookie,cookie};
