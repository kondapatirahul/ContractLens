const workbook = (() => {
  const zip = typeof module==="undefined" ? reportZip : require("./report-zip");
  const ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  function xml(value) {
    const text=String(value ?? "N/A");
    if (text.length>32767) throw Error("Excel cells support at most 32767 characters. Use JSON for longer values.");
    return text.replace(/_x[0-9A-Fa-f]{4}_/g,m=>"_x005F_"+m.slice(1))
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g," ")
      .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  }
  function sheet(section) {
    const data=[section.columns,...section.rows];
    const letter=i=>String.fromCharCode(65+i);
    const columns=section.columns.map((_,i)=>{
      const size=data.reduce((n,row)=>Math.max(n,String(row[i]).length),12);
      return '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.min(64,size+5)+'" customWidth="1"/>';
    });
    const rows=data.map((row,i)=>{
      const cells=row.map((value,j)=>{
        const address=letter(j)+(i+1);
        const attr=' r="'+address+'" s="'+(i===0 ? 1 : 0)+'"';
        if (typeof value==="number" && Number.isFinite(value)) return '<c'+attr+'><v>'+value+'</v></c>';
        return '<c'+attr+' t="inlineStr"><is><t xml:space="preserve">'+xml(value)+'</t></is></c>';
      });
      return '<row r="'+(i+1)+'">'+cells.join("")+'</row>';
    });
    return '<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0">'+
      '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'+
      '<cols>'+columns.join("")+'</cols><sheetData>'+rows.join("")+'</sheetData>'+
      '<autoFilter ref="A1:'+letter(section.columns.length-1)+data.length+'"/></worksheet>';
  }
  return {sheet};
})();
if (typeof module !== "undefined") module.exports = workbook;
