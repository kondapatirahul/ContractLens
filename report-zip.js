const reportZip = (() => {
  const encode = text=>new TextEncoder().encode(text);
  function crc(bytes) {
    let n = -1;
    for (const byte of bytes) {
      n ^= byte;
      for (let i=0;i<8;i++) n=(n>>>1)^((n&1) ? 0xedb88320 : 0);
    }
    return (n^-1)>>>0;
  }
  function zip(files) {
    const local=[],directory=[];
    let offset=0;
    for (const [path,text] of Object.entries(files)) {
      const name=encode(path), body=encode(text);
      const head=new Uint8Array(30+name.length);
      const h=new DataView(head.buffer);
      h.setUint32(0,0x04034b50,true);
      h.setUint16(4,20,true);
      h.setUint16(12,33,true);
      h.setUint32(14,crc(body),true);
      h.setUint32(18,body.length,true);
      h.setUint32(22,body.length,true);
      h.setUint16(26,name.length,true);
      head.set(name,30);
      const item=new Uint8Array(46+name.length);
      const d=new DataView(item.buffer);
      d.setUint32(0,0x02014b50,true);
      d.setUint16(4,20,true);
      item.set(head.slice(4,30),6);
      d.setUint32(42,offset,true);
      item.set(name,46);
      local.push(head,body);
      directory.push(item);
      offset+=head.length+body.length;
    }
    const end=new Uint8Array(22), view=new DataView(end.buffer);
    view.setUint32(0,0x06054b50,true);
    view.setUint16(8,directory.length,true);
    view.setUint16(10,directory.length,true);
    view.setUint32(12,directory.reduce((n,a)=>n+a.length,0),true);
    view.setUint32(16,offset,true);
    return new Blob([...local,...directory,end],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  }
  return zip;
})();
if (typeof module !== "undefined") module.exports = reportZip;
