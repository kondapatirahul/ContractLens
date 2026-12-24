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
    revoke(token) { active.delete(token); }
  };
}
module.exports = {sessions,lifetime};
