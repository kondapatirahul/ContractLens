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
  function build(doc) {
    const files={};
    const relationships=items=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
      items.map(([type,target],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>').join("")+'</Relationships>';
    const links=[],types=[["workbook","sheet.main"],["styles","styles"]];
    const tabs=doc.sections.map((section,i)=>{
      const name="worksheets/sheet"+(i+1);
      files["xl/"+name+".xml"]=sheet(section);
      links.push(["worksheet",name+".xml"]);
      types.push([name,"worksheet"]);
      return '<sheet name="'+xml(section.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>';
    });
    links.push(["styles","styles.xml"]);
    files["_rels/.rels"]=relationships([["officeDocument","xl/workbook.xml"]]);
    files["xl/_rels/workbook.xml.rels"]=relationships(links);
    files["xl/workbook.xml"]='<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+tabs.join("")+'</sheets></workbook>';
    files["[Content_Types].xml"]='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
      '<Default Extension="xml" ContentType="application/xml"/>'+
      types.map(([name,type])=>'<Override PartName="/xl/'+name+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+type+'+xml"/>').join("")+'</Types>';
    files["xl/styles.xml"]='<styleSheet xmlns="'+ns+'">'+
      '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts>'+
      '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF243660"/><bgColor indexed="64"/></patternFill></fill></fills>'+
      '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
      '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>'+
      '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>'+
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    return zip(files);
  }
  return {sheet,build};
})();
if (typeof module !== "undefined") module.exports = workbook;
