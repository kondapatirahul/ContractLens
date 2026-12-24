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

