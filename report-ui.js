function downloadReport(doc,format) {
  const blob = format==="pdf" ? reportPdf.build(doc) : workbook.build(doc);
  const link=document.createElement("a");
  link.href=URL.createObjectURL(blob);
  link.download="contractlens-"+doc.title.toLowerCase().replaceAll(" ","-")+"."+format;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function reportButtons(id,read) {
  const source=el(id);
  const group=document.createElement("span");
  group.className="reportButtons";
  source.after(group);
  for (const format of ["pdf","xlsx"]) {
    const button=document.createElement("button");
    button.type="button";
    button.textContent=format==="pdf" ? "PDF" : "Excel";
    button.title=format==="pdf" ? "Full report. Unicode characters use code point escapes." : "Full Excel workbook";
    button.onclick=()=>{
      try {
        if (source.disabled) throw Error("Run the check first.");
        downloadReport(read(),format);
      } catch (error) { alert(error.message); }
    };
    button.disabled=source.disabled;
    new MutationObserver(()=>{button.disabled=source.disabled;}).observe(source,{attributes:true,attributeFilter:["disabled"]});
    group.append(button);
  }
}
reportButtons("save",()=>reports.comparison(report));
reportButtons("reportFile",()=>reports.validation(findings));
reportButtons("exportRun",()=>reports.regression(lastRun));
reportButtons("exportMetrics",()=>reports.performance(performanceReport()));
const csvButton=el("exportCsv");
if (csvButton) {
  const saveButton=el("save");
  const syncCsv=()=>{csvButton.disabled=saveButton.disabled;};
  syncCsv();
  new MutationObserver(syncCsv).observe(saveButton,{attributes:true,attributeFilter:["disabled"]});
  csvButton.onclick=()=>{
    try {
      if (saveButton.disabled) throw Error("Run the check first.");
      const blob=new Blob([reports.comparisonCsv(report)],{type:"text/csv;charset=utf-8"});
      const link=document.createElement("a");
      link.href=URL.createObjectURL(blob);
      link.download="contractlens-comparison.csv";
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    } catch (error) { alert(error.message); }
  };
}
const perfCsvButton=el("exportPerformanceCsv");
if (perfCsvButton) {
  perfCsvButton.onclick=()=>{
    try {
      const blob=new Blob([reports.performanceCsv(performanceReport())],{type:"text/csv;charset=utf-8"});
      const link=document.createElement("a");
      link.href=URL.createObjectURL(blob);
      link.download="contractlens-performance.csv";
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    } catch (error) { el("metricNote").textContent=error.message; }
  };
}
