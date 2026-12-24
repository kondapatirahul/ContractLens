const test = require("node:test");
const assert = require("node:assert/strict");
const reportZip = require("./report-zip");

test("creates an empty ZIP archive", async () => {
  const blob = reportZip({});
  const bytes = Buffer.from(await blob.arrayBuffer());
  assert.equal(bytes.readUInt32LE(0), 0x06054b50);
  assert.equal(bytes.length, 22);
  assert.equal(bytes.readUInt16LE(8), 0);
});

test("stores a file with a valid local ZIP header", async () => {
  const blob = reportZip({ "hello.txt": "Hello" });
  const bytes = Buffer.from(await blob.arrayBuffer());
  assert.equal(bytes.readUInt32LE(0), 0x04034b50);
  assert.equal(bytes.readUInt16LE(26), 9);
  assert.equal(bytes.subarray(30, 39).toString(), "hello.txt");
  assert.equal(bytes.subarray(39, 44).toString(), "Hello");
});

test("records the correct CRC32 checksum", async () => {
  const bytes = Buffer.from(
    await reportZip({ "hello.txt": "Hello" }).arrayBuffer()
  );
  assert.equal(bytes.readUInt32LE(14), 0xf7d18982);
});

test("includes every file in the central directory", async () => {
  const bytes = Buffer.from(
    await reportZip({
      "first.txt": "one",
      "second.txt": "two"
    }).arrayBuffer()
  );
  const end = bytes.length - 22;
  assert.equal(bytes.readUInt32LE(end), 0x06054b50);
  assert.equal(bytes.readUInt16LE(end + 10), 2);
  assert.ok(bytes.includes(Buffer.from("first.txt")));
  assert.ok(bytes.includes(Buffer.from("second.txt")));
});

test("preserves UTF-8 file content", async () => {
  const content = "Contract " + String.fromCodePoint(0x1f30d);
  const bytes = Buffer.from(
    await reportZip({ "contract.txt": content }).arrayBuffer()
  );
  assert.ok(bytes.includes(Buffer.from(content, "utf8")));
});

test("uses the spreadsheet MIME type", () => {
  const blob = reportZip({});
  assert.equal(
    blob.type,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
});
