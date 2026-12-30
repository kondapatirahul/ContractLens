(function () {
  "use strict";
  const byId = id => document.getElementById(id);
  const tools = byId("workbenchTool");
  const selector = byId("workbenchSearch");
  const editor = byId("workbenchInput");
  const output = byId("workbenchOutput");
  const status = byId("workbenchStatus");
  const description = byId("workbenchDescription");
  const exportButton = byId("workbenchExport");
  let result = null;
  const catalog = ContractWorkbench.catalog();

  function updateCatalog() {
    const previous = tools.value;
    const query = selector.value.trim().toLowerCase();
    tools.replaceChildren();
    const matches = catalog.filter(item => [item.title, item.description, item.group].some(text => text.toLowerCase().includes(query)));
    for (const group of new Set(matches.map(item => item.group))) {
      const section = document.createElement("optgroup");
      section.label = group;
      for (const item of matches.filter(item => item.group === group)) {
        const option = document.createElement("option");
        option.value = item.id;
        option.textContent = item.title;
        section.append(option);
      }
      tools.append(section);
    }
    if (matches.some(item => item.id === previous)) tools.value = previous;
    updateDescription();
    byId("workbenchRun").disabled = !matches.length;
    byId("workbenchSample").disabled = !matches.length;
  }

  function updateDescription() {
    const tool = catalog.find(item => item.id === tools.value);
    description.textContent = tool ? tool.description : "No tools match your search.";
    output.textContent = "";
    status.textContent = "";
    result = null;
    exportButton.disabled = true;
  }

  selector.addEventListener("input", updateCatalog);
  tools.addEventListener("change", updateDescription);
  byId("workbenchSample").addEventListener("click", () => {
    const tool = catalog.find(item => item.id === tools.value);
    if (tool) editor.value = JSON.stringify(tool.example, null, 2);
    status.textContent = "Example loaded.";
  });
  editor.addEventListener("input", () => {
    result = null;
    output.textContent = "";
    exportButton.disabled = true;
  });
  byId("workbenchRun").addEventListener("click", () => {
    result = null;
    exportButton.disabled = true;
    output.textContent = "";
    try {
      result = ContractWorkbench.execute(tools.value, ContractCore.parse(editor.value));
      output.textContent = JSON.stringify(result, null, 2);
      status.textContent = "Analysis completed locally.";
      exportButton.disabled = false;
    } catch (error) {
      status.textContent = error.message;
    }
  });
  exportButton.addEventListener("click", () => {
    if (result === null) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], {type:"application/json"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = "contractlens-" + tools.value + ".json";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  byId("workbenchClear").addEventListener("click", () => {
    editor.value = "";
    updateDescription();
  });
  updateCatalog();
})();
