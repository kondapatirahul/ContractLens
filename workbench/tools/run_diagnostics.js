(function (root, factory) {
  const c = typeof module !== "undefined" && module.exports ? require("../core") : root.ContractCore;
  const tools = factory(c);
  if (typeof module !== "undefined" && module.exports) module.exports = tools;
  else root.ContractWorkbench.register(tools);
})(globalThis, function (c) {
  "use strict";
  return [
    {
      id: "flakiness-review",
      title: "Case stability review",
      description: "Identify cases with both observed pass and fail results across runs; this is a signal rather than proof of flakiness.",
      group: "Regression diagnostics",
      example: {
        "runs": [
          {
            "name": "login",
            "passed": true
          },
          {
            "name": "login",
            "passed": false
          },
          {
            "name": "search",
            "passed": true
          }
        ]
      },
      run(input) {
        const runs=c.list(input.runs,"Run observations",5000),groups=new Map();
        for(const row of runs){
         const name=c.text(row.name,"Case name",150);
         if(typeof row.passed!=="boolean")c.fail("Observation passed must be boolean.");
         const entry=groups.get(name)||{name,passed:0,failed:0};
         entry[row.passed?"passed":"failed"]++;
         groups.set(name,entry);
        }
        const cases=[...groups.values()].map(row=>({...row,total:row.passed+row.failed,failureRate:c.ratio(row.failed,row.passed+row.failed),mixed:row.passed>0&&row.failed>0}));
        return {cases,unstable:cases.filter(row=>row.mixed).map(row=>row.name),observations:runs.length};
      }
    },
    {
      id: "status-drift",
      title: "Observed HTTP status drift",
      description: "Compare status distributions across baseline and candidate observations by named test case.",
      group: "Regression diagnostics",
      example: {
        "baseline": [
          {
            "name": "read",
            "status": 200
          }
        ],
        "candidate": [
          {
            "name": "read",
            "status": 404
          }
        ]
      },
      run(input) {
        function groups(rows){
         const map=new Map();
         for(const row of c.list(rows,"Observations",5000)){
          const name=c.text(row.name,"Case name",150);
          const status=c.integer(row.status,"Status",100,599);
          const statuses=map.get(name)||new Set();statuses.add(status);map.set(name,statuses);
         }
         return map;
        }
        const a=groups(input.baseline),b=groups(input.candidate);
        const cases=[];
        for(const name of new Set([...a.keys(),...b.keys()])){
         const before=[...(a.get(name)||[])].sort((x,y)=>x-y),after=[...(b.get(name)||[])].sort((x,y)=>x-y);
         cases.push({name,before,after,added:after.filter(code=>!before.includes(code)),removed:before.filter(code=>!after.includes(code)),changed:!c.equal(before,after)});
        }
        return {cases,changed:cases.filter(row=>row.changed).length};
      }
    },
    {
      id: "failure-cohorts",
      title: "Failure cohort breakdown",
      description: "Compare counts and failure percentages by environment or suite labels using current supplied observations.",
      group: "Regression diagnostics",
      example: {
        "observations": [
          {
            "cohort": "staging",
            "passed": true
          },
          {
            "cohort": "staging",
            "passed": false
          },
          {
            "cohort": "local",
            "passed": true
          }
        ]
      },
      run(input) {
        const observations=c.list(input.observations,"Observations",5000),groups=new Map();
        for(const row of observations){
         const cohort=c.text(row.cohort,"Cohort",100);
         if(typeof row.passed!=="boolean")c.fail("Observation passed must be boolean.");
         const item=groups.get(cohort)||{cohort,total:0,failed:0};
         item.total++;if(!row.passed)item.failed++;groups.set(cohort,item);
        }
        const cohorts=[...groups.values()].map(row=>({...row,rate:c.ratio(row.failed,row.total)})).sort((a,b)=>b.rate-a.rate||a.cohort.localeCompare(b.cohort));
        const failed=cohorts.reduce((sum,row)=>sum+row.failed,0);
        return {cohorts,total:observations.length,failed,overallRate:c.ratio(failed,observations.length)};
      }
    },
  ];
});
