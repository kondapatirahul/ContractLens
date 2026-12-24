const {randomBytes,scrypt,timingSafeEqual} = require("node:crypto");
const derive = require("node:util").promisify(scrypt);

function username(value) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{3,32}$/.test(value)) {
    throw new Error("Use 3-32 letters, digits, underscores or hyphens.");
  }
  return value.toLowerCase();
}
async function hash(password,salt=randomBytes(16).toString("hex")) {
  if (typeof password !== "string" || password.length < 15 || password.length > 256) {
    throw new Error("Use a password of 15-256 characters.");
  }
  const key = await derive(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024});
  return {salt,digest:key.toString("hex")};
}
async function matches(password,record) {
  const candidate = await hash(password,record?.salt);
  return !!record && timingSafeEqual(Buffer.from(candidate.digest,"hex"),Buffer.from(record.digest,"hex"));
}
module.exports = {username,hash,matches};
