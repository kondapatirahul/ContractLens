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
  function render(title,page,number,count) {
    let stream="";
    function text(x,y,value,size=8,font="F1",color="0.09 0.15 0.26") {
      const safe=ascii(value).replace(/[\\()]/g,c=>"\\"+c);
      stream+=color+" rg BT /"+font+" "+size+" Tf "+x+" "+y+" Td ("+safe+") Tj ET\n";
    }
    function box(y,height,color) { stream+=color+" rg 36 "+y+" 770 "+height+" re f\n"; }
    function cells(values,y,header=false) {
      let x=43;
      values.forEach((value,i)=>{
        text(x,y,value,8,header ? "F2" : "F1",header ? "1 1 1" : "0.09 0.15 0.26");
        x+=(page.sizes[i]+2)*4.8;
      });
    }
    text(36,558,"CONTRACTLENS    /    QA REPORT",10,"F2","0.27 0.22 0.73");
    text(36,528,title,21,"F2");
    text(36,503,page.section,13,"F2");
    box(469,23,"0.12 0.19 0.34");
    cells(page.columns,477,true);
    page.lines.forEach((line,i)=>{
      const y=455-i*13;
      if(line.shade) box(y-3,13,"0.94 0.96 0.99");
      cells(line.cells,y);
    });
    text(36,22,"ContractLens   /   "+page.section,9,"F2");
    text(710,22,"Page "+number+" of "+count,9,"F2");
    return stream;
  }
  function build(doc) {
    const pages=layout(doc);
    const objects=[
      "<< /Type /Catalog /Pages 2 0 R >>","",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"
    ];
    const kids=[];
    pages.forEach((page,i)=>{
      const content=render(doc.title,page,i+1,pages.length);
      const id=objects.length+1;
      kids.push(id+" 0 R");
      objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents "+(id+1)+" 0 R >>");
      objects.push("<< /Length "+content.length+" >>\nstream\n"+content+"endstream");
    });
    objects[1]="<< /Type /Pages /Count "+kids.length+" /Kids ["+kids.join(" ")+"] >>";
    let out="%PDF-1.4\n";
    const offsets=[];
    objects.forEach((object,i)=>{
      offsets.push(out.length);
      out+=(i+1)+" 0 obj\n"+object+"\nendobj\n";
    });
    const start=out.length;
    out+="xref\n0 "+(objects.length+1)+"\n0000000000 65535 f \n";
    for(const offset of offsets) out+=String(offset).padStart(10,"0")+" 00000 n \n";
    out+="trailer\n<< /Size "+(objects.length+1)+" /Root 1 0 R >>\nstartxref\n"+start+"\n%%EOF\n";
    return new Blob([out],{type:"application/pdf"});
  }
  return {layout,render,build};
})();
if (typeof module !== "undefined") module.exports = reportPdf;
