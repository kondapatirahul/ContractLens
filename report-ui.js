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
    source.parentElement.append(button);
  }
}
reportButtons("save",()=>reports.comparison(report));
reportButtons("reportFile",()=>reports.validation(findings));
reportButtons("exportRun",()=>reports.regression(lastRun));
reportButtons("exportMetrics",()=>reports.performance(performanceReport()));
