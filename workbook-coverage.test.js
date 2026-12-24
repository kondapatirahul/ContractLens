const test = require("node:test");
const assert = require("node:assert/strict");
const workbook = require("./workbook");

test("escapes XML special characters in cell values", () => {
  const xml = workbook.sheet({
    columns: ["Name"],
    rows: [['A&B <C> "D"']]
  });
  assert.ok(xml.includes("A&amp;B &lt;C&gt; &quot;D&quot;"));
});

test("replaces invalid XML control characters", () => {
  const xml = workbook.sheet({
    columns: ["Name"],
    rows: [["A\u0001B\u0007C"]]
  });
  assert.ok(xml.includes("A B C"));
});

test("protects Excel escape-like text sequences", () => {
  const xml = workbook.sheet({
    columns: ["Name"],
    rows: [["_x0041_"]]
  });
  assert.ok(xml.includes("_x005F_x0041_"));
});

test("uses N/A for null and undefined cell values", () => {
  const xml = workbook.sheet({
    columns: ["First", "Second"],
    rows: [[null, undefined]]
  });
  assert.equal((xml.match(/N\/A/g) || []).length, 2);
});

test("freezes the header row and configures column widths", () => {
  const xml = workbook.sheet({
    columns: ["Name", "Description"],
    rows: [["Mahima", "Contract details"]]
  });
  assert.ok(xml.includes('ySplit="1"'));
  assert.ok(xml.includes('topLeftCell="A2"'));
  assert.ok(xml.includes('customWidth="1"'));
  assert.ok(xml.includes('width="21"'));
});

test("builds workbook metadata and worksheet relationships", async () => {
  const blob = workbook.build({
    sections: [{
      name: "Summary & Details",
      columns: ["Name"],
      rows: [["Contract A"]]
    }]
  });
  const bytes = Buffer.from(await blob.arrayBuffer());
  const content = bytes.toString("utf8");

  assert.ok(content.includes("xl/workbook.xml"));
  assert.ok(content.includes("xl/worksheets/sheet1.xml"));
  assert.ok(content.includes("xl/styles.xml"));
  assert.ok(content.includes("Summary &amp; Details"));
  assert.ok(content.includes("rId1"));
});


test("keeps finite numbers numeric and non-finite values as text",()=>{
  const xml=workbook.sheet({
    columns:["Zero","Negative","Infinity","NaN"],
    rows:[[0,-12,Infinity,NaN]]
  });
  assert.match(xml,/<c r="A2" s="0"><v>0<\/v><\/c>/);
  assert.match(xml,/<c r="B2" s="0"><v>-12<\/v><\/c>/);
  assert.match(xml,/<c r="C2" s="0" t="inlineStr">/);
  assert.match(xml,/<c r="D2" s="0" t="inlineStr">/);
});

test("caps column widths at 64 characters",()=>{
  const xml=workbook.sheet({
    columns:["X".repeat(100)],
    rows:[["short"]]
  });
  assert.ok(xml.includes('width="64"'));
});

test("creates a valid worksheet for headers without data rows",()=>{
  const xml=workbook.sheet({
    columns:["Name","Status"],
    rows:[]
  });
  assert.ok(xml.includes('<row r="1">'));
  assert.ok(xml.includes('r="A1"'));
  assert.ok(xml.includes('r="B1"'));
  assert.ok(xml.includes('autoFilter ref="A1:B1"'));
});

test("builds multiple worksheets with escaped sheet names",async()=>{
  const blob=workbook.build({
    sections:[
      {name:"Overview",columns:["Count"],rows:[[2]]},
      {name:'Changes & "Details"',columns:["Field"],rows:[["status"]]}
    ]
  });
  const content=Buffer.from(await blob.arrayBuffer()).toString("utf8");
  assert.ok(content.includes("xl/worksheets/sheet1.xml"));
  assert.ok(content.includes("xl/worksheets/sheet2.xml"));
  assert.ok(content.includes('name="Changes &amp; &quot;Details&quot;"'));
  assert.ok(content.includes('sheetId="2" r:id="rId2"'));
});
