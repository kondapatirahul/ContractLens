const test = require("node:test");
const assert = require("node:assert/strict");
const reports = require("./reports");
test("comparison exports field metadata only",()=>{
  const doc = reports.comparison([{status:"Removed",path:"$.name",from:"string",to:"-",body:"secret"}]);
  assert.equal(doc.sections[0].rows[1][1],1);
  assert.ok(!JSON.stringify(doc).includes("secret"));
});
test("a clean validation is still reportable",()=>{
  assert.equal(reports.validation([]).sections[0].rows[0][1],"Passed");
});
test("stopped runs do not invent missing timings",()=>{
  const doc=reports.regression({mode:"live",stopped:true,planned:3,results:[
    {name:"Orders",status:null,ms:0,failures:["Timeout","Missing"]}
  ]});
  assert.equal(doc.sections[0].rows[1][1],"Partial");
  assert.equal(doc.sections[1].rows[0][3],null);
  assert.equal(doc.sections[2].rows.length,2);
});

const workbook = require("./workbook");
test("formula-like labels stay text, numbers stay numeric",()=>{
  const text=workbook.sheet({columns:["Case","Time"],rows:[["=A1<&",0]]});
  assert.match(text,/=A1&lt;&amp;/);
  assert.ok(!text.includes("<f>"));
  assert.ok(text.includes("<v>0</v>"));
});
test("workbook contains each worksheet",async()=>{
  const blob=workbook.build(reports.validation([]));
  const bytes=Buffer.from(await blob.arrayBuffer());
  assert.equal(bytes.readUInt32LE(),0x04034b50);
  assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);
  assert.ok(bytes.includes("xl/worksheets/sheet2.xml"));
});

const pdf = require("./pdf");
test("long paths continue without losing characters",()=>{
  const path="a".repeat(6000);
  const pages=pdf.layout(reports.validation([{path,keyword:"type",message:"wrong"}]));
  assert.ok(pages.length>2);
  assert.equal(pages.slice(1).flatMap(p=>p.lines.map(line=>line.cells[0])).join(""),path);
});
test("PDF offsets reference actual objects",async()=>{
  const data=await pdf.build(reports.validation([{path:"(x)\\",keyword:"type",message:"wrong"}])).text();
  const start=Number(data.split("startxref\n")[1].split("\n")[0]);
  assert.equal(data.slice(start,start+4),"xref");
  const entries=data.slice(start).split("\n").slice(3,11);
  entries.forEach((entry,i)=>assert.ok(data.slice(Number(entry.slice(0,10))).startsWith((i+1)+" 0 obj")));
  assert.ok(data.includes("Page 2 of 2"));
});

test("performance filters and missing measurements survive export",()=>{
  const doc=reports.performance({source:"live",caseFilter:"Orders",thresholdMs:300,
    includesPartial:true,summary:{total:1,failed:1,missing:1,passRate:0,p50:null,p95:null,maximum:null},
    cases:[],statuses:[["No response",1]],runs:[]});
  const overview=Object.fromEntries(doc.sections[0].rows);
  assert.equal(overview["Case filter"],"Orders");
  assert.equal(overview["Pass rate (%)"],0);
  assert.equal(overview["P95 (ms)"],null);
  assert.ok(workbook.sheet(doc.sections[0]).includes("N/A"));
});
test("oversized cells fail visibly",()=>{
  assert.throws(()=>workbook.sheet({columns:["Name"],rows:[["x".repeat(32768)]]}),/32767/);
});
