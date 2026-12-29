
const {randomBytes}=require("node:crypto");
async function provision(db){
  if(db.hasAdmin()) return;
  console.log("First run only: save these local usernames and passwords privately. Change them in Account settings.");
  for(const role of ["QA","Developer","Lead","Admin"]){
    const name=role.toLowerCase()+"_"+randomBytes(2).toString("hex");
    const password=randomBytes(16).toString("base64url");
    const account=await db.create(name,password);
    db.team.set(account.id,role);
    console.log(role.padEnd(12),name.padEnd(20),password);
  }
}
module.exports=provision;
