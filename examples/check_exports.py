from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile
import sys
import re

folder = Path(sys.argv[1])
with ZipFile(folder / "orders.xlsx") as book:
    assert book.testzip() is None
    for name in book.namelist():
        ET.fromstring(book.read(name))
    root = ET.fromstring(book.read("xl/workbook.xml"))
    assert [sheet.attrib["name"] for sheet in root.findall(".//{*}sheet")] == ["Overview", "Cases", "Failures"]
    rows = ET.fromstring(book.read("xl/worksheets/sheet2.xml"))
    assert rows.find(".//{*}c[@r='C2']/{*}v").text == "200"
    assert rows.find(".//{*}c[@r='A2']//{*}t").text == "Orders"
    assert rows.find(".//{*}f") is None

pdf = (folder / "orders.pdf").read_bytes()
assert pdf.startswith(b"%PDF-") and pdf.rstrip().endswith(b"%%EOF")
assert len(re.findall(rb"/Type /Page\b", pdf)) == 3
assert b"(Orders)" in pdf and b"(Missing order)" in pdf
for size, stream in re.findall(rb"/Length (\d+) >>\nstream\n(.*?)endstream", pdf, re.S):
    assert len(stream) == int(size)
print("Verified sample worksheet cells, ZIP integrity, PDF pages and content.")
