const roles=["QA","Developer","Lead","Admin"];
function team(db){
  db.exec(`
    CREATE TABLE IF NOT EXISTS membership(id TEXT PRIMARY KEY,role TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY,title TEXT,detail TEXT,priority TEXT,author TEXT,owner TEXT,state TEXT,note TEXT);
    CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,actor TEXT,message TEXT,stamp TEXT DEFAULT CURRENT_TIMESTAMP);
  `);
  const role=id=>db.prepare("SELECT role FROM membership WHERE id=?").get(id)?.role || "QA";
  const set=(id,value)=>{
    if(!roles.includes(value)) throw Error("Invalid role");
    db.prepare("INSERT OR REPLACE INTO membership VALUES (?,?)").run(id,value);
  };
  const log=(actor,message)=>db.prepare("INSERT INTO events(actor,message) VALUES (?,?)").run(actor,message);
  const members=()=>db.prepare("SELECT id,name FROM users ORDER BY name").all().map(u=>({...u,role:role(u.id)}));
  const list=()=>db.prepare("SELECT * FROM tickets ORDER BY id DESC").all();
  function read(user){
    const r=role(user.id);
    const people=members();
    return {role:r,people:r==="Admin"?people:people.filter(p=>p.role==="Developer").map(p=>p.name),
      tickets:list().filter(t=>r==="Developer"?t.owner===user.name:r==="QA"?t.author===user.name:true),
      events:r==="Admin"?db.prepare("SELECT * FROM events ORDER BY id DESC LIMIT 40").all():[]};
  }
  function act(user,data){
    const r=role(user.id);
    const {action,id,owner,priority}=data;
    const clean=(value,n)=>{
      if(typeof value!=="string"||!value.trim()||value.length>n) throw Error("Complete all fields within the limits.");
      return value.trim();
    };
    function developer(){
      if(!members().some(p=>p.role==="Developer"&&p.name===owner)) throw Error("Choose an active developer.");
      return owner;
    }
    if(action==="role"&&r==="Admin"){
      const person=members().find(p=>p.id===id);
      if(!person||id===user.id) throw Error("Choose another account.");
      if(person.role==="Developer"&&data.role!=="Developer"&&list().some(t=>t.owner===person.name&&t.state!=="Closed")) throw Error("Reassign open work first.");
      set(id,data.role);
      log(user.name,person.name+" → "+data.role);
      return;
    }
    if(action==="create"&&r==="QA"){
      if(!["High","Medium","Low"].includes(priority)) throw Error("Choose a priority.");
      const result=db.prepare("INSERT INTO tickets(title,detail,priority,author,owner,state,note) VALUES(?,?,?,?,?,'Open','')")
        .run(clean(data.title,100),clean(data.detail,1200),priority,user.name,developer());
      log(user.name,"Opened #"+result.lastInsertRowid+" for "+owner);
      return;
    }
    const ticket=list().find(t=>t.id===id);
    if(!ticket) throw Error("Issue unavailable.");
    const mine=r==="Developer"&&ticket.owner===user.name;
    let state, note=ticket.note;
    if(action==="assign"&&r==="Lead"&&ticket.state!=="Closed"){
      db.prepare("UPDATE tickets SET owner=?,state='Open' WHERE id=?").run(developer(),id);
      log(user.name,"Assigned #"+id+" to "+owner);
      return;
    }
    if(mine&&action==="start"&&ticket.state==="Open") state="In progress";
    if(mine&&action==="submit"&&ticket.state==="In progress") state="Review";
    if(r==="Lead"&&ticket.state==="Review"&&action==="approve") state="Closed";
    if(r==="Lead"&&ticket.state==="Review"&&action==="return") state="In progress";
    if(!state) throw Error("Action unavailable for this role or issue state.");
    if(["submit","return"].includes(action)) note=clean(data.note,500);
    db.prepare("UPDATE tickets SET state=?,note=? WHERE id=?").run(state,note,id);
    log(user.name,"#"+id+" → "+state);
  }
  return {role,set,read,act};
}
module.exports=team;
