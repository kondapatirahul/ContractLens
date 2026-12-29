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
    team:require("./team")(db),
    hasAdmin:()=>!!db.prepare("SELECT id FROM membership WHERE role='Admin'").get(),
    async verify(input,password) {
      const row = lookup(username(input));
      if (!await matches(password,row)) return null;
      return {id:row.id,name:row.name};
    },
    async change(id,current,next) {
      const row = db.prepare("SELECT * FROM users WHERE id=?").get(id);
      if (!await matches(current,row)) throw Error("Incorrect password.");
      if (current === next) throw Error("Choose a different password.");
      const {salt,digest} = await hash(next);
      const result = db.prepare("UPDATE users SET salt=?, digest=? WHERE id=? AND digest=?")
        .run(salt,digest,id,row.digest);
      if (!result.changes) throw Error("Account changed.");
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
