const spaces={
 QA:["QA analyst","Test workspace","Compare responses and report defects to a developer."],
 Developer:["Developer","My engineering queue","Pick up assigned work and submit a resolution."],
 Lead:["Team lead","Release review","Balance workloads and approve or return fixes."],
 Admin:["Administrator","Access management","Assign team roles and review the activity log."]
};
const escapeText=x=>String(x).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
let draftIssue="",portalRevision=0;
function choosePortal(){
 const role=el("portal").value;
 el("account").dataset.role=role;
 el("authTitle").textContent=spaces[role][0]+" sign in";
 el("purpose").textContent=spaces[role][2];
 el("register").hidden=role!=="QA";
 el("loginPassword").value="";
}
function syncPortal(user){
 el("doors").hidden=!!user;
 el("fileIssue").hidden=user?.role!=="QA";
 if(!user) { selectRoute(); choosePortal(); }
}
function selectRoute(){
 const portal=location.hash.slice(7);
 if(location.hash.startsWith("#login-")&&Object.hasOwn(spaces,portal)){
   el("portal").value=portal;
   if(!profile)choosePortal();
 }
}
window.addEventListener("hashchange",selectRoute);
el("portal").onchange=()=>{
 history.replaceState(null,"","#login-"+el("portal").value);
 choosePortal();
};
for(const [key,[name,title]] of Object.entries(spaces)){
 const link=document.createElement("a");
 link.href="#login-"+key;
 link.dataset.role=key;
 link.innerHTML='<small>'+name+'</small><h2>'+title+'</h2>Sign in →';
 link.onclick=()=>{el("portal").value=key;choosePortal()};
 el("doors").append(link);
}
el("fileIssue").onclick=()=>{
 draftIssue=report.map(row=>row.status+" "+row.path+" ("+row.from+" → "+row.to+")").join("\n").slice(0,1200);
};
async function renderTeam(command){
 const rev=++portalRevision;
 if(location.hash!=="#team")return;
 const desk=el("desk"),status=el("deskNotice");
 status.textContent="";
 await readyAccount;
 if(!profile){
   desk.innerHTML='<h1>Choose your team portal</h1><p>Sign in to see your assigned work. Personal testing tools are also available as a guest.</p><a class="primary" href="#account">Sign in →</a>';
   return;
 }
 try{
 const res=await fetch("/api/team",command?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(command)}:{});
 const data=await res.json();
 if(rev!==portalRevision)return;
 if(!res.ok){if(res.status===401)desk.replaceChildren();throw Error(data.error)}
 const {role,people,tickets,events}=data;
 const e=escapeText;
 const options=values=>values.map(x=>'<option>'+e(x)+'</option>').join("");
 const choices=role==="Admin"?"":options(people);
 const counts=["Open","In progress","Review","Closed"].map(label=>[label,tickets.filter(t=>t.state===label).length]);
 const cards=role==="Admin"?Object.keys(spaces).map(k=>[k,people.filter(x=>x.role===k).length]):counts;
 desk.dataset.role=role;
 desk.innerHTML=`<div class="banner"><small>${spaces[role][0]} / ${e(profile.name)}</small><h1>${spaces[role][1]}</h1><p>${spaces[role][2]}</p><button id="fetchTeam">Refresh</button> <a href="#account">Account & sign out →</a></div>
 <div class="kpis">${cards.map(([key,value])=>'<article>'+key+'<h2>'+value+'</h2></article>').join("")}</div>`;
 el("fetchTeam").onclick=()=>renderTeam();
 const add=html=>desk.insertAdjacentHTML("beforeend",html);
 if(role==="Admin"){
 add(`<div class="inputs"><article><h2>Team directory</h2>${people.map(p=>`<form class="line" data-action="role" data-id="${e(p.id)}"><strong>${e(p.name)}</strong>${p.id===profile.id?"You":`<select aria-label="Role for ${e(p.name)}" name="role">${options([p.role,...Object.keys(spaces).filter(x=>x!==p.role)])}</select><button>Update</button>`}</form>`).join("")}</article><article><h2>Activity · UTC</h2>${events.map(item=>`<p><small>${e(item.stamp)}</small><br>${e(item.actor)} · ${e(item.message)}</p>`).join("")||"Activity appears here after your first issue."}</article></div>`);
 return;
 }
 if(role==="QA"){
 add(`<article><div class="bar"><h2>Report an API defect</h2><a href="#dashboard">Compare responses →</a></div>
 <form data-action="create"><div class="line"><input required name="title" placeholder="Issue title" maxlength="100"><select name="priority" aria-label="Priority">${options(["High","Medium","Low"])}</select><select name="owner" required aria-label="Developer">${choices}</select></div>
 <textarea required maxlength="1200" name="detail" placeholder="Expected and actual behavior. Leave out credentials and private data.">${e(draftIssue)}</textarea><button class="primary">Assign defect</button></form></article>`);
 draftIssue="";
 }
 if(role==="Lead")add('<article><h2>Developer workload</h2>'+people.map(name=>'<p>'+e(name)+' · '+tickets.filter(t=>t.owner===name&&t.state!=="Closed").length+' active</p>').join("")+'</article>');
 if(role==="Developer")add('<p><a href="#requests">Reproduce in Requests →</a> &nbsp; <a href="#suites">Run regression tests →</a></p>');
 add('<div class="bar"><h2>Issues</h2><select id="stage" aria-label="Filter by status">'+options(["All",...counts.map(x=>x[0])])+'</select></div>');
 if(!tickets.length)add("<article>No issues yet.</article>");
 for(const t of tickets){
 const form=(action,label,fields="")=>`<form class="line" data-id="${t.id}" data-action="${action}">${fields}<button>${label}</button></form>`;
 const note='<input name="note" required maxlength="500" placeholder="Resolution or feedback">';
 let controls="";
 if(role==="Developer"&&t.state==="Open")controls=form("start","Start work");
 if(role==="Developer"&&t.state==="In progress")controls=form("submit","Submit for review",note);
 if(role==="Lead"&&t.state==="Review")controls=form("approve","Approve & close")+form("return","Request changes",note);
 if(role==="Lead"&&t.state!=="Closed")controls+=form("assign","Reassign",'<select aria-label="New developer" required name="owner"><option value="">Choose developer</option>'+options(people.filter(n=>n!==t.owner))+'</select>');
 add(`<article data-stage="${t.state}"><small>#${t.id} · ${e(t.priority)} · ${t.state}</small><h2>${e(t.title)}</h2>${e(t.author)} → ${e(t.owner)}<pre>${e(t.detail)}</pre>${t.note?"<p>Latest note · "+e(t.note)+"</p>":""}${controls}</article>`);
 }
 el("stage").onchange=event=>desk.querySelectorAll("[data-stage]").forEach(card=>card.hidden=event.target.value!=="All"&&event.target.value!==card.dataset.stage);
 }catch(error){status.textContent=error.message;status.scrollIntoView();}
}
el("desk").onsubmit=async event=>{
 event.preventDefault();
 const f=event.target;
 if(!f.dataset.action)return;
 const fields=Object.fromEntries(new FormData(f));
 const id=f.dataset.action==="role"?f.dataset.id:Number(f.dataset.id);
 event.submitter.disabled=true;
 await renderTeam({...fields,action:f.dataset.action,id});
 event.submitter.disabled=false;
};
window.addEventListener("hashchange",()=>renderTeam());
window.addEventListener("DOMContentLoaded",()=>renderTeam());
