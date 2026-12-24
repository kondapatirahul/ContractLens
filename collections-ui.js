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
    shelf("shelfNotice").textContent = "Saved "+item.name;
  } catch (error) { notifyShelf(error); }
};
