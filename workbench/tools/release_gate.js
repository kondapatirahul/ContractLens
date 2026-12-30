(function (root, factory) {
  const c = typeof module !== "undefined" && module.exports ? require("../core") : root.ContractCore;
  const tools = factory(c);
  if (typeof module !== "undefined" && module.exports) module.exports = tools;
  else root.ContractWorkbench.register(tools);
})(globalThis, function (c) {
  "use strict";
  return [
    {
      id: "release-readiness",
      title: "Release readiness",
      description: "Check required evidence and distinguish missing, failed and passing checks.",
      group: "Release governance",
      example: {
        "required": [
          "unit",
          "security"
        ],
        "checks": [
          {
            "id": "unit",
            "state": "pass"
          }
        ]
      },
      run(input) {
        c.fields(input,["required","checks"]);
        const required=c.list(input.required,"Required checks");
        c.unique(required,"Required checks");
        const checks=c.list(input.checks,"Checks");
        const byId=new Map();
        for(const check of checks){
          c.object(check);
          const id=c.text(check.id,"Check ID");
          if(byId.has(id)) c.fail("Duplicate check ID.");
          byId.set(id,c.choice(check.state,["pass","fail","pending"],"State"));
        }
        const rows=required.map(id=>({id:c.text(id),state:byId.get(id)||"missing"}));
        const blockers=rows.filter(row=>row.state!=="pass");
        return {ready:required.length>0&&blockers.length===0,rows,blockers};
      }
    },
    {
      id: "severity-budget",
      title: "Severity budget",
      description: "Compare findings against configured severity limits.",
      group: "Release governance",
      example: {
        "findings": [
          "high",
          "low",
          "high"
        ],
        "limits": {
          "high": 1,
          "critical": 0
        }
      },
      run(input) {
        c.fields(input,["findings","limits"]);
        const levels=["critical","high","medium","low"];
        const limits=c.object(input.limits,"Limits");
        for(const level of Object.keys(limits)) c.choice(level,levels,"Severity");
        const counts=new Map(levels.map(level=>[level,0]));
        for(const level of c.list(input.findings,"Findings")){
          c.choice(level,levels,"Severity");
          counts.set(level,counts.get(level)+1);
        }
        const rows=levels.filter(level=>c.own(limits,level)).map(level=>{
          const limit=c.integer(limits[level],"Limit",0,500);
          const count=counts.get(level);
          return {level,limit,count,exceeded:count>limit};
        });
        return {ready:rows.length>0&&rows.every(row=>!row.exceeded),rows,unbounded:levels.filter(level=>!c.own(limits,level))};
      }
    },
    {
      id: "waiver-expiry",
      title: "Waiver expiry review",
      description: "Check expiry dates against an explicit review date without consulting the clock.",
      group: "Release governance",
      example: {
        "asOf": "2026-12-30",
        "waivers": [
          {
            "id": "W1",
            "expires": "2026-12-29"
          },
          {
            "id": "W2",
            "expires": "2027-01-01"
          }
        ]
      },
      run(input) {
        c.fields(input,["asOf","waivers"]);
        function date(value){
          c.text(value,"Date",10);
          if(!/^\d{4}-\d{2}-\d{2}$/.test(value)) c.fail("Invalid date format.");
          const parsed=new Date(value+"T00:00:00Z");
          if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==value) c.fail("Invalid calendar date.");
          return parsed.getTime();
        }
        const asOf=date(input.asOf);
        const seen=new Set();
        const rows=c.list(input.waivers,"Waivers").map(waiver=>{
          c.object(waiver);
          const id=c.text(waiver.id,"Waiver ID");
          if(seen.has(id)) c.fail("Duplicate waiver ID.");
          seen.add(id);
          const days=(date(waiver.expires)-asOf)/86400000;
          return {id,days,state:days<0?"expired":days===0?"expires today":"active"};
        });
        return {rows,expired:rows.filter(row=>row.days<0).map(row=>row.id)};
      }
    },
  ];
});
