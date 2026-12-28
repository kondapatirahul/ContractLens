const test = require("node:test");
const assert = require("node:assert/strict");
const {validate,check} = require("./schema");
test("escapes pointers inside later rows",()=>{
  const schema = {items:{properties:{"a/b~":{type:"integer"}}}};
  assert.equal(validate(schema,[{},{"a/b~":1.2}])[0].path,"/1/a~1b~0");
});
test("checks own properties only",()=>{
  const issues = validate({required:["constructor"],additionalProperties:false},{x:1});
  assert.deepEqual(issues.map(x=>x.path),["/constructor","/x"]);
});
test("checks unused rules before reading data",()=>{
  for (const rule of [{items:{type:"bogus"}},{required:["x","x"]},{pattern:"x"},{properties:null}]) {
    assert.throws(()=>check(rule));
  }
});
test("distinguishes arrays and null from objects",()=>{
  for (const data of [null,[]]) assert.equal(validate({type:"object"},data).length,1);
});

test("inclusive numeric endpoints",()=>{
  const r={minimum:0,maximum:5};
  for (const x of [0,5]) assert.deepEqual(validate(r,x),[]);
  for (const x of [-1,6]) assert.equal(validate(r,x).length,1);
});
test("counts code points and array entries",()=>{
  assert.deepEqual(validate({maxLength:1},String.fromCodePoint(128512)),[]);
  assert.equal(validate({minItems:1},[])[0].keyword,"minItems");
  assert.throws(()=>check({minLength:-1}));
});
test("object order does not affect choices",()=>{
  const x={a:1,b:2}, y={b:2,a:1};
  assert.deepEqual(validate({enum:[x]},y),[]);
  assert.throws(()=>check({enum:[x,y]}));
  assert.equal(validate({const:null},false).length,1);
});

test("sample drafts handle mixed arrays and special property names",()=>{
  const {draft} = require("./schema");
  const value = JSON.parse('{"__proto__":[1,"a"],"nested":[{"n":1}]}');
  const schema = draft(value);
  assert.deepEqual(validate(schema,value),[]);
  assert.deepEqual(schema.properties["__proto__"],{type:"array"});
  assert.equal(schema.properties.nested.items.properties.n.type,"number");
});

test("rejects invalid schema types and non-string descriptions",()=>{
  for (const rule of [
    {type:"function"},
    {title:1},
    {description:null}
  ]) assert.throws(()=>check(rule));
});

test("rejects invalid numeric and size constraints",()=>{
  for (const rule of [
    {minimum:Infinity},
    {maximum:NaN},
    {maxItems:1.5},
    {minLength:-1}
  ]) assert.throws(()=>check(rule));
});

test("reports nested missing properties with escaped paths",()=>{
  const issues = validate({
    properties:{"user/name":{required:["first~name"]}}
  },{"user/name":{}});
  assert.equal(issues[0].path,"/user~1name/first~0name");
  assert.equal(issues[0].keyword,"required");
});

test("validates nested array items and additional properties",()=>{
  const issues = validate({
    type:"object",
    properties:{items:{type:"array",items:{type:"integer"}}},
    additionalProperties:false
  },{items:[1,"bad"],extra:true});
  assert.deepEqual(issues.map(x=>x.keyword),["type","additionalProperties"]);
});

test("searches violations by JSON Pointer, message, and root path case-insensitively",()=>{
  const {searchIssues} = require("./schema");
  const issues = [
    {path:"",keyword:"type",message:"Expected object, received array"},
    {path:"/orders/0/total",keyword:"minimum",message:"Minimum is 0"},
    {path:"/customer/name",keyword:"required",message:"Missing required property"}
  ];
  const before = structuredClone(issues);
  assert.deepEqual(searchIssues(issues,"/ORDERS/0").map(x=>x.path),["/orders/0/total"]);
  assert.deepEqual(searchIssues(issues,"  missing REQUIRED ").map(x=>x.path),["/customer/name"]);
  assert.deepEqual(searchIssues(issues,"ROOT").map(x=>x.path),[""]);
  assert.deepEqual(searchIssues(issues,"").length,3);
  assert.deepEqual(searchIssues(issues,"   ").length,3);
  assert.deepEqual(searchIssues(issues,"nonexistent"),[]);
  assert.deepEqual(issues,before);
});

test("schema UI filters violations live and preserves full findings for export",()=>{
  const fs = require("node:fs");
  const vm = require("node:vm");
  const path = require("node:path");
  const contracts = require("./schema");
  const elements = new Map();
  const makeEl = id => ({
    id,value:id==="filterKeyword"?"all":"",textContent:"",hidden:false,disabled:false,rows:[],children:[],
    replaceChildren(){ this.rows=[]; this.children=[]; },
    append(...nodes){ this.children.push(...nodes); },
    insertRow(){
      const row={cells:[],insertCell(){ const cell={textContent:""}; this.cells.push(cell); return cell; }};
      this.rows.push(row);
      return row;
    }
  });
  for (const id of [
    "rules","subject","validate","sampleRule","reportFile","findings",
    "violations","more","outcome","findViolation","filterKeyword","violationStatus",
    "draftRule","saveRule","fromBase","fromNew","checkLive","summary","notice"
  ]) elements.set(id,makeEl(id));
  let exported = null;
  const ctx = vm.createContext({
    contracts,
    el:id=>elements.get(id),
    document:{createElement:tag=>tag==="option"?{value:"",textContent:""}:{click(){},set href(v){},set download(v){}}},
    URL:{createObjectURL(blob){ exported=blob; return "blob:test"; },revokeObjectURL(){}},
    Blob:class { constructor(parts){ this.text=parts.join(""); } },
    setTimeout:()=>{},
    confirm:()=>true,
    location:{hash:"#schema"},
    route:()=>{},
    client:{comparisonText:()=>""},
    lastReply:null
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname,"schema-ui.js"),"utf8"),ctx);

  elements.get("rules").value = JSON.stringify({
    type:"object",required:["id","total"],properties:{total:{type:"number",minimum:0}}
  });
  elements.get("subject").value = JSON.stringify({total:-5});
  elements.get("validate").onclick();
  assert.equal(elements.get("violations").rows.length,2);
  assert.deepEqual(
    elements.get("filterKeyword").children.map(option=>option.value),
    ["all","minimum","required"]
  );
  assert.equal(elements.get("violationStatus").textContent,"");

  elements.get("filterKeyword").value = "required";
  elements.get("filterKeyword").onchange();
  assert.equal(elements.get("violations").rows.length,1);
  assert.equal(elements.get("violations").rows[0].cells[0].textContent,"/id");
  assert.equal(elements.get("violationStatus").textContent,"Showing 1 of 2 violations");

  elements.get("findViolation").value = "MINIMUM";
  elements.get("findViolation").oninput();
  assert.equal(elements.get("violations").rows.length,0);
  assert.equal(elements.get("violationStatus").textContent,"No matching violations found.");

  elements.get("reportFile").onclick();
  assert.equal(JSON.parse(exported.text).length,2);

  elements.get("filterKeyword").value = "all";
  elements.get("filterKeyword").onchange();
  assert.equal(elements.get("violations").rows.length,1);
  assert.equal(elements.get("violations").rows[0].cells[0].textContent,"/total");
  assert.equal(elements.get("violationStatus").textContent,"Showing 1 of 2 violations");

  elements.get("rules").oninput();
  assert.equal(elements.get("filterKeyword").value,"all");
  assert.deepEqual(
    elements.get("filterKeyword").children.map(option=>option.value),
    ["all"]
  );
  assert.equal(elements.get("findViolation").value,"");
});

test("extracts actual violation keywords and combines keyword filtering with search",()=>{
  const {issueKeywords,filterIssues} = require("./schema");
  const issues = validate({
    type:"object",
    required:["missing"],
    additionalProperties:false,
    properties:{
      age:{type:"integer"},
      minScore:{type:"number",minimum:10},
      maxScore:{type:"number",maximum:5},
      role:{enum:["admin","user"]}
    }
  },{age:"twenty",minScore:2,maxScore:9,role:"guest",extra:true});
  const before = structuredClone(issues);

  assert.deepEqual(
    issueKeywords(issues),
    ["additionalProperties","enum","maximum","minimum","required","type"]
  );
  assert.deepEqual(filterIssues(issues,"","all").length,issues.length);
  assert.deepEqual(filterIssues(issues,"","enum").map(x=>x.path),["/role"]);
  assert.deepEqual(filterIssues(issues,"score","minimum").map(x=>x.path),["/minScore"]);
  assert.deepEqual(filterIssues(issues,"score","maximum").map(x=>x.path),["/maxScore"]);
  assert.deepEqual(filterIssues(issues,"role","type"),[]);
  assert.deepEqual(issueKeywords([]),[]);
  assert.deepEqual(issues,before);
});
