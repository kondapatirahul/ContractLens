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
