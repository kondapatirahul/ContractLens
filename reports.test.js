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

test("empty comparisons produce zero counts and an empty changes section",()=>{
  const doc=reports.comparison([]);
  assert.deepEqual(doc.sections[0].rows,[
    ["Changes",0],
    ["Potential breaks",0]
  ]);
  assert.deepEqual(doc.sections[1].rows,[]);
});

test("validation report preserves root-level and nested violations",()=>{
  const doc=reports.validation([
    {path:"",keyword:"type",message:"Expected object"},
    {path:"/items/0/name",keyword:"required",message:"Missing name"}
  ]);
  assert.deepEqual(doc.sections[1].rows,[
    ["(root)","type","Expected object"],
    ["/items/0/name","required","Missing name"]
  ]);
  assert.equal(doc.sections[0].rows[0][1],"Failed");
});

test("completed regression report counts passed and failed cases",()=>{
  const doc=reports.regression({
    mode:"offline",
    results:[
      {name:"Valid",status:200,ms:12,failures:[]},
      {name:"Invalid",status:500,ms:20,failures:["Expected HTTP 200"]}
    ]
  });
  assert.deepEqual(doc.sections[0].rows,[
    ["Mode","offline"],
    ["Run","Complete"],
    ["Planned",2],
    ["Completed",2],
    ["Passed",1],
    ["Failed",1]
  ]);
  assert.deepEqual(doc.sections[1].rows[1],["Invalid","Failed",500,20]);
});

test("performance report preserves status and run metadata",()=>{
  const doc=reports.performance({
    source:"history",
    thresholdMs:250,
    includesPartial:false,
    summary:{total:2,failed:0,missing:0,passRate:100,p50:20,p95:40,maximum:40},
    cases:[{name:"Orders",total:2,failed:0,p95:40,verdict:"Within budget"}],
    statuses:[[200,2]],
    runs:[{recordedAt:"2026-12-24T10:00:00Z",imported:true,partial:false,total:2,p95:40}]
  });
  assert.deepEqual(doc.sections[1].rows,[
    ["Orders",2,0,40,"Within budget"]
  ]);
  assert.deepEqual(doc.sections[2].rows,[[200,2]]);
  assert.deepEqual(doc.sections[3].rows,[
    ["2026-12-24T10:00:00Z","Import","No",2,40]
  ]);
});

test("comparison CSV exports headers and empty reports gracefully",()=>{
  assert.equal(
    reports.comparisonCsv([]),
    "Change Type,JSON Path,Before Value,After Value\r\n"
  );
});

test("comparison CSV includes all change types and ignores extra fields",()=>{
  const {compare}=require("./compare");
  const rows=compare(
    {old:1,order:42,rows:[]},
    {order:"42",rows:[1],currency:"INR"}
  ).map(row=>({...row,secret:"omit"}));
  assert.equal(
    reports.comparisonCsv(rows),
    [
      "Change Type,JSON Path,Before Value,After Value",
      'Removed,"$[""old""]",number,-',
      'Type changed,"$[""order""]",number,string',
      'Review,"$[""rows""]",0 items,1 items',
      'Added,"$[""currency""]",-,string'
    ].join("\r\n")+"\r\n"
  );
});

test("comparison CSV escapes commas, quotes, line breaks, and preserves Unicode",()=>{
  const rows=[
    {status:"Added",path:'$["a,b"]',from:"-",to:'line1\n"line2"\r\n₹'},
    {status:"Removed",path:'$["日本語/résumé"]',from:"héllo,世界",to:"-"}
  ];
  assert.equal(
    reports.comparisonCsv(rows),
    [
      "Change Type,JSON Path,Before Value,After Value",
      'Added,"$[""a,b""]",-,"line1\n""line2""\r\n₹"',
      'Removed,"$[""日本語/résumé""]","héllo,世界",-'
    ].join("\r\n")+"\r\n"
  );
});

test("comparison CSV distinguishes missing values from empty strings",()=>{
  const rows=[
    {status:"Type changed",path:'$["missing"]',from:null,to:undefined},
    {status:"Type changed",path:'$["empty"]',from:"",to:"string"}
  ];
  assert.equal(
    reports.comparisonCsv(rows),
    [
      "Change Type,JSON Path,Before Value,After Value",
      'Type changed,"$[""missing""]",N/A,N/A',
      'Type changed,"$[""empty""]",,string'
    ].join("\r\n")+"\r\n"
  );
});

test("performance CSV exports headers and handles empty reports gracefully",()=>{
  const header="Case Name,Total Checks,Failed Checks,Measured Samples,P95 Latency,Verdict,Budget (ms)\r\n";
  assert.equal(reports.performanceCsv({thresholdMs:500,cases:[]}),header);
  assert.equal(reports.performanceCsv(null),header);
});

test("performance CSV exports numeric values, verdicts, budget, and missing values",()=>{
  const data={
    thresholdMs:250,
    cases:[
      {name:"Orders",total:10,failed:0,measured:10,p95:0,verdict:"Within"},
      {name:"Slow",total:5,failed:2,measured:5,p95:420,verdict:"Over"},
      {name:"Timeout",total:3,failed:3,measured:0,p95:null,verdict:"No timing"}
    ]
  };
  assert.equal(
    reports.performanceCsv(data),
    [
      "Case Name,Total Checks,Failed Checks,Measured Samples,P95 Latency,Verdict,Budget (ms)",
      "Orders,10,0,10,0,Within,250",
      "Slow,5,2,5,420,Over,250",
      "Timeout,3,3,0,N/A,No timing,250"
    ].join("\r\n")+"\r\n"
  );
});

test("performance CSV escapes special characters, preserves Unicode, and stays distinct for empty strings",()=>{
  const data={
    thresholdMs:100,
    cases:[
      {name:'API, "v2"\n日本語/₹',total:1,failed:0,measured:1,p95:42,verdict:"Within"},
      {name:"",total:undefined,failed:null,measured:0,p95:undefined,verdict:"No timing"}
    ]
  };
  assert.equal(
    reports.performanceCsv(data),
    [
      "Case Name,Total Checks,Failed Checks,Measured Samples,P95 Latency,Verdict,Budget (ms)",
      '"API, ""v2""\n日本語/₹",1,0,1,42,Within,100',
      ",N/A,N/A,0,N/A,No timing,100"
    ].join("\r\n")+"\r\n"
  );
});

test("performance CSV export preserves original order independently of display sorting",()=>{
  const metrics=require("./metrics");
  const rows=[
    {name:"Zeta",status:200,ms:20,failed:false},
    {name:"Alpha",status:200,ms:100,failed:true}
  ];
  const original=metrics.budget(rows,50);
  const sortedView=metrics.sortCases(original,"name-asc");
  assert.deepEqual(sortedView.map(c=>c.name),["Alpha","Zeta"]);
  const csv=reports.performanceCsv({thresholdMs:50,cases:original});
  assert.equal(
    csv,
    [
      "Case Name,Total Checks,Failed Checks,Measured Samples,P95 Latency,Verdict,Budget (ms)",
      "Alpha,1,1,1,100,Over,50",
      "Zeta,1,0,1,20,Within,50"
    ].join("\r\n")+"\r\n"
  );
});


