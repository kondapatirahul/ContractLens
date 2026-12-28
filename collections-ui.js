const shelf = id=>document.getElementById(id);
let templates = [];
async function workspace(section,update) {
  const owner = await profileKey();
  return archive.store(update,globalThis.indexedDB,section+":"+owner);
}
function notifyShelf(error) {
  shelf("shelfNotice").textContent = error.message;
}
function currentTemplate() {
  return library.template({
    group:shelf("groupName").value,name:shelf("requestName").value,
    method:el("method").value,url:el("endpoint").value,body:el("body").value
  });
}
shelf("storeRequest").onclick = async () => {
  try {
    const item = currentTemplate();
    const rows = await workspace("templates");
    const exists = rows.some(row=>library.key(row)===library.key(item));
    if (exists && !confirm("Replace the saved request named "+item.name+"?")) return;
    library.put(rows,item,exists);
    templates = await workspace("templates",old=>library.put(old,item,exists));
    drawGroups();
    shelf("shelfNotice").textContent = "Saved "+item.name;
  } catch (error) { notifyShelf(error); }
};

function drawGroups() {
  const select = shelf("groupFilter");
  const previous = select.value;
  select.replaceChildren(new Option("All collections",""));
  const options = new Map(templates.map(row=>[row.group.toLowerCase(),row.group]));
  for (const [value,name] of options) select.add(new Option(name,value));
  if (options.has(previous)) select.value = previous;
  drawShelf();
}
function drawShelf() {
  const list = shelf("savedRequests");
  list.replaceChildren();
  const visible = library.search(templates,shelf("groupFilter").value,shelf("requestSearch").value);
  if (!visible.length) list.textContent = "No matching requests.";
  for (const row of visible) {
    const line = document.createElement("div");
    line.className = "bar";
    const text = document.createElement("span");
    text.textContent = row.group+" / "+row.name+" / "+row.method+" "+row.url;
    line.append(text);
    const open = document.createElement("button");
    open.textContent = "Load";
    open.onclick = () => openTemplate(row);
    const copy = document.createElement("button");
    copy.type = "button";
    copy.textContent = "Duplicate";
    copy.setAttribute("aria-label","Duplicate "+row.group+" / "+row.name);
    copy.onclick = async () => {
      try {
        let created;
        templates = await workspace("templates",old=>{
          const next = library.duplicate(old,row);
          created = next[0];
          return next;
        });
        drawGroups();
        shelf("shelfNotice").textContent = "Duplicated as "+created.name;
      } catch (error) { notifyShelf(error); }
    };
    const remove = document.createElement("button");
    remove.textContent = "Delete";
    remove.onclick = async () => {
      if (!confirm("Delete "+row.group+" / "+row.name+"?")) return;
      try {
        templates = await workspace("templates",old=>library.remove(old,row));
        drawGroups();
        shelf("shelfNotice").textContent = "Request deleted.";
      } catch (error) { notifyShelf(error); }
    };
    line.append(open,copy,remove);
    list.append(line);
  }
}
shelf("groupFilter").onchange = drawShelf;
shelf("requestSearch").oninput = drawShelf;
async function refreshShelf() {
  try {
    templates = await workspace("templates");
    drawGroups();
    shelf("shelfNotice").textContent = templates.length+" saved requests";
  } catch (error) { notifyShelf(error); }
}
shelf("refreshShelf").onclick = refreshShelf;
refreshShelf();

function openTemplate(row) {
  if (pending) return notifyShelf(Error("Cancel the running request first."));
  if (["endpoint","headers","body"].some(id=>el(id).value) &&
      !confirm("Replace the current request and clear its headers?")) return;
  shelf("groupName").value = row.group;
  shelf("requestName").value = row.name;
  el("method").value = row.method;
  el("method").onchange();
  el("endpoint").value = row.url;
  shelf("previewText").textContent = "";
  el("body").value = row.body;
  el("headers").value = "";
  invalidate();
  el("endpoint").focus();
}

function resolvedEndpoint() {
  const raw = el("endpoint").value.trim();
  if (!raw.includes("{{") && !raw.includes("}}")) return client.endpoint(raw);
  const env = library.environment("Current",shelf("envBase").value,shelf("envValues").value);
  return client.endpoint(library.resolve(raw,env));
}
function changedEnvironment() {
  composer.oninput();
  shelf("previewText").textContent = "";
}
shelf("envBase").oninput = shelf("envValues").oninput = changedEnvironment;
el("endpoint").addEventListener("input",()=>{ shelf("previewText").textContent = ""; });
shelf("previewUrl").onclick = () => {
  try { shelf("previewText").textContent = resolvedEndpoint(); }
  catch (error) { shelf("previewText").textContent = error.message; }
};

let presets = [];
shelf("saveEnv").onclick = async () => {
  try {
    const item = library.preset(shelf("envName").value,shelf("envBase").value,shelf("envValues").value);
    const rows = await workspace("environments");
    if (rows.some(row=>row.name.toLowerCase()===item.name.toLowerCase()) && !confirm("Overwrite "+item.name+"?")) return;
    library.savePreset(rows,item);
    presets = await workspace("environments",old=>library.savePreset(old,item));
    drawPresets();
    shelf("envNote").textContent = "Saved "+item.name;
  } catch (error) { shelf("envNote").textContent = error.message; }
};

function drawPresets() {
  shelf("envList").replaceChildren(...presets.map(x=>new Option(x.name,x.name)));
  shelf("loadEnv").disabled = !presets.length;
}
async function loadPresets() {
  try {
    presets = await workspace("environments");
    drawPresets();
  } catch (error) { shelf("envNote").textContent = error.message; }
}
shelf("loadEnv").onclick = () => {
  const item = presets.find(x=>x.name===shelf("envList").value);
  if (!item || !confirm("Replace the environment and clear request headers?")) return;
  shelf("envName").value = item.name;
  shelf("envBase").value = item.base;
  shelf("envValues").value = item.raw;
  el("headers").value = "";
  changedEnvironment();
  shelf("previewUrl").click();
  shelf("envNote").textContent = "Loaded "+item.name;
};
loadPresets();

shelf("deleteEnv").onclick = async () => {
  const name = shelf("envList").value;
  if (!name || !confirm("Delete saved preset "+name+"? Current inputs will remain.")) return;
  try {
    presets = await workspace("environments",rows=>rows.filter(x=>x.name!==name));
    drawPresets();
    shelf("envNote").textContent = "Deleted "+name;
  } catch (error) { shelf("envNote").textContent = error.message; }
};

shelf("exportShelf").onclick = () => {
  const rows = library.search(templates,shelf("groupFilter").value,"");
  if (!rows.length) return notifyShelf(Error("Select a nonempty collection."));
  if (confirm("Export "+rows.length+" templates including URLs and JSON bodies? Check for private data first.")) {
    downloadJson("requests.json",library.bundle(rows));
  }
};

shelf("importShelf").onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size>24000000) throw Error("File too large.");
    const data = JSON.parse(await file.text());
    library.merge(await workspace("templates"),data);
    if (!confirm("Import "+data.requests.length+" requests? Review destinations before sending.")) return;
    templates = await workspace("templates",old=>library.merge(old,data));
    shelf("requestSearch").value = "";
    shelf("groupFilter").value = "";
    drawGroups();
    shelf("shelfNotice").textContent = "Imported "+data.requests.length+" requests.";
  } catch (error) { notifyShelf(error); }
  finally { event.target.value = ""; }
};
