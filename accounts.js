const {DatabaseSync} = require("node:sqlite");
const {randomUUID} = require("node:crypto");
const {username,hash,matches} = require("./passwords");

function accounts(file) {
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      salt TEXT NOT NULL,
      digest TEXT NOT NULL
    );
  `);
  const lookup = name => db.prepare("SELECT * FROM users WHERE name=?").get(name);
  return {
    async verify(input,password) {
      const row = lookup(username(input));
      if (!await matches(password,row)) return null;
      return {id:row.id,name:row.name};
    },
    close:()=>db.close(),
    async create(input,password) {
      const name = username(input);
      const id = randomUUID();
      const {salt,digest} = await hash(password);
      const row = db.prepare("INSERT OR IGNORE INTO users VALUES (?,?,?,?)").run(id,name,salt,digest);
      if (!row.changes) throw Error("Username is taken.");
      return {id,name};
    }
  };
}
module.exports = accounts;
