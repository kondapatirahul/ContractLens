function limits(now=Date.now) {
  let until = 0;
  let count = 0;
  let busy = false;
  return {
    acquire() {
      if (busy) return false;
      if (now() >= until) {
        until = now()+60000;
        count = 0;
      }
      if (count >= 12) return false;
      count++;
      busy = true;
      return true;
    },
    release() { busy = false; }
  };
}
module.exports = limits;
