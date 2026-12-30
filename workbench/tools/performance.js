(function (root, factory) {
  const c = typeof module !== "undefined" && module.exports ? require("../core") : root.ContractCore;
  const tools = factory(c);
  if (typeof module !== "undefined" && module.exports) module.exports = tools;
  else root.ContractWorkbench.register(tools);
})(globalThis, function (c) {
  "use strict";
  return [
    {
      id: "latency-cohorts",
      title: "Latency cohort statistics",
      description: "Calculate count, mean, median and nearest-rank p95 for endpoint groups.",
      group: "Performance",
      example: {
        "samples": [
          {
            "endpoint": "GET /orders",
            "ms": 120
          },
          {
            "endpoint": "GET /orders",
            "ms": 240
          },
          {
            "endpoint": "POST /orders",
            "ms": 400
          }
        ]
      },
      run(input) {
        c.fields(input,["samples"]);
        const groups=new Map();
        for(const sample of c.list(input.samples,"Samples",1000)){
          c.object(sample);
          const endpoint=c.text(sample.endpoint,"Endpoint");
          const ms=c.number(sample.ms,"Latency",0,1e7);
          if(!groups.has(endpoint)) groups.set(endpoint,[]);
          groups.get(endpoint).push(ms);
        }
        function rank(values,p){
          return values[Math.max(0,Math.ceil(values.length*p)-1)];
        }
        const rows=[...groups].map(([endpoint,values])=>{
          values.sort((a,b)=>a-b);
          return {endpoint,count:values.length,mean:c.round(values.reduce((sum,v)=>sum+v,0)/values.length),p50:rank(values,.5),p95:rank(values,.95),max:values.at(-1)};
        });
        return {rows,samples:rows.reduce((sum,row)=>sum+row.count,0)};
      }
    },
    {
      id: "latency-regression",
      title: "Latency regression threshold",
      description: "Compare baseline and candidate endpoint timings against a relative tolerance.",
      group: "Performance",
      example: {
        "baseline": [
          {
            "endpoint": "a",
            "ms": 100
          }
        ],
        "candidate": [
          {
            "endpoint": "a",
            "ms": 120
          }
        ],
        "tolerance": 10
      },
      run(input) {
        c.fields(input,["baseline","candidate","tolerance"]);
        const tolerance=c.number(input.tolerance,"Tolerance",0,10000);
        function index(rows){
          const out=new Map();
          for(const row of c.list(rows,"Measurements")){
            c.object(row);
            const endpoint=c.text(row.endpoint,"Endpoint");
            if(out.has(endpoint)) c.fail("Duplicate endpoint.");
            out.set(endpoint,c.number(row.ms,"Latency",0,1e7));
          }
          return out;
        }
        const before=index(input.baseline),after=index(input.candidate);
        const rows=[...new Set([...before.keys(),...after.keys()])].map(endpoint=>{
          const baseline=before.get(endpoint),candidate=after.get(endpoint);
          if(baseline===undefined) return {endpoint,state:"new",candidate};
          if(candidate===undefined) return {endpoint,state:"missing",baseline};
          if(baseline===0) return {endpoint,baseline,candidate,deltaPercent:null,state:candidate===0?"within budget":"unbounded regression"};
          const deltaPercent=(candidate-baseline)/baseline*100;
          return {endpoint,baseline,candidate,deltaPercent:c.round(deltaPercent),state:deltaPercent>tolerance?"regressed":"within budget"};
        });
        return {rows,regressions:rows.filter(row=>["regressed","unbounded regression"].includes(row.state)).map(row=>row.endpoint)};
      }
    },
    {
      id: "endpoint-budgets",
      title: "Endpoint latency budgets",
      description: "Evaluate sample counts and limit breaches per configured endpoint.",
      group: "Performance",
      example: {
        "budgets": [
          {
            "endpoint": "a",
            "maxMs": 200,
            "minSamples": 2
          }
        ],
        "samples": [
          {
            "endpoint": "a",
            "ms": 250
          }
        ]
      },
      run(input) {
        c.fields(input,["budgets","samples"]);
        const observations=new Map();
        for(const sample of c.list(input.samples,"Samples",1000)){
          c.object(sample);
          const endpoint=c.text(sample.endpoint,"Endpoint");
          if(!observations.has(endpoint)) observations.set(endpoint,[]);
          observations.get(endpoint).push(c.number(sample.ms,"Latency",0,1e7));
        }
        const seen=new Set();
        const rows=c.list(input.budgets,"Budgets").map(budget=>{
          c.object(budget);
          const endpoint=c.text(budget.endpoint,"Endpoint");
          if(seen.has(endpoint)) c.fail("Duplicate budget.");
          seen.add(endpoint);
          const maxMs=c.number(budget.maxMs,"Maximum latency",0,1e7);
          const minSamples=c.integer(budget.minSamples,"Minimum samples",1,1000);
          const samples=observations.get(endpoint)||[];
          const breaches=samples.filter(ms=>ms>maxMs).length;
          return {endpoint,observed:samples.length,minSamples,maxMs,breaches,passed:samples.length>=minSamples&&breaches===0};
        });
        return {rows,passed:rows.length>0&&rows.every(row=>row.passed),unconfigured:[...observations.keys()].filter(endpoint=>!seen.has(endpoint))};
      }
    },
  ];
});
