const test = require("node:test");
const assert = require("node:assert/strict");
const pdf = require("./pdf");

test("creates a page for sections without rows", () => {
  const pages = pdf.layout({
    title: "Empty report",
    sections: [{ name: "Summary", columns: ["Name"], rows: [] }]
  });
  assert.equal(pages.length, 1);
  assert.equal(pages[0].lines[0].cells[0], "No entries");
});

test("wraps long text into multiple lines", () => {
  const pages = pdf.layout({
    title: "Long report",
    sections: [{
      name: "Details",
      columns: ["Description"],
      rows: [["x".repeat(200)]]
    }]
  });
  assert.ok(pages[0].lines.length > 1);
});

test("converts unsupported Unicode characters safely", () => {
  const symbol = String.fromCodePoint(0x1f30d);
  const pages = pdf.layout({
    title: "Unicode",
    sections: [{
      name: "Names",
      columns: ["Name"],
      rows: [["Contract " + symbol]]
    }]
  });
  assert.equal(pages[0].lines[0].cells[0], "Contract \\u{1f30d}");
});

test("starts a new page when a section exceeds its line capacity", () => {
  const rows = Array.from({ length: 40 }, (_, i) => [`Row ${i}`]);
  const pages = pdf.layout({
    title: "Large report",
    sections: [{ name: "Records", columns: ["Name"], rows }]
  });
  assert.ok(pages.length > 1);
});

test("renders page headers, section names and page numbers", () => {
  const page = {
    section: "Summary",
    columns: ["Name"],
    sizes: [20],
    lines: [{ cells: ["Sample"], shade: true }]
  };
  const output = pdf.render("Test Report", page, 1, 2);
  assert.match(output, /CONTRACTLENS/);
  assert.match(output, /Test Report/);
  assert.match(output, /Summary/);
  assert.match(output, /Page 1 of 2/);
});

test("builds a valid PDF blob with the expected MIME type", async () => {
  const blob = pdf.build({
    title: "Test Report",
    sections: [{
      name: "Summary",
      columns: ["Name"],
      rows: [["Contract A"]]
    }]
  });
  assert.equal(blob.type, "application/pdf");
  const content = await blob.text();
  assert.ok(content.startsWith("%PDF-1.4"));
  assert.ok(content.endsWith("%%EOF\n"));
  assert.ok(content.includes("Test Report"));
});


test("wraps empty and null values without losing a line",()=>{
  assert.deepEqual(pdf.layout({
    title:"Empty values",
    sections:[{name:"Details",columns:["Name"],rows:[[""],[null]]}]
  })[0].lines.map(line=>line.cells[0]),["","N/A"]);
});

test("escapes PDF string delimiters and backslashes",()=>{
  const output=pdf.render("Report (QA)\\Final",{
    section:"Details",
    columns:["Name"],
    sizes:[20],
    lines:[{cells:["Value (A)\\B"],shade:false}]
  },1,1);
  assert.ok(output.includes("Report \\(QA\\)\\\\Final"));
  assert.ok(output.includes("Value \\(A\\)\\\\B"));
});

test("keeps multiple sections in their original page order",()=>{
  const pages=pdf.layout({
    title:"Sections",
    sections:[
      {name:"Overview",columns:["Name"],rows:[["First"]]},
      {name:"Details",columns:["Name"],rows:[["Second"]]}
    ]
  });
  assert.deepEqual(pages.map(page=>page.section),["Overview","Details"]);
  assert.equal(pages[0].lines[0].cells[0],"First");
  assert.equal(pages[1].lines[0].cells[0],"Second");
});

test("rejects reports exceeding the 500 page limit",()=>{
  const rows=Array.from({length:16050},(_,i)=>["Row "+i]);
  assert.throws(()=>pdf.layout({
    title:"Large report",
    sections:[{name:"Records",columns:["Name"],rows}]
  }),/Over 500 pages/);
});
