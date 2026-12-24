const reportPdf = (() => {
  function ascii(value) {
    return String(value ?? "N/A").replace(/[^\x20-\x7e]/gu,c=>"\\u{"+c.codePointAt(0).toString(16)+"}");
  }
  function wrap(value,size) {
    const text=ascii(value), parts=[];
    for(let i=0;i<text.length;i+=size) parts.push(text.slice(i,i+size));
    return parts.length ? parts : [""];
  }
  function layout(doc) {
    const pages=[];
    for(const section of doc.sections) {
      const widths=section.columns.map((_,i)=>section.rows.reduce((n,row)=>Math.max(n,Math.min(54,ascii(row[i]).length)),14));
      const total=widths.reduce((n,w)=>n+w,0);
      const sizes=widths.map(w=>Math.floor(16+(143-widths.length*16)*w/total));
      function next() {
        if(pages.length>=500) throw Error("Over 500 pages. Export Excel or filter the report.");
        const page={section:section.name,columns:section.columns,sizes,lines:[]};
        pages.push(page);
        return page;
      }
      let page=next();
      if (!section.rows.length) page.lines.push({cells:["No entries"],shade:false});
      section.rows.forEach((row,index)=>{
        const columns=row.map((value,i)=>wrap(value,sizes[i]));
        const height=Math.max(...columns.map(col=>col.length));
        if(height<=32 && page.lines.length+height>32) page=next();
        for(let i=0;i<height;i++) {
          if(page.lines.length===32) page=next();
          page.lines.push({cells:columns.map(col=>col[i] || ""),shade:index%2===0});
        }
      });
    }
    return pages;
  }
  return {layout};
})();
if (typeof module !== "undefined") module.exports = reportPdf;
