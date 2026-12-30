(function (root, factory) {
  const c = typeof module !== "undefined" && module.exports ? require("../core") : root.ContractCore;
  const tools = factory(c);
  if (typeof module !== "undefined" && module.exports) module.exports = tools;
  else root.ContractWorkbench.register(tools);
})(globalThis, function (c) {
  "use strict";
  return [
    {
      id: "requirement-matrix",
      title: "Requirement coverage matrix",
      description: "Map requirement identifiers to distinct test cases and detect orphan references.",
      group: "Traceability",
      example: {
        "requirements": [
          "REQ-1",
          "REQ-2"
        ],
        "tests": [
          {
            "id": "T-1",
            "requirements": [
              "REQ-1"
            ]
          }
        ]
      },
      run(input) {
        c.fields(input,["requirements","tests"]);
        const requirements=c.list(input.requirements,"Requirements").map(id=>c.text(id,"Requirement ID"));
        c.unique(requirements,"Requirements");
        const byRequirement=new Map(requirements.map(id=>[id,[]]));
        const seen=new Set(),orphans=[];
        for(const test of c.list(input.tests,"Tests")){
          c.object(test);
          const id=c.text(test.id,"Test ID");
          if(seen.has(id)) c.fail("Duplicate test ID.");
          seen.add(id);
          const refs=c.list(test.requirements,"References");
          c.unique(refs,"References");
          for(const ref of refs){
            c.text(ref,"Requirement ID");
            if(byRequirement.has(ref)) byRequirement.get(ref).push(id);
            else orphans.push({test:id,requirement:ref});
          }
        }
        const rows=[...byRequirement].map(([requirement,tests])=>({requirement,tests,covered:tests.length>0}));
        return {rows,orphans,uncovered:rows.filter(row=>!row.covered).map(row=>row.requirement)};
      }
    },
    {
      id: "evidence-review",
      title: "Verification evidence review",
      description: "Identify missing, failed, skipped or stale verification records.",
      group: "Traceability",
      example: {
        "required": [
          "T-1",
          "T-2"
        ],
        "minimumRevision": 3,
        "records": [
          {
            "id": "T-1",
            "revision": 2,
            "result": "pass"
          }
        ]
      },
      run(input) {
        c.fields(input,["required","minimumRevision","records"]);
        const minimum=c.integer(input.minimumRevision,"Minimum revision");
        const latest=new Map();
        for(const record of c.list(input.records,"Records")){
          c.object(record);
          const id=c.text(record.id,"Test ID");
          const revision=c.integer(record.revision,"Revision");
          const result=c.choice(record.result,["pass","fail","skip"],"Result");
          const prior=latest.get(id);
          if(prior&&revision===prior.revision) c.fail("Ambiguous revision.");
          if(!prior||revision>prior.revision) latest.set(id,{revision,result});
        }
        const required=c.list(input.required,"Required");
        c.unique(required,"Required");
        const rows=required.map(id=>{
          c.text(id,"Test ID");
          const record=latest.get(id);
          if(!record) return {id,state:"missing"};
          return {id,...record,state:record.revision<minimum?"stale":record.result};
        });
        return {rows,verified:rows.filter(row=>row.state==="pass").length,blockers:rows.filter(row=>row.state!=="pass").map(row=>row.id)};
      }
    },
    {
      id: "risk-priority",
      title: "Risk prioritization",
      description: "Sort unresolved risks by impact multiplied by likelihood, with deterministic ties.",
      group: "Traceability",
      example: {
        "risks": [
          {
            "id": "R1",
            "impact": 5,
            "likelihood": 4,
            "resolved": false
          },
          {
            "id": "R2",
            "impact": 2,
            "likelihood": 3,
            "resolved": true
          }
        ]
      },
      run(input) {
        c.fields(input,["risks"]);
        const ids=new Set();
        const rows=c.list(input.risks,"Risks").map(risk=>{
          c.object(risk);
          const id=c.text(risk.id,"Risk ID");
          if(ids.has(id)) c.fail("Duplicate risk ID.");
          ids.add(id);
          const impact=c.integer(risk.impact,"Impact",1,5);
          const likelihood=c.integer(risk.likelihood,"Likelihood",1,5);
          if(typeof risk.resolved!=="boolean") c.fail("Resolved must be boolean.");
          return {id,impact,likelihood,resolved:risk.resolved,score:impact*likelihood};
        });
        const unresolved=rows.filter(row=>!row.resolved).sort((a,b)=>b.score-a.score||b.impact-a.impact||(a.id<b.id?-1:a.id>b.id?1:0));
        return {unresolved,resolved:rows.length-unresolved.length};
      }
    },
    {
      id: "requirement-change-impact",
      title: "Requirement change impact",
      description: "Identify tests affected by changed requirements and changed requirements without tests.",
      group: "Traceability",
      example: {
        "changed": [
          "R1",
          "R2"
        ],
        "tests": [
          {
            "id": "T1",
            "requirements": [
              "R1",
              "R3"
            ]
          },
          {
            "id": "T2",
            "requirements": [
              "R3"
            ]
          }
        ]
      },
      run(input) {
        c.fields(input,["changed","tests"]);
        const changed=c.list(input.changed,"Changed").map(id=>c.text(id,"Requirement ID"));
        c.unique(changed,"Changed");
        const required=new Set(changed);
        const covered=new Set();
        const impacted=[];
        const unaffected=[];
        const seen=new Set();
        for(const test of c.list(input.tests,"Tests")){
          c.object(test);
          const id=c.text(test.id,"Test ID");
          if(seen.has(id)) c.fail("Duplicate test ID.");
          seen.add(id);
          const refs=c.list(test.requirements,"Requirements").map(ref=>c.text(ref,"Requirement ID"));
          c.unique(refs,"References");
          const reasons=refs.filter(ref=>required.has(ref));
          if(reasons.length){
            impacted.push({id,reasons});
            reasons.forEach(ref=>covered.add(ref));
          }else unaffected.push(id);
        }
        return {impacted,unaffected,untested:changed.filter(id=>!covered.has(id))};
      }
    },
  ];
});
